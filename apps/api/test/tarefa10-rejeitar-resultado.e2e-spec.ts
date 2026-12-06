process.env.DATABASE_URL = 'postgresql://app:app@localhost:5432/appdb?schema=public';
process.env.JWT_SECRET = 'test-secret-para-rejeitar-e2e';

import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  TaskStatus,
  ExecutionAttemptStatus,
  ExecutionResultDecision,
  Role,
} from '../src/generated/prisma/client.js';

describe('Tarefa 10 — PATCH /tarefas/:id/resultados/rejeitar (CA3)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;

  let developerId: string;
  let githubAccountId: string;
  let repositoryId: string;
  let projectId: string;
  let demandId: string;
  let planId: string;
  let taskId: string;
  let attemptId: string;
  let resultId: string;
  let accessToken: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = moduleRef.get(PrismaService);
    jwtService = moduleRef.get(JwtService);

    // Seed: desenvolvedor dono do projeto (isolation owner).
    const sufixo = Math.random().toString(36).slice(2, 8);
    const developer = await prisma.developer.create({
      data: { email: `dev.rejeitar.${sufixo}@test.com`, name: 'Dev Rejeitar' },
    });
    developerId = developer.id;

    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-dev-rejeitar-${sufixo}`,
        githubLogin: 'devrejeitar',
        accessToken: 'ghp_token',
        scopes: 'repo',
      },
    });
    githubAccountId = githubAccount.id;

    const repository = await prisma.repository.create({
      data: {
        name: 'repo-rejeitar',
        fullName: 'devrejeitar/repo-rejeitar',
        url: 'https://github.com/devrejeitar/repo-rejeitar',
        owner: 'devrejeitar',
        githubAccount: { connect: { id: githubAccount.id } },
      },
    });
    repositoryId = repository.id;

    const project = await prisma.project.create({
      data: {
        name: 'Projeto Rejeitar',
        developer: { connect: { id: developerId } },
        repository: { connect: { id: repository.id } },
      },
    });
    projectId = project.id;

    const demand = await prisma.demand.create({
      data: {
        title: 'Demanda Rejeitar',
        description: 'desc',
        type: 'feature',
        priority: 'medium',
        project: { connect: { id: project.id } },
        status: 'PlanApproved',
      },
    });
    demandId = demand.id;

    const plan = await prisma.taskPlan.create({
      data: { demand: { connect: { id: demand.id } }, status: 'Approved' },
    });
    planId = plan.id;

    const task = await prisma.task.create({
      data: {
        title: 'Tarefa Rejeitar',
        description: 'desc',
        demand: { connect: { id: demand.id } },
        plan: { connect: { id: plan.id } },
        status: TaskStatus.AwaitingDecision,
        order: 1,
      },
    });
    taskId = task.id;

    const attempt = await prisma.executionAttempt.create({
      data: {
        task: { connect: { id: taskId } },
        status: ExecutionAttemptStatus.CompletedWithResult,
        startedAt: new Date(),
        finishedAt: new Date(),
      },
    });
    attemptId = attempt.id;

    const result = await prisma.executionResult.create({
      data: {
        executionAttempt: { connect: { id: attempt.id } },
        diff: '{}',
        filesChanged: 0,
        summary: 'resultado inicial',
        // decision ausente: nenhuma decisão foi tomada ainda.
      },
    });
    resultId = result.id;

    accessToken = await jwtService.signAsync({
      sub: developerId,
      email: developer.email,
      role: Role.Developer,
    });
  });

  afterAll(async () => {
    // Limpa dados de seed em ordem de dependência (filhos primeiro).
    await prisma.executionResult.delete({ where: { id: resultId } }).catch(() => {});
    await prisma.executionAttempt.delete({ where: { id: attemptId } }).catch(() => {});
    await prisma.task.delete({ where: { id: taskId } }).catch(() => {});
    await prisma.taskPlan.delete({ where: { id: planId } }).catch(() => {});
    await prisma.demand.delete({ where: { id: demandId } }).catch(() => {});
    await prisma.project.delete({ where: { id: projectId } }).catch(() => {});
    await prisma.repository.delete({ where: { id: repositoryId } }).catch(() => {});
    await prisma.gitHubAccount.delete({ where: { id: githubAccountId } }).catch(() => {});
    await prisma.developer.delete({ where: { id: developerId } }).catch(() => {});
    await app.close().catch(() => {});
  });

  it('deve rejeitar o resultado com motivo, marcar a Tarefa como Rejected e registrar a decisão (200)', async () => {
    const motivo = 'Resultado não atende aos critérios de aceitação.';

    const resposta = await request(app.getHttpServer())
      .patch(`/tarefas/${taskId}/resultados/rejeitar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ motivo })
      .expect(200);

    // Task vira Rejected (terminal).
    expect(resposta.body.data.status).toBe('Rejected');

    // ExecutionResult registra a decisão do Desenvolvedor.
    const resultado = await prisma.executionResult.findUnique({ where: { id: resultId } });
    expect(resultado).not.toBeNull();
    expect(resultado!.decision).toBe(ExecutionResultDecision.Rejected);
    expect(resultado!.decisionReason).toBe(motivo);
    expect(resultado!.decidedAt).not.toBeNull();
  });
});
