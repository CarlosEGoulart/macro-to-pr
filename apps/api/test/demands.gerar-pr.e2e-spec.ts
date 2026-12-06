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
 * E2E — US10 / CA1: Gerar Pull Request final da Demanda (POST /demandas/:id/gerar-pr).
 *
 * Cenário: Demanda com Plano de Tarefas aprovado, todas as Tarefas possuem
 * Resultado de execução aprovado (última tentativa aprovada de cada Tarefa),
 * desenvolvedor autenticado e dono da Demanda → deve criar o Pull Request
 * no Repositório associado (referência persistida na Demanda) e retornar 201
 * com o número e URL do PR, contendo o diff agregado das últimas tentativas
 * aprovadas em ordem do Plano.
 */
describe('Gerar PR (e2e) - POST /demandas/:id/gerar-pr (CA1)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let demandId: string;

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
        executionAttempt: { task: { demand: { title: { contains: 'gerar-pr-ca1-' } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca1-' } } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca1-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca1-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca1-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'gerar-pr-ca1-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'gerar-pr-ca1-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'gerar-pr-ca1-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'gerar-pr-ca1' } },
    });

    // Conta GitHub do desenvolvedor (exigida pelo FK de Developer e Repository).
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-gerar-pr-ca1-${Date.now()}`,
        githubLogin: `gerar-pr-ca1-${Date.now()}`,
        accessToken: `ghp_test_${Date.now()}_ca1_token`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor autenticado.
    const developer = await prisma.developer.create({
      data: {
        email: `gerar-pr-ca1-dev-${Date.now()}@test.com`,
        name: 'Dev Gerar PR CA1',
        githubAccountId: githubAccount.id,
      },
    });
    developerId = developer.id;

    // Repositório da conta GitHub.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: `gerar-pr-ca1-repo-${Date.now()}`,
        fullName: 'owner/gerar-pr-ca1-repo',
        url: 'https://github.com/owner/gerar-pr-ca1-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto do desenvolvedor com repositório associado.
    const project = await prisma.project.create({
      data: {
        name: `gerar-pr-ca1-projeto-${Date.now()}`,
        developerId,
        repositoryId: repository.id,
      },
    });

    // Demanda pertencente ao desenvolvedor, com plano aprovado.
    const demand = await prisma.demand.create({
      data: {
        title: `gerar-pr-ca1-demanda-${Date.now()}`,
        description: 'Demanda com todas as tarefas aprovadas para geração de PR.',
        type: 'feature',
        priority: 'high',
        projectId: project.id,
        status: 'PlanApproved',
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
        title: `gerar-pr-ca1-tarefa-1-${Date.now()}`,
        description: 'Primeira tarefa aprovada.',
        demandId,
        planId: plan.id,
        status: TaskStatus.Approved,
        order: 1,
      },
    });

    const task2 = await prisma.task.create({
      data: {
        title: `gerar-pr-ca1-tarefa-2-${Date.now()}`,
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

    // Tarefa 2: tentativa executada com resultado aprovado (última tentativa aprovada).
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
        executionAttempt: { task: { demand: { title: { contains: 'gerar-pr-ca1-' } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca1-' } } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca1-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca1-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca1-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'gerar-pr-ca1-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'gerar-pr-ca1-' } } });
    await prisma.repository.deleteMany({
      where: { name: { contains: 'gerar-pr-ca1-repo-' } },
    });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'gerar-pr-ca1-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'gerar-pr-ca1' } },
    });
    await app.close();
  });

  it('deve criar o Pull Request e retornar 201 com a referência do PR (CA1)', async () => {
    const response = await request(app.getHttpServer())
      .post(`/demands/${demandId}/gerar-pr`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    const body = (response.body.data ?? response.body) as {
      githubPrNumber: number;
      githubPrUrl: string;
    };

    expect(body.githubPrNumber).toBeDefined();
    expect(typeof body.githubPrNumber).toBe('number');
    expect(body.githubPrUrl).toBeDefined();
    expect(typeof body.githubPrUrl).toBe('string');
    expect(body.githubPrUrl).toContain('/pull/');

    // A referência do PR deve estar persistida na Demanda.
    const demand = await prisma.demand.findUnique({ where: { id: demandId } });
    expect(demand).not.toBeNull();
    expect(demand!.githubPrNumber).toBe(body.githubPrNumber);
    expect(demand!.githubPrUrl).toBe(body.githubPrUrl);
  });
});

/**
 * E2E — US10 / CA2: Gerar Pull Request final impedido por tarefas sem
 * Resultado de execução aprovado.
 *
 * Cenário: Demanda com Plano de Tarefas aprovado, pelo menos uma Tarefa sem
 * Resultado de execução aprovado, desenvolvedor autenticado e dono da Demanda
 * → a geração é impedida e a resposta 400 lista quais Tarefas impedem a
 * conclusão da Demanda.
 */
describe('Gerar PR (e2e) - POST /demandas/:id/gerar-pr (CA2)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let demandId: string;
  let tarefaImpedidoraId: string;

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
        executionAttempt: { task: { demand: { title: { contains: 'gerar-pr-ca2-' } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca2-' } } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca2-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca2-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca2-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'gerar-pr-ca2-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'gerar-pr-ca2-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'gerar-pr-ca2-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'gerar-pr-ca2' } },
    });

    // Conta GitHub do desenvolvedor (exigida pelo FK de Developer e Repository).
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-gerar-pr-ca2-${Date.now()}`,
        githubLogin: `gerar-pr-ca2-${Date.now()}`,
        accessToken: `ghp_test_${Date.now()}_ca2_token`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor autenticado.
    const developer = await prisma.developer.create({
      data: {
        email: `gerar-pr-ca2-dev-${Date.now()}@test.com`,
        name: 'Dev Gerar PR CA2',
        githubAccountId: githubAccount.id,
      },
    });
    developerId = developer.id;

    // Repositório da conta GitHub.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: `gerar-pr-ca2-repo-${Date.now()}`,
        fullName: 'owner/gerar-pr-ca2-repo',
        url: 'https://github.com/owner/gerar-pr-ca2-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto do desenvolvedor com repositório associado.
    const project = await prisma.project.create({
      data: {
        name: `gerar-pr-ca2-projeto-${Date.now()}`,
        developerId,
        repositoryId: repository.id,
      },
    });

    // Demanda pertencente ao desenvolvedor, com plano aprovado.
    const demand = await prisma.demand.create({
      data: {
        title: `gerar-pr-ca2-demanda-${Date.now()}`,
        description: 'Demanda com tarefa sem resultado aprovado para validar impedimento de PR.',
        type: 'feature',
        priority: 'high',
        projectId: project.id,
        status: 'PlanApproved',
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

    // Tarefa 1: com resultado de execução aprovado (não impede a geração).
    const taskAprovada = await prisma.task.create({
      data: {
        title: `gerar-pr-ca2-tarefa-aprovada-${Date.now()}`,
        description: 'Tarefa com resultado aprovado.',
        demandId,
        planId: plan.id,
        status: TaskStatus.Approved,
        order: 1,
      },
    });
    const attemptAprovada = await prisma.executionAttempt.create({
      data: {
        taskId: taskAprovada.id,
        status: ExecutionAttemptStatus.CompletedWithResult,
        startedAt: new Date(Date.now() - 20000),
        finishedAt: new Date(),
        creditConsumed: 1,
        creditRefunded: 0,
      },
    });
    await prisma.executionResult.create({
      data: {
        executionAttemptId: attemptAprovada.id,
        diff: JSON.stringify({ arquivos: [] }),
        filesChanged: 0,
        summary: 'Resultado aprovado.',
        decision: ExecutionResultDecision.Approved,
        decidedAt: new Date(),
      },
    });

    // Tarefa 2: SEM resultado de execução aprovado (impede a geração do PR).
    // Possui tentativa concluída, mas o Resultado ainda não foi decidido
    // (decision ausente) → não conta como aprovado.
    const taskImpedidora = await prisma.task.create({
      data: {
        title: `gerar-pr-ca2-tarefa-impedidora-${Date.now()}`,
        description: 'Tarefa sem resultado de execução aprovado.',
        demandId,
        planId: plan.id,
        status: TaskStatus.Approved,
        order: 2,
      },
    });
    tarefaImpedidoraId = taskImpedidora.id;
    const attemptImpedidora = await prisma.executionAttempt.create({
      data: {
        taskId: taskImpedidora.id,
        status: ExecutionAttemptStatus.CompletedWithResult,
        startedAt: new Date(Date.now() - 10000),
        finishedAt: new Date(),
        creditConsumed: 1,
        creditRefunded: 0,
      },
    });
    await prisma.executionResult.create({
      data: {
        executionAttemptId: attemptImpedidora.id,
        diff: JSON.stringify({ arquivos: [] }),
        filesChanged: 0,
        summary: 'Resultado pendente de decisão do desenvolvedor.',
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
        executionAttempt: { task: { demand: { title: { contains: 'gerar-pr-ca2-' } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca2-' } } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca2-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca2-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca2-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'gerar-pr-ca2-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'gerar-pr-ca2-' } } });
    await prisma.repository.deleteMany({
      where: { name: { contains: 'gerar-pr-ca2-repo-' } },
    });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'gerar-pr-ca2-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'gerar-pr-ca2' } },
    });
    await app.close();
  });

  it('deve impedir a geração e retornar 400 com a lista das tarefas impedidoras (CA2)', async () => {
    const response = await request(app.getHttpServer())
      .post(`/demands/${demandId}/gerar-pr`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);

    const body = response.body as {
      message: string;
      tarefasImpedidoras: Array<{ id: string; title: string }>;
    };

    // A resposta deve conter a lista das tarefas que impedem a conclusão.
    expect(body.tarefasImpedidoras).toBeInstanceOf(Array);
    expect(body.tarefasImpedidoras.length).toBeGreaterThan(0);
    // A tarefa sem resultado aprovado deve estar na lista (por id e título).
    expect(
      body.tarefasImpedidoras.some((t) => t.id === tarefaImpedidoraId),
    ).toBe(true);
    expect(
      body.tarefasImpedidoras.some((t) => t.title.includes('tarefa-impedidora')),
    ).toBe(true);
  });
});
