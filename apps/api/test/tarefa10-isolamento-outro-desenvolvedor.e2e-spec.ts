import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { AppModule } from '../src/app.module.js';
import request from 'supertest';

// Variáveis de ambiente exigidas para bootar a AppModule (JwtStrategy + PrismaClient)
process.env.JWT_SECRET = 'test-secret-123456';
process.env.DATABASE_URL =
  'postgresql://app:app@localhost:5432/appdb?schema=public';

describe('Executions (e2e) - Isolamento: outro desenvolvedor não pode aprovar/rejeitar (CA4)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let accessTokenOutroDev: string;
  let taskId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = moduleFixture.get(PrismaService);
    await app.init();

    const jwtService = moduleFixture.get(JwtService);

    // Limpeza completa de todas as tabelas relacionadas, ordem respeitando FKs
    await prisma.$transaction(async (tx) => {
      await tx.executionResult.deleteMany({});
      await tx.executionAttempt.deleteMany({});
      await tx.taskDependency.deleteMany({});
      await tx.task.deleteMany({});
      await tx.taskPlan.deleteMany({});
      await tx.demand.deleteMany({});
      await tx.project.deleteMany({});
      await tx.repository.deleteMany({});
      await tx.gitHubAccount.deleteMany({});
      await tx.creditMovement.deleteMany({});
      await tx.creditBalance.deleteMany({});
      await tx.developer.deleteMany({});
    });

    // Conta GitHub vinculada ao desenvolvedor dono do projeto
    const githubAccountDono = await prisma.gitHubAccount.create({
      data: {
        id: '00000000-0000-0000-0000-000000000500',
        githubUserId: 'gh-e2e-isolamento-dono',
        githubLogin: 'e2eisolamentodono',
        accessToken: 'ghp_e2e_isolamento_dono_token',
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor dono do projeto (e da tarefa)
    const desenvolvedorDono = await prisma.developer.create({
      data: {
        email: 'dev-dono-isolamento@test.com',
        name: 'Dev Dono Isolamento',
        githubAccountId: githubAccountDono.id,
      },
    });

    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccountDono.id,
        name: 'repo-isolamento',
        fullName: 'owner/repo-isolamento',
        url: 'https://github.com/owner/repo-isolamento',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto associado ao desenvolvedor dono
    const project = await prisma.project.create({
      data: {
        name: 'Projeto Isolamento',
        developerId: desenvolvedorDono.id,
        repositoryId: repository.id,
      },
    });

    // Demanda
    const demand = await prisma.demand.create({
      data: {
        title: 'Demanda Isolamento',
        description: 'Descrição',
        type: 'feature',
        priority: 'high',
        projectId: project.id,
        status: 'PlanApproved',
      },
    });

    // Plano de Tarefas aprovado
    const plan = await prisma.taskPlan.create({
      data: {
        demandId: demand.id,
        status: 'Approved',
      },
    });

    // Tarefa do dono
    const task = await prisma.task.create({
      data: {
        title: 'Tarefa Isolamento',
        description: 'Descrição da tarefa',
        demandId: demand.id,
        planId: plan.id,
        status: 'Executing',
        order: 1,
      },
    });
    taskId = task.id;

    // Tentativa de execução concluída com resultado (sem decisão ainda)
    const attempt = await prisma.executionAttempt.create({
      data: {
        taskId,
        status: 'CompletedWithResult',
        startedAt: new Date(),
        finishedAt: new Date(),
        creditConsumed: 1,
        creditRefunded: 0,
      },
    });

    await prisma.executionResult.create({
      data: {
        executionAttemptId: attempt.id,
        diff: { files: [] },
        filesChanged: 1,
        summary: 'Resultado da execução',
        decision: null,
        decisionReason: null,
        decidedAt: null,
      },
    });

    // Conta GitHub vinculada ao OUTRO desenvolvedor (não é dono da tarefa)
    const githubAccountOutro = await prisma.gitHubAccount.create({
      data: {
        id: '00000000-0000-0000-0000-000000000501',
        githubUserId: 'gh-e2e-isolamento-outro',
        githubLogin: 'e2eisolamentooutro',
        accessToken: 'ghp_e2e_isolamento_outro_token',
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor outro (tentará aprovar/rejeitar a tarefa alheia)
    const desenvolvedorOutro = await prisma.developer.create({
      data: {
        email: 'dev-outro-isolamento@test.com',
        name: 'Dev Outro Isolamento',
        githubAccountId: githubAccountOutro.id,
      },
    });

    // Token JWT do OUTRO desenvolvedor
    accessTokenOutroDev = await jwtService.signAsync({
      userId: desenvolvedorOutro.id,
      email: desenvolvedorOutro.email,
    });
  });

  afterAll(async () => {
    await prisma.$transaction(async (tx) => {
      await tx.executionResult.deleteMany({});
      await tx.executionAttempt.deleteMany({});
      await tx.taskDependency.deleteMany({});
      await tx.task.deleteMany({});
      await tx.taskPlan.deleteMany({});
      await tx.demand.deleteMany({});
      await tx.project.deleteMany({});
      await tx.repository.deleteMany({});
      await tx.gitHubAccount.deleteMany({});
      await tx.creditMovement.deleteMany({});
      await tx.creditBalance.deleteMany({});
      await tx.developer.deleteMany({});
    });
    await app.close();
  });

  it('deve impedir a aprovação do resultado por outro desenvolvedor (403)', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/tarefas/${taskId}/resultados/aprovar`)
      .set('Authorization', `Bearer ${accessTokenOutroDev}`)
      .send({})
      .expect(403);

    expect(
      (response.body as { message?: string }).message,
    ).toContain('não tem permissão');
  });

  it('deve impedir a rejeição do resultado por outro desenvolvedor (403)', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/tarefas/${taskId}/resultados/rejeitar`)
      .set('Authorization', `Bearer ${accessTokenOutroDev}`)
      .send({ motivo: 'Resultado não atende aos requisitos.' })
      .expect(403);

    expect(
      (response.body as { message?: string }).message,
    ).toContain('não tem permissão');
  });
});
