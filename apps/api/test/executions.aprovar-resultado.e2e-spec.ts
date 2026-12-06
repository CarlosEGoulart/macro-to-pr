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

describe('Executions (e2e) - PATCH /tarefas/:id/resultados/aprovar (CA1)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let accessToken: string;
  let developerId: string;
  let projectId: string;
  let taskId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule,],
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

    // Conta GitHub vinculada ao desenvolvedor
    await prisma.gitHubAccount.create({
      data: {
        id: '00000000-0000-0000-0000-000000000400',
        githubUserId: 'gh-e2e-aprovar-user',
        githubLogin: 'e2eaprovar',
        accessToken: 'ghp_e2e_aprovar_token',
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor dono do projeto
    const developer = await prisma.developer.create({
      data: {
        email: 'dev-aprovar@test.com',
        name: 'Dev Aprovar Teste',
        githubAccountId: '00000000-0000-0000-0000-000000000400',
      },
    });
    developerId = developer.id;

    const repository = await prisma.repository.create({
      data: {
        githubAccountId: '00000000-0000-0000-0000-000000000400',
        name: 'repo-aprovar',
        fullName: 'owner/repo-aprovar',
        url: 'https://github.com/owner/repo-aprovar',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto associado ao desenvolvedor e ao repositório
    const project = await prisma.project.create({
      data: {
        name: 'Projeto Aprovar',
        developerId,
        repositoryId: repository.id,
      },
    });
    projectId = project.id;

    // Demanda
    const demand = await prisma.demand.create({
      data: {
        title: 'Demanda Aprovar',
        description: 'Descrição',
        type: 'feature',
        priority: 'high',
        projectId,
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

    // Tarefa (status inicial não importa, será atualizada para Approved)
    const task = await prisma.task.create({
      data: {
        title: 'Tarefa Aprovar',
        description: 'Descrição da tarefa',
        demandId: demand.id,
        planId: plan.id,
        status: 'Executing',
        order: 1,
      },
    });
    taskId = task.id;

    // Tentativa de execução concluída com resultado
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

    // Resultado de execução (sem decisão ainda - aguarda a aprovação do desenvolvedor)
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

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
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

  it('deve aprovar o resultado e deixar a Tarefa com status Approved (CA1)', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/tarefas/${taskId}/resultados/aprovar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({})
      .expect(200);

    const body = (response.body.data ?? response.body) as { status: string };
    expect(body.status).toBe('Approved');
  });
});
