process.env.DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgresql://app:app@localhost:5432/appdb?schema=public';
process.env.JWT_SECRET = 'test-secret-123456';

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { AppModule } from '../src/app.module.js';
import request from 'supertest';
import {
  TaskPlanStatus,
  TaskStatus,
  ExecutionAttemptStatus,
  ExecutionResultDecision,
} from '../src/generated/prisma/client.js';

/**
 * E2E — US10 / CA4: PR já existe → não cria segundo PR, redireciona ao existente.
 *
 * Cenário: Demanda com Plano de Tarefas aprovado, todas as Tarefas com Resultado
 * de execução aprovado e com um Pull Request FINAL JÁ EXISTENTE
 * (githubPrNumber/githubPrUrl preenchidos na Demanda). O desenvolvedor autenticado
 * e dono da Demanda chama POST /demandas/:id/gerar-pr DUAS VEZES.
 *
 * Espera: apenas um Pull Request existe (o já existente), nenhuma chamada ao
 * GitHub é feita novamente, e AMBAS as respostas apontam para o PR existente
 * (mesmo githubPrNumber/githubPrUrl).
 *
 * Este teste FALHA (RED) enquanto não houver a regra de idempotência:
 * antes dela, o serviço simplesmente recria/sobrescreve a referência (stub com
 * githubPrNumber = 1) em vez de devolver o PR já existente.
 */
describe('Gerar PR (e2e) - PR já existe, não cria segundo (CA4)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let demandId: string;

  // Referência do PR que já existe na Demanda antes de qualquer chamada.
  const EXISTING_PR_NUMBER = 42;
  const EXISTING_PR_URL =
    'https://github.com/owner/gerar-pr-ca4-repo/pull/42';

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = moduleFixture.get(PrismaService);
    jwtService = moduleFixture.get(JwtService);

    // Estado limpo e idempotente para os desenvolvedores de teste desta spec.
    await prisma.executionResult.deleteMany({
      where: {
        executionAttempt: { task: { demand: { title: { contains: 'gerar-pr-ca4-' } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca4-' } } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca4-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca4-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca4-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'gerar-pr-ca4-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'gerar-pr-ca4-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'gerar-pr-ca4-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'gerar-pr-ca4' } },
    });

    // Conta GitHub do desenvolvedor (exigida pelo FK de Developer e Repository).
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-gerar-pr-ca4-${Date.now()}`,
        githubLogin: `gerar-pr-ca4-${Date.now()}`,
        accessToken: `ghp_test_${Date.now()}_ca4_token`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor autenticado.
    const developer = await prisma.developer.create({
      data: {
        email: `gerar-pr-ca4-dev-${Date.now()}@test.com`,
        name: 'Dev Gerar PR CA4',
        githubAccountId: githubAccount.id,
      },
    });
    developerId = developer.id;

    // Repositório da conta GitHub.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: `gerar-pr-ca4-repo-${Date.now()}`,
        fullName: 'owner/gerar-pr-ca4-repo',
        url: 'https://github.com/owner/gerar-pr-ca4-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto do desenvolvedor com repositório associado.
    const project = await prisma.project.create({
      data: {
        name: `gerar-pr-ca4-projeto-${Date.now()}`,
        developerId,
        repositoryId: repository.id,
      },
    });

    // Demanda pertencente ao desenvolvedor, com plano aprovado e PR JÁ EXISTENTE.
    const demand = await prisma.demand.create({
      data: {
        title: `gerar-pr-ca4-demanda-${Date.now()}`,
        description: 'Demanda com PR final já existente para validar idempotência.',
        type: 'feature',
        priority: 'high',
        projectId: project.id,
        status: 'PlanApproved',
        githubPrNumber: EXISTING_PR_NUMBER,
        githubPrUrl: EXISTING_PR_URL,
      },
    });
    demandId = demand.id;

    // Plano APROVADO.
    const plan = await prisma.taskPlan.create({
      data: {
        demandId,
        status: TaskPlanStatus.Approved,
        approvedAt: new Date(),
      },
    });

    // Duas tarefas, em ordem do Plano, ambas com resultado aprovado.
    const task1 = await prisma.task.create({
      data: {
        title: `gerar-pr-ca4-tarefa-1-${Date.now()}`,
        description: 'Primeira tarefa aprovada.',
        demandId,
        planId: plan.id,
        status: TaskStatus.Approved,
        order: 1,
      },
    });

    const task2 = await prisma.task.create({
      data: {
        title: `gerar-pr-ca4-tarefa-2-${Date.now()}`,
        description: 'Segunda tarefa aprovada.',
        demandId,
        planId: plan.id,
        status: TaskStatus.Approved,
        order: 2,
      },
    });

    // Tarefa 1: tentativa executada com resultado aprovado.
    const attempt1 = await prisma.executionAttempt.create({
      data: {
        taskId: task1.id,
        status: ExecutionAttemptStatus.CompletedWithResult,
        startedAt: new Date(Date.now() - 10000),
        finishedAt: new Date(),
        creditConsumed: 1,
        creditRefunded: 0,
      },
    });
    await prisma.executionResult.create({
      data: {
        executionAttemptId: attempt1.id,
        diff: JSON.stringify({ arquivos: [{ path: 'src/a.ts', adicionado: 5, removido: 1 }] }),
        filesChanged: 1,
        summary: 'Resultado da tarefa 1.',
        decision: ExecutionResultDecision.Approved,
        decidedAt: new Date(),
      },
    });

    // Tarefa 2: tentativa executada com resultado aprovado.
    const attempt2 = await prisma.executionAttempt.create({
      data: {
        taskId: task2.id,
        status: ExecutionAttemptStatus.CompletedWithResult,
        startedAt: new Date(Date.now() - 5000),
        finishedAt: new Date(),
        creditConsumed: 1,
        creditRefunded: 0,
      },
    });
    await prisma.executionResult.create({
      data: {
        executionAttemptId: attempt2.id,
        diff: JSON.stringify({ arquivos: [{ path: 'src/b.ts', adicionado: 3, removido: 2 }] }),
        filesChanged: 1,
        summary: 'Resultado da tarefa 2.',
        decision: ExecutionResultDecision.Approved,
        decidedAt: new Date(),
      },
    });

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });
  });

  afterAll(async () => {
    // Limpeza dos recursos criados nesta spec (ordem respeita FKs).
    await prisma.executionResult.deleteMany({
      where: {
        executionAttempt: { task: { demand: { title: { contains: 'gerar-pr-ca4-' } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca4-' } } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca4-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca4-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca4-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'gerar-pr-ca4-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'gerar-pr-ca4-' } } });
    await prisma.repository.deleteMany({
      where: { name: { contains: 'gerar-pr-ca4-repo-' } },
    });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'gerar-pr-ca4-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'gerar-pr-ca4' } },
    });
    await app.close();
  });

  it('não cria segundo Pull Request e aponta para o existente em ambas as chamadas (CA4)', async () => {
    // 1ª chamada: já existe PR → deve retornar o PR existente, não criar novo.
    const firstResponse = await request(app.getHttpServer())
      .post(`/demands/${demandId}/gerar-pr`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    const firstBody = (firstResponse.body.data ?? firstResponse.body) as {
      githubPrNumber: number;
      githubPrUrl: string;
    };

    // A resposta da 1ª chamada deve apontar para o PR já existente.
    expect(firstBody.githubPrNumber).toBe(EXISTING_PR_NUMBER);
    expect(firstBody.githubPrUrl).toBe(EXISTING_PR_URL);

    // A referência na Demanda deve permanecer a do PR existente (não sobrescrito).
    const demandAfterFirst = await prisma.demand.findUnique({
      where: { id: demandId },
    });
    expect(demandAfterFirst!.githubPrNumber).toBe(EXISTING_PR_NUMBER);
    expect(demandAfterFirst!.githubPrUrl).toBe(EXISTING_PR_URL);

    // 2ª chamada: mesmo cenário, deve retornar o mesmo PR existente.
    const secondResponse = await request(app.getHttpServer())
      .post(`/demands/${demandId}/gerar-pr`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    const secondBody = (secondResponse.body.data ?? secondResponse.body) as {
      githubPrNumber: number;
      githubPrUrl: string;
    };

    // A resposta da 2ª chamada também aponta para o PR existente.
    expect(secondBody.githubPrNumber).toBe(EXISTING_PR_NUMBER);
    expect(secondBody.githubPrUrl).toBe(EXISTING_PR_URL);

    // Apenas um Pull Request existe na Demanda (não há segundo PR).
    const demandAfterSecond = await prisma.demand.findUnique({
      where: { id: demandId },
    });
    expect(demandAfterSecond!.githubPrNumber).toBe(EXISTING_PR_NUMBER);
    expect(demandAfterSecond!.githubPrUrl).toBe(EXISTING_PR_URL);
  });
});
