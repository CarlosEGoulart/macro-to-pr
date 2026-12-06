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
 * E2E — US10 / CA6: Isolamento — desenvolvedor não gera PR de demanda de
 * outro desenvolvedor (POST /demandas/:id/gerar-pr).
 *
 * Cenário: Demanda pertencente ao Desenvolvedor Dono, com Plano de Tarefas
 * aprovado e todas as Tarefas com Resultado de execução aprovado (estado em
 * que o dono obteria 201). O OUTRO desenvolvedor (não-dono) chama o endpoint
 * com seu próprio token → a ação deve ser impedida (403) e ele deve ser
 * informado de que não tem permissão.
 *
 * Sem a verificação de dono em `gerarPullRequestFinal`, o outro desenvolvedor
 * prosseguiria até criar o Pull Request (201); por isso este teste só passa
 * quando a verificação de isolamento está presente no serviço.
 */
describe('Gerar PR (e2e) - Isolamento: outro desenvolvedor não gera PR de demanda alheia (CA6)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let otherDeveloperAccessToken: string;
  let demandId: string;

  const PREFIX = 'gerar-pr-ca6-';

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
        executionAttempt: { task: { demand: { title: { contains: PREFIX } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: PREFIX } } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: PREFIX } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: PREFIX } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: PREFIX } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: PREFIX } } });
    await prisma.project.deleteMany({ where: { name: { contains: PREFIX } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: PREFIX } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: PREFIX } },
    });

    // Conta GitHub do desenvolvedor DONO da demanda/projeto.
    const githubAccountOwner = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-${PREFIX}dono-${Date.now()}`,
        githubLogin: `${PREFIX}dono-${Date.now()}`,
        accessToken: `ghp_test_${Date.now()}_dono`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor dono da demanda.
    const developerOwner = await prisma.developer.create({
      data: {
        email: `${PREFIX}dono-dev-${Date.now()}@test.com`,
        name: 'Dev Dono CA6',
        githubAccountId: githubAccountOwner.id,
      },
    });

    // Repositório da conta GitHub do dono.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccountOwner.id,
        name: `${PREFIX}repo-${Date.now()}`,
        fullName: 'owner/gerar-pr-ca6-repo',
        url: 'https://github.com/owner/gerar-pr-ca6-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto associado ao desenvolvedor dono.
    const project = await prisma.project.create({
      data: {
        name: `${PREFIX}projeto-${Date.now()}`,
        developerId: developerOwner.id,
        repositoryId: repository.id,
      },
    });

    // Demanda pertencente ao desenvolvedor dono, com plano aprovado.
    const demand = await prisma.demand.create({
      data: {
        title: `${PREFIX}demanda-${Date.now()}`,
        description:
          'Demanda do dono, com plano aprovado e todas as tarefas aprovadas.',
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

    // Duas tarefas, em ordem do Plano, ambas com resultado aprovado (estado
    // em que o dono geraria o PR com 201).
    for (let i = 1; i <= 2; i++) {
      const task = await prisma.task.create({
        data: {
          title: `${PREFIX}tarefa-${i}-${Date.now()}`,
          description: `Tarefa ${i} aprovada.`,
          demandId,
          planId: plan.id,
          status: TaskStatus.Approved,
          order: i,
        },
      });
      const attempt = await prisma.executionAttempt.create({
        data: {
          taskId: task.id,
          status: ExecutionAttemptStatus.CompletedWithResult,
          startedAt: new Date(Date.now() - 10000),
          finishedAt: new Date(),
          creditConsumed: 1,
          creditRefunded: 0,
        },
      });
      await prisma.executionResult.create({
        data: {
          executionAttemptId: attempt.id,
          diff: JSON.stringify({
            arquivos: [{ path: `src/t${i}.ts`, adicionado: i, removido: 0 }] },
          ),
          filesChanged: 1,
          summary: `Resultado da tarefa ${i}.`,
          decision: ExecutionResultDecision.Approved,
          decidedAt: new Date(),
        },
      });
    }

    // Conta GitHub vinculada ao OUTRO desenvolvedor (não é dono da demanda).
    const githubAccountOther = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-${PREFIX}outro-${Date.now()}`,
        githubLogin: `${PREFIX}outro-${Date.now()}`,
        accessToken: `ghp_test_${Date.now()}_outro`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor outro (tentará gerar o PR da demanda alheia).
    const otherDeveloper = await prisma.developer.create({
      data: {
        email: `${PREFIX}outro-dev-${Date.now()}@test.com`,
        name: 'Dev Outro CA6',
        githubAccountId: githubAccountOther.id,
      },
    });

    // Token JWT do OUTRO desenvolvedor.
    otherDeveloperAccessToken = await jwtService.signAsync({
      userId: otherDeveloper.id,
      email: otherDeveloper.email,
    });
  });

  afterAll(async () => {
    // Limpeza dos recursos criados nesta spec (ordem respeita FKs).
    await prisma.executionResult.deleteMany({
      where: {
        executionAttempt: { task: { demand: { title: { contains: PREFIX } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: PREFIX } } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: PREFIX } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: PREFIX } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: PREFIX } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: PREFIX } } });
    await prisma.project.deleteMany({ where: { name: { contains: PREFIX } } });
    await prisma.repository.deleteMany({
      where: { name: { contains: `${PREFIX}repo-` } },
    });
    await prisma.developer.deleteMany({
      where: { email: { contains: PREFIX } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: PREFIX } },
    });
    await app.close();
  });

  it('deve impedir a geração do PR por outro desenvolvedor e retornar 403 (CA6)', async () => {
    const response = await request(app.getHttpServer())
      .post(`/demands/${demandId}/gerar-pr`)
      .set('Authorization', `Bearer ${otherDeveloperAccessToken}`)
      .expect(403);

    const body = response.body as { message?: string };
    expect(body.message).toContain('não tem permissão');
  });
});
