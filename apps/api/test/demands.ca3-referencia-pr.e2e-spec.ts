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
 * E2E — US10 / CA3: Referência do Pull Request acessível na consulta da Demanda.
 *
 * Cenário: Demanda com Plano de Tarefas aprovado e todas as Tarefas com
 * Resultado de execução aprovado; desenvolvedor autenticado e dono da Demanda.
 * Após criar o Pull Request com sucesso (POST /demandas/:id/gerar-pr → 201),
 * ao consultar a Demanda (GET /demandas/:id) a referência do PR
 * (número/URL) deve estar presente na resposta.
 *
 * Este teste FALHA (RED) enquanto a referência do PR não for persistida na
 * entidade Demand e retornada pela consulta. O campo só existe no banco após
 * a migração `20261206000000_add_pr_reference_to_demand` ser aplicada.
 */
describe('Gerar PR (e2e) - referência acessível na consulta da Demanda (CA3)', () => {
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
        executionAttempt: { task: { demand: { title: { contains: 'gerar-pr-ca3-' } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca3-' } } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca3-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca3-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca3-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'gerar-pr-ca3-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'gerar-pr-ca3-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'gerar-pr-ca3-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'gerar-pr-ca3' } },
    });

    // Conta GitHub do desenvolvedor (exigida pelo FK de Developer e Repository).
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-gerar-pr-ca3-${Date.now()}`,
        githubLogin: `gerar-pr-ca3-${Date.now()}`,
        accessToken: `ghp_test_${Date.now()}_ca3_token`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor autenticado.
    const developer = await prisma.developer.create({
      data: {
        email: `gerar-pr-ca3-dev-${Date.now()}@test.com`,
        name: 'Dev Gerar PR CA3',
        githubAccountId: githubAccount.id,
      },
    });
    developerId = developer.id;

    // Repositório da conta GitHub.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: `gerar-pr-ca3-repo-${Date.now()}`,
        fullName: 'owner/gerar-pr-ca3-repo',
        url: 'https://github.com/owner/gerar-pr-ca3-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto do desenvolvedor com repositório associado.
    const project = await prisma.project.create({
      data: {
        name: `gerar-pr-ca3-projeto-${Date.now()}`,
        developerId,
        repositoryId: repository.id,
      },
    });

    // Demanda pertencente ao desenvolvedor, com plano aprovado.
    const demand = await prisma.demand.create({
      data: {
        title: `gerar-pr-ca3-demanda-${Date.now()}`,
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
        title: `gerar-pr-ca3-tarefa-1-${Date.now()}`,
        description: 'Primeira tarefa aprovada.',
        demandId,
        planId: plan.id,
        status: TaskStatus.Approved,
        order: 1,
      },
    });

    const task2 = await prisma.task.create({
      data: {
        title: `gerar-pr-ca3-tarefa-2-${Date.now()}`,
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
        executionAttempt: { task: { demand: { title: { contains: 'gerar-pr-ca3-' } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca3-' } } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'gerar-pr-ca3-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca3-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'gerar-pr-ca3-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'gerar-pr-ca3-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'gerar-pr-ca3-' } } });
    await prisma.repository.deleteMany({
      where: { name: { contains: 'gerar-pr-ca3-repo-' } },
    });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'gerar-pr-ca3-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'gerar-pr-ca3' } },
    });
    await app.close();
  });

  it('deve retornar a referência do PR na consulta da Demanda após criá-lo com sucesso (CA3)', async () => {
    // 1. Cria o Pull Request final (stub determinístico, Tarefa 1 / CA1).
    const createResponse = await request(app.getHttpServer())
      .post(`/demands/${demandId}/gerar-pr`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    const prRef = (createResponse.body.data ?? createResponse.body) as {
      githubPrNumber: number;
      githubPrUrl: string;
    };

    expect(prRef.githubPrNumber).toBeDefined();
    expect(typeof prRef.githubPrNumber).toBe('number');
    expect(prRef.githubPrUrl).toBeDefined();
    expect(typeof prRef.githubPrUrl).toBe('string');
    expect(prRef.githubPrUrl).toContain('/pull/');

    // 2. Consulta a Demanda e verifica que a referência do PR está acessível.
    const response = await request(app.getHttpServer())
      .get(`/demands/${demandId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    const body = (response.body.data ?? response.body) as {
      id: string;
      githubPrNumber: number | null;
      githubPrUrl: string | null;
    };

    expect(body.id).toBe(demandId);
    // A referência do PR (número e URL) deve estar presente na resposta.
    expect(body.githubPrNumber).toBe(prRef.githubPrNumber);
    expect(body.githubPrUrl).toBe(prRef.githubPrUrl);
  });
});
