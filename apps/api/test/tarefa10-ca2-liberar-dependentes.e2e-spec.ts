import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { AppModule } from '../src/app.module.js';
import request from 'supertest';

/**
 * Tarefa 2 — CA2 (US08): Liberar tarefas dependentes ao aprovar.
 *
 * Critério de aceite:
 *  - CA2 — Dado que uma Tarefa aprovada era dependência de outras Tarefas,
 *    quando seu Resultado de execução é aprovado, então as Tarefas
 *    dependentes que não possuam outras dependências pendentes passam a
 *    ficar aptas a seguir para execução (status `Eligible`).
 *
 * Fluxo do teste (integração, ponto a ponta):
 *  1. Insere dados direto no banco via Prisma (Developer, GitHubAccount,
 *     Repository, Project, Demand, TaskPlan aprovado, Tarefa A (dependência),
 *     Tarefa B (dependente de A), Tarefas C/D (cenário negativo),
 *     ExecutionAttempt concluída + ExecutionResult de A).
 *  2. Gera um JWT válido para o Desenvolvedor dono do projeto.
 *  3. Chama PATCH /tarefas/:id/resultados/aprovar com o token.
 *  4. Verifica que a Tarefa A virou 'Approved' e a Tarefa B virou 'Eligible',
 *    enquanto a Tarefa C (ainda com dependência pendente D) não é liberada.
 *
 * O teste DEVE falhar (RED) antes da regra de CA2 existir no repository.
 */
describe('Tarefa 2 — CA2: liberar tarefas dependentes ao aprovar resultado', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;

  let developerId: string;
  let demandId: string;
  let planId: string;
  let githubAccountId: string;
  let repositoryId: string;
  let token: string;
  let taskDependenciaId: string; // Tarefa A (dependência que será aprovada)
  let taskDependenteId: string; // Tarefa B (dependente de A, deve virar Eligible)
  let _taskOutraDependenciaId: string; // Tarefa D (dependência pendente de C)

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = moduleRef.get(PrismaService);
    jwtService = moduleRef.get(JwtService);

    // 1. Desenvolvedor dono do projeto (isolamento).
    const sufixo = Date.now().toString();
    const developer = await prisma.developer.create({
      data: {
        email: `dev-ca2-${sufixo}@example.com`,
        name: 'Dev CA2',
      },
    });
    developerId = developer.id;
    token = await jwtService.signAsync({
      sub: developerId,
      email: developer.email,
      role: 'Developer',
    });

    // 2. GitHubAccount → Repository → Project → Demand → TaskPlan aprovado.
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `ca2-gh-${sufixo}`,
        githubLogin: `devca2-${sufixo}`,
        accessToken: 'gh-token',
        scopes: '',
      },
    });
    githubAccountId = githubAccount.id;
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: 'repo-ca2',
        fullName: 'devca2/repo-ca2',
        url: 'https://github.com/devca2/repo-ca2',
        owner: 'devca2',
        private: false,
      },
    });
    repositoryId = repository.id;
    const project = await prisma.project.create({
      data: { name: 'Projeto CA2', developerId, repositoryId: repository.id },
    });
    const demand = await prisma.demand.create({
      data: {
        title: 'Demanda CA2',
        description: 'd',
        type: 'feature',
        priority: 'low',
        projectId: project.id,
        status: 'PlanApproved',
      },
    });
    demandId = demand.id;
    const plan = await prisma.taskPlan.create({
      data: { demandId: demand.id, status: 'Approved' },
    });
    planId = plan.id;

    // 3. Tarefa A (dependência) com resultado já produzido/revisado.
    const taskA = await prisma.task.create({
      data: {
        title: 'Tarefa A',
        description: 'a',
        demandId: demand.id,
        planId: plan.id,
        status: 'Executing',
        order: 1,
      },
    });
    taskDependenciaId = taskA.id;

    // 4. Tarefa B depende de A e está pendente.
    const taskB = await prisma.task.create({
      data: {
        title: 'Tarefa B',
        description: 'b',
        demandId: demand.id,
        planId: plan.id,
        status: 'Pending',
        order: 2,
      },
    });
    taskDependenteId = taskB.id;
    await prisma.taskDependency.create({
      data: { taskId: taskB.id, dependsOnTaskId: taskA.id },
    });

    // 5. (Cenário negativo) Tarefa C depende de A e de D (pendente),
    //    portanto NÃO deve virar Eligible só por A ser aprovada.
    const taskC = await prisma.task.create({
      data: {
        title: 'Tarefa C',
        description: 'c',
        demandId: demand.id,
        planId: plan.id,
        status: 'Pending',
        order: 3,
      },
    });
    const taskD = await prisma.task.create({
      data: {
        title: 'Tarefa D (pendente)',
        description: 'd',
        demandId: demand.id,
        planId: plan.id,
        status: 'Pending',
        order: 4,
      },
    });
    _taskOutraDependenciaId = taskD.id;
    await prisma.taskDependency.create({
      data: { taskId: taskC.id, dependsOnTaskId: taskA.id },
    });
    await prisma.taskDependency.create({
      data: { taskId: taskC.id, dependsOnTaskId: taskD.id },
    });

    // 6. ExecutionAttempt concluída + ExecutionResult de A (sem decisão ainda).
    const attempt = await prisma.executionAttempt.create({
      data: {
        taskId: taskA.id,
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
        diff: '{}',
        filesChanged: 0,
        summary: 'resultado da tarefa A',
      },
    });
  });

  afterAll(async () => {
    // Limpa os dados de teste criados nesta especificação (só quando foram
    // criados com sucesso no beforeAll; evita falhar quando o beforeAll cai).
    // Ordem respeita as FKs: dependências → resultados/tentativas → tarefas
    // → plano → demanda → projeto → repositório → conta GitHub → desenvolvedor.
    try {
      // Ordem respeita as FKs: dependências → resultados/tentativas → tarefas
      // → plano → demanda → projeto → repositório → conta GitHub → desenvolvedor.
      await prisma.taskDependency.deleteMany({
        where: {
          OR: [
            { task: { demandId } },
            { dependsOnTask: { demandId } },
          ],
        },
      });
      await prisma.executionResult.deleteMany({
        where: { executionAttempt: { task: { demandId } } },
      });
      await prisma.executionAttempt.deleteMany({
        where: { task: { demandId } },
      });
      await prisma.task.deleteMany({ where: { demandId } });
      if (planId) {
        await prisma.taskPlan.delete({ where: { id: planId } });
      }
      if (demandId) {
        await prisma.demand.delete({ where: { id: demandId } });
      }
      await prisma.project.deleteMany({ where: { developerId } });
      if (repositoryId) {
        await prisma.repository.delete({ where: { id: repositoryId } });
      }
      if (githubAccountId) {
        await prisma.gitHubAccount.delete({
          where: { id: githubAccountId },
        });
      }
      await prisma.developer.delete({ where: { id: developerId } });
    } finally {
      await app.close();
    }
  });

  it('deve aprovar o resultado e liberar a tarefa dependente sem outras pendentes para Eligible (CA2)', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/tarefas/${taskDependenciaId}/resultados/aprovar`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.data.status).toBe('Approved');

    // A tarefa dependente B, cuja única dependência (A) foi aprovada, vira Eligible.
    const taskB = await prisma.task.findUnique({
      where: { id: taskDependenteId },
    });
    if (!taskB) {
      throw new Error('Tarefa B não encontrada.');
    }
    expect(taskB.status).toBe('Eligible');
  });

  it('não deve liberar a tarefa dependente que ainda possui outra dependência pendente (CA2 — escopo direto, não cascata)', async () => {
    const taskC = await prisma.task.findFirst({
      where: {
        demand: { project: { developerId } },
        title: 'Tarefa C',
      },
    });
    if (!taskC) {
      throw new Error('Tarefa C não encontrada.');
    }
    expect(taskC.status).toBe('Pending'); // não foi liberada por A sozinha
  });
});
