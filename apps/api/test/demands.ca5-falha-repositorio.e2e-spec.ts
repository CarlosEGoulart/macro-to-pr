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
 * E2E — US10 / CA5: Falha do repositório: estado de falha persistido e retry
 * após impedimento resolvido.
 *
 * Cenário: Demanda com Plano de Tarefas aprovado, todas as Tarefas com
 * Resultado de execução aprovado, desenvolvedor autenticado e dono da Demanda.
 *
 * Quando a criação do PR falha (repositório indisponível/sem acesso):
 *   a. nenhum trabalho aprovado é perdeu (tarefas com resultado aprovado
 *      permanecem aprovadas),
 *   b. o estado de falha fica registrado na Demanda (prFailureReason),
 *   c. retorna erro apropriado ao desenvolvedor.
 *
 * Quando o retry é feito após o impedimento resolvido:
 *   a. o PR é criado com sucesso,
 *   b. o estado de falha é limpo (prFailureReason = null),
 *   c. a referência do PR é persistida (githubPrNumber / githubPrUrl).
 */
describe('Gerar PR (e2e) - falha de repositório e retry (CA5)', () => {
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
        executionAttempt: { task: { demand: { title: { contains: 'gerar-pr-ca5-' } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca5-' } } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca5-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca5-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca5-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'gerar-pr-ca5-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'gerar-pr-ca5-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'gerar-pr-ca5-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'gerar-pr-ca5' } },
    });

    // Conta GitHub do desenvolvedor (exigida pelo FK de Developer e Repository).
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-gerar-pr-ca5-${Date.now()}`,
        githubLogin: `gerar-pr-ca5-${Date.now()}`,
        accessToken: `ghp_test_${Date.now()}_ca5_token`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor autenticado.
    const developer = await prisma.developer.create({
      data: {
        email: `gerar-pr-ca5-dev-${Date.now()}@test.com`,
        name: 'Dev Gerar PR CA5',
        githubAccountId: githubAccount.id,
      },
    });
    developerId = developer.id;

    // Repositório da conta GitHub.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: `gerar-pr-ca5-repo-${Date.now()}`,
        fullName: 'owner/gerar-pr-ca5-repo',
        url: 'https://github.com/owner/gerar-pr-ca5-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto do desenvolvedor com repositório associado.
    const project = await prisma.project.create({
      data: {
        name: `gerar-pr-ca5-projeto-${Date.now()}`,
        developerId,
        repositoryId: repository.id,
      },
    });

    // Demanda pertencente ao desenvolvedor, com plano aprovado.
    const demand = await prisma.demand.create({
      data: {
        title: `gerar-pr-ca5-demanda-${Date.now()}`,
        description: 'Demanda com todas as tarefas aprovadas para testar falha de repositório.',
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
        title: `gerar-pr-ca5-tarefa-1-${Date.now()}`,
        description: 'Primeira tarefa aprovada.',
        demandId,
        planId: plan.id,
        status: TaskStatus.Approved,
        order: 1,
      },
    });

    const task2 = await prisma.task.create({
      data: {
        title: `gerar-pr-ca5-tarefa-2-${Date.now()}`,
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
        executionAttempt: { task: { demand: { title: { contains: 'gerar-pr-ca5-' } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca5-' } } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca5-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca5-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca5-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'gerar-pr-ca5-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'gerar-pr-ca5-' } } });
    await prisma.repository.deleteMany({
      where: { name: { contains: 'gerar-pr-ca5-repo-' } },
    });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'gerar-pr-ca5-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'gerar-pr-ca5' } },
    });
    await app.close();
  });

  it('deve persistir estado de falha quando o repositório está indisponível, não perder trabalho aprovado e permitir retry após resolução (CA5)', async () => {
    // 1. Força a falha na criação do PR (repositório indisponível/sem acesso).
    process.env.MACRO2PR_FORCE_GITHUB_PR_FAILURE = 'true';

    // 2. Primeira tentativa: deve falhar com 400 e registrar estado de falha.
    const failureResponse = await request(app.getHttpServer())
      .post(`/demands/${demandId}/gerar-pr`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);

    const failureBody = failureResponse.body as {
      message: string;
      failureReason: string;
    };

    expect(failureBody.message).toBeDefined();
    expect(failureBody.failureReason).toBeDefined();
    expect(failureBody.failureReason).toContain('indisponível');

    // 3. Verifica que o estado de falha está registrado na Demanda.
    const demandAposFalha = await prisma.demand.findUnique({ where: { id: demandId } });
    expect(demandAposFalha).not.toBeNull();
    expect(demandAposFalha!.prFailureReason).toBeDefined();
    expect(demandAposFalha!.prFailureReason).toContain('indisponível');
    // A referência do PR não deve ter sido persistida (falhou).
    expect(demandAposFalha!.githubPrNumber).toBeNull();
    expect(demandAposFalha!.githubPrUrl).toBeNull();

    // 4. Verifica que nenhum trabalho aprovado foi perdido: as tarefas
    //    continuam com resultado de execução aprovado.
    const demandComTarefas = await prisma.demand.findUnique({
      where: { id: demandId },
      include: {
        tasks: {
          orderBy: { order: 'asc' },
          include: {
            executionAttempts: {
              where: { status: ExecutionAttemptStatus.CompletedWithResult },
              include: { result: true },
            },
          },
        },
      },
    });
    expect(demandComTarefas).not.toBeNull();
    for (const task of demandComTarefas!.tasks) {
      const possuiResultadoAprovado = task.executionAttempts.some(
        (attempt) => attempt.result?.decision === ExecutionResultDecision.Approved,
      );
      expect(possuiResultadoAprovado).toBe(true);
    }

    // 5. Resolve o impedimento: remove a variável que força a falha.
    delete process.env.MACRO2PR_FORCE_GITHUB_PR_FAILURE;

    // 6. Retry: a criação do PR deve agora ter sucesso.
    const retryResponse = await request(app.getHttpServer())
      .post(`/demands/${demandId}/gerar-pr`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    const retryBody = (retryResponse.body.data ?? retryResponse.body) as {
      githubPrNumber: number;
      githubPrUrl: string;
    };

    expect(retryBody.githubPrNumber).toBeDefined();
    expect(typeof retryBody.githubPrNumber).toBe('number');
    expect(retryBody.githubPrUrl).toBeDefined();
    expect(typeof retryBody.githubPrUrl).toBe('string');
    expect(retryBody.githubPrUrl).toContain('/pull/');

    // 7. Verifica que o estado de falha foi limpo e a referência do PR foi persistida.
    const demandAposRetry = await prisma.demand.findUnique({ where: { id: demandId } });
    expect(demandAposRetry).not.toBeNull();
    expect(demandAposRetry!.prFailureReason).toBeNull();
    expect(demandAposRetry!.githubPrNumber).toBe(retryBody.githubPrNumber);
    expect(demandAposRetry!.githubPrUrl).toBe(retryBody.githubPrUrl);
  });
});
