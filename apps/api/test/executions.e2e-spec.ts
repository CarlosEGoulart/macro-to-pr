process.env.DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgresql://app:app@localhost:5432/appdb?schema=public';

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
  MovementType,
  MovementSource,
} from '../src/generated/prisma/client.js';

/**
 * E2E — US06 / CA1: Iniciar execução de Tarefa (POST /tarefas/:id/executar).
 *
 * Cenário: Tarefa em Plano de Tarefas aprovado, dependências atendidas,
 * saldo suficiente → deve criar ExecutionAttempt (status Executing) e debitar
 * 1 crédito, retornando 201.
 */
describe('Executions (e2e) - POST /tarefas/:id/executar (CA1)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let projectId: string;
  let demandId: string;
  let planId: string;
  let taskId: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = moduleFixture.get(PrismaService);
    jwtService = moduleFixture.get(JwtService);

    // Estado limpo e idempotente para os desenvolvedores de teste.
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-' } } },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-' } } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-' } },
    });

    // Conta GitHub do desenvolvedor (exigida pelo FK de Developer e Repository).
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-exec-${Date.now()}`,
        githubLogin: 'execgh',
        accessToken: `ghp_test_${Date.now()}_token`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor autenticado.
    const developer = await prisma.developer.create({
      data: {
        email: `exec-dev-${Date.now()}@test.com`,
        name: 'Dev Exec Teste',
        githubAccountId: githubAccount.id,
      },
    });
    developerId = developer.id;

    // Repositório da conta GitHub.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: `exec-repo-${Date.now()}`,
        fullName: 'owner/exec-repo',
        url: 'https://github.com/owner/exec-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto do desenvolvedor.
    const project = await prisma.project.create({
      data: {
        name: `exec-projeto-${Date.now()}`,
        developerId,
        repositoryId: repository.id,
      },
    });
    projectId = project.id;

    // Demanda pertencente ao desenvolvedor.
    const demand = await prisma.demand.create({
      data: {
        title: `exec-demanda-${Date.now()}`,
        description: 'Descrição da demanda de execução.',
        type: 'feature',
        priority: 'high',
        projectId,
        status: 'PlanApproved',
      },
    });
    demandId = demand.id;

    // Plano aprovado com a tarefa.
    const plan = await prisma.taskPlan.create({
      data: {
        demandId,
        status: TaskPlanStatus.Approved,
        approvedAt: new Date(),
      },
    });
    planId = plan.id;

    // Tarefa sem dependências (dependências atendidas).
    const task = await prisma.task.create({
      data: {
        title: `exec-tarefa-${Date.now()}`,
        description: 'Tarefa pronta para executar.',
        demandId,
        planId,
        status: TaskStatus.Eligible,
        order: 1,
      },
    });
    taskId = task.id;

    // Saldo suficiente (5 créditos) para o desenvolvedor.
    await prisma.creditBalance.create({
      data: { developerId, amount: 5 },
    });

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });
  });

  afterAll(async () => {
    // Limpeza dos recursos criados nesta spec (ordem respeita FKs).
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-' } } });
    await prisma.repository.deleteMany({ where: { name: { contains: 'exec-repo-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: 'execgh' },
    });
    await app.close();
  });

  it('deve iniciar a execução da tarefa e retornar 201 com ExecutionAttempt (CA1)', async () => {
    const saldoAntes = await prisma.creditBalance.findUnique({
      where: { developerId },
    });

    const response = await request(app.getHttpServer())
      .post(`/tarefas/${taskId}/executar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    const body = (response.body.data ?? response.body) as {
      id: string;
      taskId: string;
      status: string;
      creditConsumed: number;
      startedAt: string;
    };

    expect(body).toBeDefined();
    expect(body.id).toBeDefined();
    expect(body.taskId).toBe(taskId);
    expect(body.status).toBe(ExecutionAttemptStatus.Executing);
    expect(body.creditConsumed).toBe(1);
    expect(body.startedAt).toBeDefined();

    // ExecutionAttempt persistida no banco.
    const attempt = await prisma.executionAttempt.findUnique({
      where: { id: body.id },
    });
    expect(attempt).not.toBeNull();
    expect(attempt!.status).toBe(ExecutionAttemptStatus.Executing);
    expect(attempt!.creditConsumed).toBe(1);
    expect(attempt!.creditRefunded).toBe(0);
    expect(attempt!.startedAt).toBeDefined();
    expect(attempt!.finishedAt).toBeNull();

    // Saldo debitado em 1 crédito.
    const saldoDepois = await prisma.creditBalance.findUnique({
      where: { developerId },
    });
    expect(saldoDepois!.amount).toBe(saldoAntes!.amount - 1);

    // Movimentação de débito registrada.
    const movimento = await prisma.creditMovement.findFirst({
      where: {
        developerId,
        type: MovementType.Debit,
        source: MovementSource.ExecutionAttempt,
        sourceId: body.id,
      },
    });
    expect(movimento).not.toBeNull();
    expect(movimento!.amount).toBe(1);
  });
});

/**
 * E2E — US06 / CA2: Plano não aprovado impede a execução (POST /tarefas/:id/executar).
 *
 * Cenário: Tarefa pertencente a um Plano de Tarefas NÃO aprovado (status Generated),
 * desenvolvedor autenticado e com saldo suficiente → execução impedida (400) com
 * motivo informado, e nenhuma ExecutionAttempt é criada.
 */
describe('Executions (e2e) - POST /tarefas/:id/executar (CA2)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let taskId: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = moduleFixture.get(PrismaService);
    jwtService = moduleFixture.get(JwtService);

    // Estado limpo e idempotente para os desenvolvedores de teste desta spec.
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca2-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca2-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca2-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca2-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca2-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca2-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca2-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca2-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca2-' } },
    });

    // Conta GitHub do desenvolvedor (exigida pelo FK de Developer e Repository).
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-exec-ca2-${Date.now()}`,
        githubLogin: 'execghca2',
        accessToken: `ghp_test_${Date.now()}_ca2_token`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor autenticado.
    const developer = await prisma.developer.create({
      data: {
        email: `exec-ca2-dev-${Date.now()}@test.com`,
        name: 'Dev Exec CA2 Teste',
        githubAccountId: githubAccount.id,
      },
    });
    developerId = developer.id;

    // Repositório da conta GitHub.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: `exec-ca2-repo-${Date.now()}`,
        fullName: 'owner/exec-ca2-repo',
        url: 'https://github.com/owner/exec-ca2-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto do desenvolvedor.
    const project = await prisma.project.create({
      data: {
        name: `exec-ca2-projeto-${Date.now()}`,
        developerId,
        repositoryId: repository.id,
      },
    });

    // Demanda pertencente ao desenvolvedor.
    const demand = await prisma.demand.create({
      data: {
        title: `exec-ca2-demanda-${Date.now()}`,
        description: 'Descrição da demanda de execução (CA2).',
        type: 'feature',
        priority: 'high',
        projectId: project.id,
        status: 'PlanApproved',
      },
    });

    // Plano NÃO aprovado (status Generated) com a tarefa.
    const plan = await prisma.taskPlan.create({
      data: {
        demandId: demand.id,
        status: TaskPlanStatus.Generated,
      },
    });

    // Tarefa sem dependências.
    const task = await prisma.task.create({
      data: {
        title: `exec-ca2-tarefa-${Date.now()}`,
        description: 'Tarefa com plano não aprovado.',
        demandId: demand.id,
        planId: plan.id,
        status: TaskStatus.Pending,
        order: 1,
      },
    });
    taskId = task.id;

    // Saldo suficiente (5 créditos): o único impedimento deve ser o plano.
    await prisma.creditBalance.create({
      data: { developerId, amount: 5 },
    });

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });
  });

  afterAll(async () => {
    // Limpeza dos recursos criados nesta spec (ordem respeita FKs).
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca2-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca2-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca2-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca2-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca2-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca2-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca2-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca2-' } } });
    await prisma.repository.deleteMany({ where: { name: { contains: 'exec-ca2-repo-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca2-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: 'execghca2' },
    });
    await app.close();
  });

  it('deve impedir a execução (400) quando o plano não está aprovado, informando o motivo e sem criar ExecutionAttempt (CA2)', async () => {
    const response = await request(app.getHttpServer())
      .post(`/tarefas/${taskId}/executar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);

    expect(response.body.statusCode).toBe(400);
    expect(response.body.message).toContain('plano de tarefas não está aprovado');

    // Nenhuma ExecutionAttempt foi criada para esta tarefa.
    const attempts = await prisma.executionAttempt.count({
      where: { taskId },
    });
    expect(attempts).toBe(0);
  });
});

/**
 * E2E — US06 / CA3: Dependências pendentes impedem a execução com lista (POST /tarefas/:id/executar).
 *
 * Cenário: Tarefa em Plano de Tarefas aprovado, com saldo suficiente, mas com
 * dependências ainda não atendidas (status diferente de 'Approved') → execução
 * impedida (400) informando quais dependências bloqueiam, e nenhuma
 * ExecutionAttempt é criada.
 */
describe('Executions (e2e) - POST /tarefas/:id/executar (CA3)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let taskId: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = moduleFixture.get(PrismaService);
    jwtService = moduleFixture.get(JwtService);

    // Estado limpo e idempotente para os desenvolvedores de teste desta spec.
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca3-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca3-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca3-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca3-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca3-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca3-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca3-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca3-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca3-' } },
    });

    // Conta GitHub do desenvolvedor (exigida pelo FK de Developer e Repository).
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-exec-ca3-${Date.now()}`,
        githubLogin: 'execghca3',
        accessToken: `ghp_test_${Date.now()}_ca3_token`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor autenticado.
    const developer = await prisma.developer.create({
      data: {
        email: `exec-ca3-dev-${Date.now()}@test.com`,
        name: 'Dev Exec CA3 Teste',
        githubAccountId: githubAccount.id,
      },
    });
    developerId = developer.id;

    // Repositório da conta GitHub.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: `exec-ca3-repo-${Date.now()}`,
        fullName: 'owner/exec-ca3-repo',
        url: 'https://github.com/owner/exec-ca3-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto do desenvolvedor.
    const project = await prisma.project.create({
      data: {
        name: `exec-ca3-projeto-${Date.now()}`,
        developerId,
        repositoryId: repository.id,
      },
    });

    // Demanda pertencente ao desenvolvedor.
    const demand = await prisma.demand.create({
      data: {
        title: `exec-ca3-demanda-${Date.now()}`,
        description: 'Descrição da demanda de execução (CA3).',
        type: 'feature',
        priority: 'high',
        projectId: project.id,
        status: 'PlanApproved',
      },
    });

    // Plano APROVADO com a tarefa (o único impedimento deve ser as dependências).
    const plan = await prisma.taskPlan.create({
      data: {
        demandId: demand.id,
        status: TaskPlanStatus.Approved,
        approvedAt: new Date(),
      },
    });

    // Tarefa principal a ser executada.
    const task = await prisma.task.create({
      data: {
        title: `exec-ca3-tarefa-${Date.now()}`,
        description: 'Tarefa com dependências não atendidas.',
        demandId: demand.id,
        planId: plan.id,
        status: TaskStatus.Eligible,
        order: 1,
      },
    });
    taskId = task.id;

    // Dependência ainda NÃO aprovada (status Pending) → bloqueia o início.
    const dependenciaPendente = await prisma.task.create({
      data: {
        title: `exec-ca3-dependencia-${Date.now()}`,
        description: 'Dependência ainda não atendida.',
        demandId: demand.id,
        planId: plan.id,
        status: TaskStatus.Pending,
        order: 2,
      },
    });

    // Liga a tarefa principal à dependência pendente.
    await prisma.taskDependency.create({
      data: {
        taskId: task.id,
        dependsOnTaskId: dependenciaPendente.id,
      },
    });

    // Saldo suficiente (5 créditos): o único impedimento deve ser as dependências.
    await prisma.creditBalance.create({
      data: { developerId, amount: 5 },
    });

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });
  });

  afterAll(async () => {
    // Limpeza dos recursos criados nesta spec (ordem respeita FKs).
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca3-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca3-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca3-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca3-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca3-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca3-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca3-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca3-' } } });
    await prisma.repository.deleteMany({ where: { name: { contains: 'exec-ca3-repo-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca3-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: 'execghca3' },
    });
    await app.close();
  });

  it('deve impedir a execução (400) quando há dependências não atendidas, informando quais bloqueiam e sem criar ExecutionAttempt (CA3)', async () => {
    const response = await request(app.getHttpServer())
      .post(`/tarefas/${taskId}/executar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);

    expect(response.body.statusCode).toBe(400);
    expect(response.body.message).toContain('dependências não atendidas');
    expect(response.body.message).toContain('exec-ca3-dependencia');

    // Nenhuma ExecutionAttempt foi criada para esta tarefa.
    const attempts = await prisma.executionAttempt.count({
      where: { taskId },
    });
    expect(attempts).toBe(0);
  });
});

/**
 * E2E — US06 / CA4: Saldo insuficiente impede a execução (POST /tarefas/:id/executar).
 *
 * Cenário: Tarefa em Plano de Tarefas aprovado, dependências atendidas, mas o
 * desenvolvedor tem saldo insuficiente (amount: 0) → execução impedida (400)
 * informando o saldo insuficiente, e nenhuma ExecutionAttempt é criada.
 */
describe('Executions (e2e) - POST /tarefas/:id/executar (CA4)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let taskId: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = moduleFixture.get(PrismaService);
    jwtService = moduleFixture.get(JwtService);

    // Estado limpo e idempotente para os desenvolvedores de teste desta spec.
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca4-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca4-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca4-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca4-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca4-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca4-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca4-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca4-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca4-' } },
    });

    // Conta GitHub do desenvolvedor (exigida pelo FK de Developer e Repository).
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-exec-ca4-${Date.now()}`,
        githubLogin: 'execghca4',
        accessToken: `ghp_test_${Date.now()}_ca4_token`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor autenticado.
    const developer = await prisma.developer.create({
      data: {
        email: `exec-ca4-dev-${Date.now()}@test.com`,
        name: 'Dev Exec CA4 Teste',
        githubAccountId: githubAccount.id,
      },
    });
    developerId = developer.id;

    // Repositório da conta GitHub.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: `exec-ca4-repo-${Date.now()}`,
        fullName: 'owner/exec-ca4-repo',
        url: 'https://github.com/owner/exec-ca4-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto do desenvolvedor.
    const project = await prisma.project.create({
      data: {
        name: `exec-ca4-projeto-${Date.now()}`,
        developerId,
        repositoryId: repository.id,
      },
    });

    // Demanda pertencente ao desenvolvedor.
    const demand = await prisma.demand.create({
      data: {
        title: `exec-ca4-demanda-${Date.now()}`,
        description: 'Descrição da demanda de execução (CA4).',
        type: 'feature',
        priority: 'high',
        projectId: project.id,
        status: 'PlanApproved',
      },
    });

    // Plano APROVADO com a tarefa (o único impedimento deve ser o saldo).
    const plan = await prisma.taskPlan.create({
      data: {
        demandId: demand.id,
        status: TaskPlanStatus.Approved,
        approvedAt: new Date(),
      },
    });

    // Tarefa sem dependências (dependências atendidas).
    const task = await prisma.task.create({
      data: {
        title: `exec-ca4-tarefa-${Date.now()}`,
        description: 'Tarefa com saldo insuficiente.',
        demandId: demand.id,
        planId: plan.id,
        status: TaskStatus.Eligible,
        order: 1,
      },
    });
    taskId = task.id;

    // Saldo insuficiente (0 créditos): o único impedimento deve ser o saldo.
    await prisma.creditBalance.create({
      data: { developerId, amount: 0 },
    });

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });
  });

  afterAll(async () => {
    // Limpeza dos recursos criados nesta spec (ordem respeita FKs).
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca4-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca4-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca4-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca4-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca4-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca4-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca4-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca4-' } } });
    await prisma.repository.deleteMany({ where: { name: { contains: 'exec-ca4-repo-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca4-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: 'execghca4' },
    });
    await app.close();
  });

  it('deve impedir a execução (400) quando o saldo é insuficiente, informando o motivo e sem criar ExecutionAttempt (CA4)', async () => {
    const response = await request(app.getHttpServer())
      .post(`/tarefas/${taskId}/executar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);

    expect(response.body.statusCode).toBe(400);
    expect(response.body.message).toMatch(/saldo insuficiente/i);

    // Nenhuma ExecutionAttempt foi criada para esta tarefa.
    const attempts = await prisma.executionAttempt.count({
      where: { taskId },
    });
    expect(attempts).toBe(0);
  });
});

/**
 * E2E — US06 / CA6 (débito e reembolso): Débito de crédito ao iniciar +
 * reembolso se falhar (POST /tarefas/:id/executar e POST /tarefas/:id/finalizar-falha).
 *
 * Cenário: Tarefa em Plano de Tarefas aprovado, dependências atendidas,
 * saldo suficiente (5 créditos).
 *
 * Cenário A (débito ao iniciar): chama POST /tarefas/:id/executar, espera 201,
 * verifica ExecutionAttempt (Executing, creditConsumed=1, creditRefunded=0),
 * verifica saldo debitado em 1 e CreditMovement (type=Debit, source=ExecutionAttempt).
 *
 * Cenário B (reembolso ao falhar): chama POST /tarefas/:id/finalizar-falha
 * com { failureReason }, espera 200; verifica Failed, failureReason registrado,
 * creditRefunded === 1; verifica saldo reembolsado (voltou ao inicial);
 * verifica CreditMovement (type=Credit, source=Refund); verifica nenhum
 * ExecutionResult criado.
 */
describe('Executions (e2e) - POST /tarefas/:id/executar (CA6 débito e reembolso)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let taskId: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = moduleFixture.get(PrismaService);
    jwtService = moduleFixture.get(JwtService);

    // Estado limpo e idempotente para os desenvolvedores de teste desta spec.
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca6-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca6-' } } },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca6-' } } } },
    });
    await prisma.executionResult.deleteMany({
      where: { executionAttempt: { task: { demand: { title: { contains: 'exec-ca6-' } } } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca6-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca6-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca6-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca6-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca6-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca6-' } },
    });

    // Conta GitHub do desenvolvedor (exigida pelo FK de Developer e Repository).
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-exec-ca6-${Date.now()}`,
        githubLogin: 'execghca6',
        accessToken: `ghp_test_${Date.now()}_ca6_token`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor autenticado.
    const developer = await prisma.developer.create({
      data: {
        email: `exec-ca6-dev-${Date.now()}@test.com`,
        name: 'Dev Exec CA6 Teste',
        githubAccountId: githubAccount.id,
      },
    });
    developerId = developer.id;

    // Repositório da conta GitHub.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: `exec-ca6-repo-${Date.now()}`,
        fullName: 'owner/exec-ca6-repo',
        url: 'https://github.com/owner/exec-ca6-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto do desenvolvedor.
    const project = await prisma.project.create({
      data: {
        name: `exec-ca6-projeto-${Date.now()}`,
        developerId,
        repositoryId: repository.id,
      },
    });

    // Demanda pertencente ao desenvolvedor.
    const demand = await prisma.demand.create({
      data: {
        title: `exec-ca6-demanda-${Date.now()}`,
        description: 'Descrição da demanda de execução (CA6).',
        type: 'feature',
        priority: 'high',
        projectId: project.id,
        status: 'PlanApproved',
      },
    });

    // Plano APROVADO com a tarefa.
    const plan = await prisma.taskPlan.create({
      data: {
        demandId: demand.id,
        status: TaskPlanStatus.Approved,
        approvedAt: new Date(),
      },
    });

    // Tarefa sem dependências (dependências atendidas).
    const task = await prisma.task.create({
      data: {
        title: `exec-ca6-tarefa-${Date.now()}`,
        description: 'Tarefa para débito e reembolso.',
        demandId: demand.id,
        planId: plan.id,
        status: TaskStatus.Eligible,
        order: 1,
      },
    });
    taskId = task.id;

    // Saldo suficiente (5 créditos) para o desenvolvedor.
    await prisma.creditBalance.create({
      data: { developerId, amount: 5 },
    });

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });
  });

  afterAll(async () => {
    // Limpeza dos recursos criados nesta spec (ordem respeita FKs).
    await prisma.executionResult.deleteMany({
      where: { executionAttempt: { task: { demand: { title: { contains: 'exec-ca6-' } } } } },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca6-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca6-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca6-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca6-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca6-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca6-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca6-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca6-' } } });
    await prisma.repository.deleteMany({ where: { name: { contains: 'exec-ca6-repo-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca6-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: 'execghca6' },
    });
    await app.close();
  });

  it('deve debitar 1 crédito ao iniciar a execução e reembolsar ao falhar (CA6)', async () => {
    const saldoAntes = await prisma.creditBalance.findUnique({
      where: { developerId },
    });
    expect(saldoAntes!.amount).toBe(5);

    // --- Cenário A: débito ao iniciar ---
    const executarResponse = await request(app.getHttpServer())
      .post(`/tarefas/${taskId}/executar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    const executarBody = executarResponse.body.data as {
      id: string;
      taskId: string;
      status: string;
      creditConsumed: number;
      creditRefunded: number;
      startedAt: string;
    };

    expect(executarBody.id).toBeDefined();
    expect(executarBody.taskId).toBe(taskId);
    expect(executarBody.status).toBe(ExecutionAttemptStatus.Executing);
    expect(executarBody.creditConsumed).toBe(1);
    expect(executarBody.creditRefunded).toBe(0);
    expect(executarBody.startedAt).toBeDefined();

    // ExecutionAttempt persistida no banco.
    const attempt = await prisma.executionAttempt.findUnique({
      where: { id: executarBody.id },
    });
    expect(attempt).not.toBeNull();
    expect(attempt!.status).toBe(ExecutionAttemptStatus.Executing);
    expect(attempt!.creditConsumed).toBe(1);
    expect(attempt!.creditRefunded).toBe(0);
    expect(attempt!.startedAt).toBeDefined();
    expect(attempt!.finishedAt).toBeNull();

    // Saldo debitado em 1 crédito (5 → 4).
    const saldoDepoisExecutar = await prisma.creditBalance.findUnique({
      where: { developerId },
    });
    expect(saldoDepoisExecutar!.amount).toBe(saldoAntes!.amount - 1);

    // Movimentação de débito registrada.
    const movimentoDebito = await prisma.creditMovement.findFirst({
      where: {
        developerId,
        type: MovementType.Debit,
        source: MovementSource.ExecutionAttempt,
        sourceId: executarBody.id,
      },
    });
    expect(movimentoDebito).not.toBeNull();
    expect(movimentoDebito!.amount).toBe(1);

    // --- Cenário B: reembolso ao falhar ---
    const falharResponse = await request(app.getHttpServer())
      .post(`/tarefas/${taskId}/finalizar-falha`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ failureReason: 'motivo da falha' })
      .expect(200);

    const falharBody = falharResponse.body.data as {
      id: string;
      status: string;
    };

    expect(falharBody.id).toBe(executarBody.id);
    expect(falharBody.status).toBe(ExecutionAttemptStatus.Failed);

    // Attempt persistida como Failed com reembolso.
    const attemptDepois = await prisma.executionAttempt.findUnique({
      where: { id: executarBody.id },
    });
    expect(attemptDepois).not.toBeNull();
    expect(attemptDepois!.status).toBe(ExecutionAttemptStatus.Failed);
    expect(attemptDepois!.failureReason).toBe('motivo da falha');
    expect(attemptDepois!.creditRefunded).toBe(1);
    expect(attemptDepois!.finishedAt).not.toBeNull();

    // Saldo reembolsado (voltou ao valor inicial: 5).
    const saldoDepoisReembolso = await prisma.creditBalance.findUnique({
      where: { developerId },
    });
    expect(saldoDepoisReembolso!.amount).toBe(saldoAntes!.amount);

    // Movimentação de estorno registrada (type=Credit, source=Refund).
    const movimentoRefund = await prisma.creditMovement.findFirst({
      where: {
        developerId,
        type: MovementType.Credit,
        source: MovementSource.Refund,
        sourceId: executarBody.id,
      },
    });
    expect(movimentoRefund).not.toBeNull();
    expect(movimentoRefund!.amount).toBe(1);

    // Nenhum ExecutionResult criado para tentativa falhada.
    const resultado = await prisma.executionResult.findFirst({
      where: { executionAttemptId: executarBody.id },
    });
    expect(resultado).toBeNull();
  });
});

/**
 * E2E — US06 / CA5: Tentativa com sucesso → resultado disponível para Revisão
 * (POST /tarefas/:id/finalizar-sucesso).
 *
 * Cenário: Tarefa em Plano de Tarefas aprovado, dependências atendidas,
 * saldo suficiente (5 créditos).
 *
 * Chama POST /tarefas/:id/executar, espera 201 e verifica a Attempt em
 * `Executing`. Chama POST /tarefas/:id/finalizar-sucesso com
 * { diff, filesChanged, summary }, espera 200. Verifica que a Attempt passa
 * para `CompletedWithResult` com `finishedAt` preenchido e que um
 * `ExecutionResult` foi criado e vinculado com os mesmos `diff`,
 * `filesChanged` e `summary` (resultado disponível para Revisão, antes de
 * qualquer Aprovação).
 */
describe('Executions (e2e) - POST /tarefas/:id/finalizar-sucesso (CA5)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let taskId: string;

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
        executionAttempt: { task: { demand: { title: { contains: 'exec-ca7-' } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca7-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca7-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca7-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca7-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca7-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca7-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca7-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca7-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca7-' } },
    });

    // Conta GitHub do desenvolvedor (exigida pelo FK de Developer e Repository).
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-exec-ca7-${Date.now()}`,
        githubLogin: 'execghca7',
        accessToken: `ghp_test_${Date.now()}_ca7_token`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor autenticado.
    const developer = await prisma.developer.create({
      data: {
        email: `exec-ca7-dev-${Date.now()}@test.com`,
        name: 'Dev Exec CA7 Teste',
        githubAccountId: githubAccount.id,
      },
    });
    developerId = developer.id;

    // Repositório da conta GitHub.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: `exec-ca7-repo-${Date.now()}`,
        fullName: 'owner/exec-ca7-repo',
        url: 'https://github.com/owner/exec-ca7-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto do desenvolvedor.
    const project = await prisma.project.create({
      data: {
        name: `exec-ca7-projeto-${Date.now()}`,
        developerId,
        repositoryId: repository.id,
      },
    });

    // Demanda pertencente ao desenvolvedor.
    const demand = await prisma.demand.create({
      data: {
        title: `exec-ca7-demanda-${Date.now()}`,
        description: 'Descrição da demanda de execução (CA5).',
        type: 'feature',
        priority: 'high',
        projectId: project.id,
        status: 'PlanApproved',
      },
    });

    // Plano APROVADO com a tarefa.
    const plan = await prisma.taskPlan.create({
      data: {
        demandId: demand.id,
        status: TaskPlanStatus.Approved,
        approvedAt: new Date(),
      },
    });

    // Tarefa sem dependências (dependências atendidas).
    const task = await prisma.task.create({
      data: {
        title: `exec-ca7-tarefa-${Date.now()}`,
        description: 'Tarefa para finalizar com sucesso.',
        demandId: demand.id,
        planId: plan.id,
        status: TaskStatus.Eligible,
        order: 1,
      },
    });
    taskId = task.id;

    // Saldo suficiente (5 créditos) para o desenvolvedor.
    await prisma.creditBalance.create({
      data: { developerId, amount: 5 },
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
        executionAttempt: { task: { demand: { title: { contains: 'exec-ca7-' } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca7-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca7-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca7-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca7-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca7-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca7-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca7-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca7-' } } });
    await prisma.repository.deleteMany({
      where: { name: { contains: 'exec-ca7-repo-' } },
    });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca7-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: 'execghca7' },
    });
    await app.close();
  });

  it('deve finalizar a tentativa com sucesso, criar ExecutionResult e deixar o resultado disponível para Revisão (CA5)', async () => {
    const saldoAntes = await prisma.creditBalance.findUnique({
      where: { developerId },
    });
    expect(saldoAntes!.amount).toBe(5);

    // --- Inicia a execução (Attempt em Executing) ---
    const executarResponse = await request(app.getHttpServer())
      .post(`/tarefas/${taskId}/executar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    const executarBody = executarResponse.body.data as {
      id: string;
      taskId: string;
      status: string;
    };

    expect(executarBody.id).toBeDefined();
    expect(executarBody.taskId).toBe(taskId);
    expect(executarBody.status).toBe(ExecutionAttemptStatus.Executing);

    const attemptId = executarBody.id;

    // --- Finaliza com sucesso (anexa o Resultado de execução) ---
    const diffCa7 = JSON.stringify({
      arquivos: [{ path: 'src/a.ts', adicionado: 10, removido: 2 }],
    });
    const filesChangedCa7 = 1;
    const summaryCa7 = 'Resultado da execução da tarefa CA5.';

    const finalizarResponse = await request(app.getHttpServer())
      .post(`/tarefas/${taskId}/finalizar-sucesso`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ diff: diffCa7, filesChanged: filesChangedCa7, summary: summaryCa7 })
      .expect(200);

    const finalizarBody = finalizarResponse.body.data as {
      id: string;
      status: string;
      finishedAt: string | null;
    };

    expect(finalizarBody.id).toBe(attemptId);
    expect(finalizarBody.status).toBe(ExecutionAttemptStatus.CompletedWithResult);
    expect(finalizarBody.finishedAt).not.toBeNull();

    // Attempt persistida como CompletedWithResult com finishedAt preenchido.
    const attemptDepois = await prisma.executionAttempt.findUnique({
      where: { id: attemptId },
    });
    expect(attemptDepois).not.toBeNull();
    expect(attemptDepois!.status).toBe(ExecutionAttemptStatus.CompletedWithResult);
    expect(attemptDepois!.finishedAt).not.toBeNull();

    // ExecutionResult criado e vinculado à Attempt com os mesmos diff, filesChanged e summary.
    const resultado = await prisma.executionResult.findFirst({
      where: { executionAttemptId: attemptId },
    });
    expect(resultado).not.toBeNull();
    expect(resultado!.executionAttemptId).toBe(attemptId);
    expect(resultado!.diff).toBe(diffCa7);
    expect(resultado!.filesChanged).toBe(filesChangedCa7);
    expect(resultado!.summary).toBe(summaryCa7);
  });
});

/**
 * E2E — US06 / Isolamento (CA1–CA6): desenvolvedor não executa tarefa de outro desenvolvedor
 * (POST /tarefas/:id/executar).
 *
 * Cenário: Tarefa A pertence ao desenvolvedor A (plano aprovado, dependências
 * atendidas, saldo suficiente). O desenvolvedor B (outro desenvolvedor, não dono
 * da tarefa) chama POST /tarefas/:id/executar com o TOKEN dele, passando o id da
 * tarefa do desenvolvedor A → execução impedida (403) e nenhuma ExecutionAttempt
 * é criada para aquela tarefa.
 */
describe('Executions (e2e) - POST /tarefas/:id/executar (Isolamento / CA1-CA6)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;

  // Desenvolvedor A (dono da tarefa alvo).
  let accessTokenA: string;
  let developerIdA: string;
  let taskIdA: string;

  // Desenvolvedor B (outro desenvolvedor, não dono da tarefa A).
  let accessTokenB: string;
  let developerIdB: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = moduleFixture.get(PrismaService);
    jwtService = moduleFixture.get(JwtService);

    // Estado limpo e idempotente para os desenvolvedores de teste desta spec.
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca9-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca9-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca9-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'execghca9' } },
    });

    // --- Desenvolvedor A (dono da tarefa) ---
    const githubAccountA = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-exec-ca9-a-${Date.now()}`,
        githubLogin: `execghca9a-${Date.now()}`,
        accessToken: `ghp_test_${Date.now()}_ca9_a_token`,
        scopes: 'repo user:email',
      },
    });

    const developerA = await prisma.developer.create({
      data: {
        email: `exec-ca9-dev-a-${Date.now()}@test.com`,
        name: 'Dev Exec CA9 A Teste',
        githubAccountId: githubAccountA.id,
      },
    });
    developerIdA = developerA.id;

    const repositoryA = await prisma.repository.create({
      data: {
        githubAccountId: githubAccountA.id,
        name: `exec-ca9-repo-a-${Date.now()}`,
        fullName: 'owner/exec-ca9-repo-a',
        url: 'https://github.com/owner/exec-ca9-repo-a',
        owner: 'owner',
        private: false,
      },
    });

    const projectA = await prisma.project.create({
      data: {
        name: `exec-ca9-projeto-a-${Date.now()}`,
        developerId: developerIdA,
        repositoryId: repositoryA.id,
      },
    });

    const demandA = await prisma.demand.create({
      data: {
        title: `exec-ca9-demanda-a-${Date.now()}`,
        description: 'Descrição da demanda de execução (CA9 - desenvolvedor A).',
        type: 'feature',
        priority: 'high',
        projectId: projectA.id,
        status: 'PlanApproved',
      },
    });

    // Plano APROVADO com a tarefa (o único "impedimento" seria o isolamento).
    const planA = await prisma.taskPlan.create({
      data: {
        demandId: demandA.id,
        status: TaskPlanStatus.Approved,
        approvedAt: new Date(),
      },
    });

    // Tarefa sem dependências (dependências atendidas).
    const taskA = await prisma.task.create({
      data: {
        title: `exec-ca9-tarefa-a-${Date.now()}`,
        description: 'Tarefa do desenvolvedor A.',
        demandId: demandA.id,
        planId: planA.id,
        status: TaskStatus.Eligible,
        order: 1,
      },
    });
    taskIdA = taskA.id;

    // Saldo suficiente (5 créditos) para o desenvolvedor A.
    await prisma.creditBalance.create({
      data: { developerId: developerIdA, amount: 5 },
    });

    accessTokenA = await jwtService.signAsync({
      userId: developerIdA,
      email: developerA.email,
    });

    // --- Desenvolvedor B (outro desenvolvedor, não dono da tarefa A) ---
    const githubAccountB = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-exec-ca9-b-${Date.now()}`,
        githubLogin: `execghca9b-${Date.now()}`,
        accessToken: `ghp_test_${Date.now()}_ca9_b_token`,
        scopes: 'repo user:email',
      },
    });

    const developerB = await prisma.developer.create({
      data: {
        email: `exec-ca9-dev-b-${Date.now()}@test.com`,
        name: 'Dev Exec CA9 B Teste',
        githubAccountId: githubAccountB.id,
      },
    });
    developerIdB = developerB.id;

    // Projeto próprio do desenvolvedor B (diferente do de A).
    const repositoryB = await prisma.repository.create({
      data: {
        githubAccountId: githubAccountB.id,
        name: `exec-ca9-repo-b-${Date.now()}`,
        fullName: 'owner/exec-ca9-repo-b',
        url: 'https://github.com/owner/exec-ca9-repo-b',
        owner: 'owner',
        private: false,
      },
    });

    const projectB = await prisma.project.create({
      data: {
        name: `exec-ca9-projeto-b-${Date.now()}`,
        developerId: developerIdB,
        repositoryId: repositoryB.id,
      },
    });

    const demandB = await prisma.demand.create({
      data: {
        title: `exec-ca9-demanda-b-${Date.now()}`,
        description: 'Descrição da demanda de execução (CA9 - desenvolvedor B).',
        type: 'feature',
        priority: 'high',
        projectId: projectB.id,
        status: 'PlanApproved',
      },
    });

    const planB = await prisma.taskPlan.create({
      data: {
        demandId: demandB.id,
        status: TaskPlanStatus.Approved,
        approvedAt: new Date(),
      },
    });

    await prisma.task.create({
      data: {
        title: `exec-ca9-tarefa-b-${Date.now()}`,
        description: 'Tarefa do desenvolvedor B.',
        demandId: demandB.id,
        planId: planB.id,
        status: TaskStatus.Eligible,
        order: 1,
      },
    });

    // Saldo suficiente (5 créditos) para o desenvolvedor B.
    await prisma.creditBalance.create({
      data: { developerId: developerIdB, amount: 5 },
    });

    accessTokenB = await jwtService.signAsync({
      userId: developerIdB,
      email: developerB.email,
    });
  });

  afterAll(async () => {
    // Limpeza dos recursos criados nesta spec (ordem respeita FKs).
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca9-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca9-' } } });
    await prisma.repository.deleteMany({ where: { name: { contains: 'exec-ca9-repo-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca9-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'execghca9' } },
    });
    await app.close();
  });

  it('deve impedir a execução (403) quando o desenvolvedor não é dono da tarefa e não cria ExecutionAttempt (Isolamento / CA1-CA6)', async () => {
    const response = await request(app.getHttpServer())
      .post(`/tarefas/${taskIdA}/executar`)
      .set('Authorization', `Bearer ${accessTokenB}`)
      .expect(403);

    expect(response.body.statusCode).toBe(403);

    // Nenhuma ExecutionAttempt foi criada para a tarefa do desenvolvedor A.
    const attempts = await prisma.executionAttempt.count({
      where: { taskId: taskIdA },
    });
    expect(attempts).toBe(0);
  });
});

/**
 * E2E — US09 / CA1: Regeneração de Tarefa após rejeição (POST /tarefas/:id/regenerar).
 *
 * Cenário: Tarefa em Plano de Tarefas aprovado, dependências atendidas,
 * saldo suficiente (5 créditos), com uma tentativa anterior finalizada como
 * falha (Resultado de execução rejeitado).
 *
 * Chama POST /tarefas/:id/regenerar, espera 201, verifica que uma nova
 * ExecutionAttempt foi criada (status Executing, creditConsumed=1, creditRefunded=0),
 * verifica que o saldo foi debitado em 1 crédito e que um CreditMovement de débito
 * foi registrado.
 */
describe('Executions (e2e) - POST /tarefas/:id/regenerar (CA1 regeneração)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let taskId: string;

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
      where: { executionAttempt: { task: { demand: { title: { contains: 'exec-ca9-' } } } } },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca9-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca9-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca9-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'execghca9' } },
    });

    // Conta GitHub do desenvolvedor (exigida pelo FK de Developer e Repository).
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-exec-ca9-regen-${Date.now()}`,
        githubLogin: `execghca9regen-${Date.now()}`,
        accessToken: `ghp_test_${Date.now()}_ca9_regen_token`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor autenticado (dono da tarefa).
    const developer = await prisma.developer.create({
      data: {
        email: `exec-ca9-regen-dev-${Date.now()}@test.com`,
        name: 'Dev Exec CA9 Regeneracao Teste',
        githubAccountId: githubAccount.id,
      },
    });
    developerId = developer.id;

    // Repositório da conta GitHub.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: `exec-ca9-regen-repo-${Date.now()}`,
        fullName: 'owner/exec-ca9-regen-repo',
        url: 'https://github.com/owner/exec-ca9-regen-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto do desenvolvedor.
    const project = await prisma.project.create({
      data: {
        name: `exec-ca9-regen-projeto-${Date.now()}`,
        developerId,
        repositoryId: repository.id,
      },
    });

    // Demanda pertencente ao desenvolvedor.
    const demand = await prisma.demand.create({
      data: {
        title: `exec-ca9-regen-demanda-${Date.now()}`,
        description: 'Descrição da demanda de execução (CA9 regeneração).',
        type: 'feature',
        priority: 'high',
        projectId: project.id,
        status: 'PlanApproved',
      },
    });

    // Plano APROVADO com a tarefa.
    const plan = await prisma.taskPlan.create({
      data: {
        demandId: demand.id,
        status: TaskPlanStatus.Approved,
        approvedAt: new Date(),
      },
    });

    // Tarefa sem dependências (dependências atendidas).
    const task = await prisma.task.create({
      data: {
        title: `exec-ca9-regen-tarefa-${Date.now()}`,
        description: 'Tarefa com resultado rejeitado para regeneração.',
        demandId: demand.id,
        planId: plan.id,
        status: TaskStatus.Eligible,
        order: 1,
      },
    });
    taskId = task.id;

    // Saldo suficiente (5 créditos) para o desenvolvedor.
    await prisma.creditBalance.create({
      data: { developerId, amount: 5 },
    });

    // Token JWT do desenvolvedor A.
    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });

    // --- Cria uma tentativa e a finaliza como falha (resultado rejeitado) ---
    // Inicia a execução (Attempt em Executing, crédito debitado).
    await request(app.getHttpServer())
      .post(`/tarefas/${taskId}/executar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    // Finaliza como falha (Attempt em Failed, crédito reembolsado, saldo volta a 5).
    await request(app.getHttpServer())
      .post(`/tarefas/${taskId}/finalizar-falha`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ failureReason: 'resultado rejeitado na execução anterior' })
      .expect(200);

    // Cria um ExecutionResult rejeitado vinculado à tentativa (necessário para CA1).
    const attemptCa1 = await prisma.executionAttempt.findFirst({
      where: { taskId },
    });
    await prisma.executionResult.create({
      data: {
        executionAttemptId: attemptCa1!.id,
        diff: JSON.stringify({ arquivos: [] }),
        filesChanged: 0,
        summary: 'resultado rejeitado na execução anterior',
        decision: 'Rejected',
        decisionReason: 'resultado rejeitado na execução anterior',
        decidedAt: new Date(),
      },
    });
  });

  afterAll(async () => {
    // Limpeza dos recursos criados nesta spec (ordem respeita FKs).
    await prisma.executionResult.deleteMany({
      where: { executionAttempt: { task: { demand: { title: { contains: 'exec-ca9-' } } } } },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca9-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca9-' } } });
    await prisma.repository.deleteMany({ where: { name: { contains: 'exec-ca9-regen-repo-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca9-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'execghca9' } },
    });
    await app.close();
  });

  it('deve iniciar uma nova tentativa de execução (201) ao regenerar uma tarefa com resultado rejeitado e saldo suficiente (CA1 regeneração)', async () => {
    const saldoAntes = await prisma.creditBalance.findUnique({
      where: { developerId },
    });
    expect(saldoAntes!.amount).toBe(5);

    const response = await request(app.getHttpServer())
      .post(`/tarefas/${taskId}/regenerar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    const body = response.body.data as {
      id: string;
      taskId: string;
      status: string;
      creditConsumed: number;
      creditRefunded: number;
      startedAt: string;
    };

    expect(body).toBeDefined();
    expect(body.id).toBeDefined();
    expect(body.taskId).toBe(taskId);
    expect(body.status).toBe(ExecutionAttemptStatus.Executing);
    expect(body.creditConsumed).toBe(1);
    expect(body.creditRefunded).toBe(0);
    expect(body.startedAt).toBeDefined();

    // ExecutionAttempt persistida no banco.
    const attempt = await prisma.executionAttempt.findUnique({
      where: { id: body.id },
    });
    expect(attempt).not.toBeNull();
    expect(attempt!.status).toBe(ExecutionAttemptStatus.Executing);
    expect(attempt!.creditConsumed).toBe(1);
    expect(attempt!.creditRefunded).toBe(0);
    expect(attempt!.startedAt).toBeDefined();
    expect(attempt!.finishedAt).toBeNull();

    // Saldo debitado em 1 crédito (5 → 4).
    const saldoDepois = await prisma.creditBalance.findUnique({
      where: { developerId },
    });
    expect(saldoDepois!.amount).toBe(saldoAntes!.amount - 1);

    // Movimentação de débito registrada.
    const movimento = await prisma.creditMovement.findFirst({
      where: {
        developerId,
        type: MovementType.Debit,
        source: MovementSource.ExecutionAttempt,
        sourceId: body.id,
      },
    });
    expect(movimento).not.toBeNull();
    expect(movimento!.amount).toBe(1);
  });
});

/**
 * E2E — US09 / CA3: Tarefa sem resultado rejeitado impede a regeneração
 * (POST /tarefas/:id/regenerar).
 *
 * Cenário: Tarefa em Plano de Tarefas aprovado, dependências atendidas,
 * saldo suficiente (5 créditos), mas com uma tentativa anterior finalizada
 * como sucesso (Resultado de execução vinculado, decisão diferente de rejeitada).
 *
 * Chama POST /tarefas/:id/executar, depois POST /tarefas/:id/finalizar-sucesso
 * (criando um ExecutionResult vinculado). Chama POST /tarefas/:id/regenerar,
 * espera 400 com motivo de impedimento, e verifica que nenhuma nova
 * ExecutionAttempt foi criada para esta tarefa.
 */
/**
 * E2E — US09 / CA3: Tarefa sem resultado rejeitado impede a regeneração
 * (POST /tarefas/:id/regenerar).
 *
 * Cenários:
 *  - RED (falha): tarefa SEM resultado rejeitado (sem nenhum resultado,
 *    ou com resultado aprovado) → 400 com motivo de impedimento, nenhuma
 *    nova Attempt criada.
 *  - GREEN (sucesso): tarefa com resultado rejeitado (decision = Rejected)
 *    → 201, nova Attempt criada com status Executing.
 */
describe('Executions (e2e) - POST /tarefas/:id/regenerar (CA3 validação)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let taskSemResultadoId: string;
  let taskResultadoAprovadoId: string;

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
      where: { executionAttempt: { task: { demand: { title: { contains: 'exec-ca9-' } } } } },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca9-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca9-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca9-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'execghca9' } },
    });

    // Conta GitHub do desenvolvedor (exigida pelo FK de Developer e Repository).
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-exec-ca9-ca3-${Date.now()}`,
        githubLogin: `execghca9ca3-${Date.now()}`,
        accessToken: `ghp_test_${Date.now()}_ca9_ca3_token`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor autenticado.
    const developer = await prisma.developer.create({
      data: {
        email: `exec-ca9-ca3-dev-${Date.now()}@test.com`,
        name: 'Dev Exec CA9 CA3 Teste',
        githubAccountId: githubAccount.id,
      },
    });
    developerId = developer.id;

    // Repositório da conta GitHub.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: `exec-ca9-ca3-repo-${Date.now()}`,
        fullName: 'owner/exec-ca9-ca3-repo',
        url: 'https://github.com/owner/exec-ca9-ca3-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto do desenvolvedor.
    const project = await prisma.project.create({
      data: {
        name: `exec-ca9-ca3-projeto-${Date.now()}`,
        developerId,
        repositoryId: repository.id,
      },
    });

    // Demanda pertencente ao desenvolvedor.
    const demand = await prisma.demand.create({
      data: {
        title: `exec-ca9-ca3-demanda-${Date.now()}`,
        description: 'Descrição da demanda de execução (CA9 CA3).',
        type: 'feature',
        priority: 'high',
        projectId: project.id,
        status: 'PlanApproved',
      },
    });

    // Plano APROVADO.
    const plan = await prisma.taskPlan.create({
      data: {
        demandId: demand.id,
        status: TaskPlanStatus.Approved,
        approvedAt: new Date(),
      },
    });

    // Saldo suficiente (5 créditos) para o desenvolvedor.
    await prisma.creditBalance.create({
      data: { developerId, amount: 5 },
    });

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });

    // --- Tarefa SEM nenhum resultado de execução (RED - sem resultado) ---
    const taskSemResultado = await prisma.task.create({
      data: {
        title: `exec-ca9-ca3-tarefa-sem-resultado-${Date.now()}`,
        description: 'Tarefa sem nenhum resultado de execução (CA3 RED).',
        demandId: demand.id,
        planId: plan.id,
        status: TaskStatus.Eligible,
        order: 1,
      },
    });
    taskSemResultadoId = taskSemResultado.id;

    // --- Tarefa com resultado APROVADO (RED - resultado não rejeitado) ---
    const taskAprovado = await prisma.task.create({
      data: {
        title: `exec-ca9-ca3-tarefa-aprovado-${Date.now()}`,
        description: 'Tarefa com resultado aprovado (CA3 RED).',
        demandId: demand.id,
        planId: plan.id,
        status: TaskStatus.Eligible,
        order: 2,
      },
    });

    // Inicia execução e finaliza como sucesso (resultado aprovado).
    await request(app.getHttpServer())
      .post(`/tarefas/${taskAprovado.id}/executar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    const diffAprovado = JSON.stringify({ arquivos: [{ path: 'src/a.ts', adicionado: 5 }] });
    await request(app.getHttpServer())
      .post(`/tarefas/${taskAprovado.id}/finalizar-sucesso`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ diff: diffAprovado, filesChanged: 1, summary: 'Resultado aprovado.' })
      .expect(200);

    taskResultadoAprovadoId = taskAprovado.id;
  });

  afterAll(async () => {
    // Limpeza dos recursos criados nesta spec (ordem respeita FKs).
    await prisma.executionResult.deleteMany({
      where: { executionAttempt: { task: { demand: { title: { contains: 'exec-ca9-' } } } } },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca9-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca9-' } } });
    await prisma.repository.deleteMany({ where: { name: { contains: 'exec-ca9-ca3-repo-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca9-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'execghca9' } },
    });
    await app.close();
  });

  it('deve impedir a regeneração (400) quando a tarefa não possui nenhum resultado de execução (CA3 RED)', async () => {
    const attemptsAntes = await prisma.executionAttempt.count({
      where: { taskId: taskSemResultadoId },
    });

    const response = await request(app.getHttpServer())
      .post(`/tarefas/${taskSemResultadoId}/regenerar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);

    expect(response.body.statusCode).toBe(400);
    expect(response.body.message).toContain('resultado rejeitado');

    // Nenhuma nova ExecutionAttempt foi criada para esta tarefa.
    const attemptsDepois = await prisma.executionAttempt.count({
      where: { taskId: taskSemResultadoId },
    });
    expect(attemptsDepois).toBe(attemptsAntes);
  });

  it('deve impedir a regeneração (400) quando o resultado da execução é aprovado (não rejeitado) (CA3 RED)', async () => {
    const attemptsAntes = await prisma.executionAttempt.count({
      where: { taskId: taskResultadoAprovadoId },
    });

    const response = await request(app.getHttpServer())
      .post(`/tarefas/${taskResultadoAprovadoId}/regenerar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);

    expect(response.body.statusCode).toBe(400);
    expect(response.body.message).toContain('resultado rejeitado');

    // Nenhuma nova ExecutionAttempt foi criada para esta tarefa.
    const attemptsDepois = await prisma.executionAttempt.count({
      where: { taskId: taskResultadoAprovadoId },
    });
    expect(attemptsDepois).toBe(attemptsAntes);
  });

  it('deve iniciar uma nova tentativa (201) quando a tarefa possui resultado rejeitado (CA3 GREEN)', async () => {
    // Busca a demanda e plano já criados no beforeAll.
    const demandCa3 = await prisma.demand.findFirst({
      where: { title: { contains: 'exec-ca9-ca3-demanda-' } },
    });
    const planCa3 = await prisma.taskPlan.findFirst({
      where: { demand: { title: { contains: 'exec-ca9-ca3-demanda-' } } },
    });

    // Cria uma tarefa com resultado rejeitado para o cenário GREEN.
    const taskRejeitado = await prisma.task.create({
      data: {
        title: `exec-ca9-ca3-tarefa-rejeitado-${Date.now()}`,
        description: 'Tarefa com resultado rejeitado (CA3 GREEN).',
        demandId: demandCa3!.id,
        planId: planCa3!.id,
        status: TaskStatus.Eligible,
        order: 3,
      },
    });

    // Inicia execução.
    await request(app.getHttpServer())
      .post(`/tarefas/${taskRejeitado.id}/executar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    // Finaliza como sucesso e depois marca o resultado como rejeitado.
    const diffRejeitado = JSON.stringify({ arquivos: [{ path: 'src/b.ts', adicionado: 3 }] });
    await request(app.getHttpServer())
      .post(`/tarefas/${taskRejeitado.id}/finalizar-sucesso`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ diff: diffRejeitado, filesChanged: 1, summary: 'Resultado rejeitado.' })
      .expect(200);

    // Marca o resultado como rejeitado.
    const attemptRejeitado = await prisma.executionAttempt.findFirst({
      where: { taskId: taskRejeitado.id },
    });
    await prisma.executionResult.update({
      where: { executionAttemptId: attemptRejeitado!.id },
      data: {
        decision: 'Rejected',
        decisionReason: 'resultado rejeitado pelo desenvolvedor',
        decidedAt: new Date(),
      },
    });

    const attemptsAntes = await prisma.executionAttempt.count({
      where: { taskId: taskRejeitado.id },
    });

    const response = await request(app.getHttpServer())
      .post(`/tarefas/${taskRejeitado.id}/regenerar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    const body = response.body.data as {
      id: string;
      taskId: string;
      status: string;
      creditConsumed: number;
      creditRefunded: number;
    };

    expect(body.id).toBeDefined();
    expect(body.taskId).toBe(taskRejeitado.id);
    expect(body.status).toBe(ExecutionAttemptStatus.Executing);
    expect(body.creditConsumed).toBe(1);
    expect(body.creditRefunded).toBe(0);

    // Nova ExecutionAttempt foi criada.
    const attemptsDepois = await prisma.executionAttempt.count({
      where: { taskId: taskRejeitado.id },
    });
    expect(attemptsDepois).toBe(attemptsAntes + 1);
  });
});

/**
 * E2E — US09 / CA4: Saldo insuficiente impede a regeneração (POST /tarefas/:id/regenerar).
 *
 * Cenário: Tarefa em Plano de Tarefas aprovado, dependências atendidas, com uma
 * tentativa anterior finalizada como sucesso e o Resultado de execução rejeitado
 * (decision = 'Rejected'), mas o desenvolvedor tem saldo insuficiente (amount: 0).
 *
 * Como o saldo é 0, a Attempt e o ExecutionResult rejeitado são criados diretamente
 * via Prisma (chamar /executar no setup também falharia por saldo insuficiente).
 *
 * Chama POST /tarefas/:id/regenerar, espera 400 com mensagem de saldo insuficiente,
 * e verifica que nenhuma nova ExecutionAttempt foi criada.
 */
describe('Executions (e2e) - POST /tarefas/:id/regenerar (CA4 saldo insuficiente)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let taskId: string;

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
      where: { executionAttempt: { task: { demand: { title: { contains: 'exec-ca9-ca4-' } } } } },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-ca4-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-ca4-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-ca4-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-ca4-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-ca4-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-ca4-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca9-ca4-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca9-ca4-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca9-ca4-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'execghca9ca4' } },
    });

    // Conta GitHub do desenvolvedor (exigida pelo FK de Developer e Repository).
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-exec-ca9-ca4-${Date.now()}`,
        githubLogin: `execghca9ca4-${Date.now()}`,
        accessToken: `ghp_test_${Date.now()}_ca9_ca4_token`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor autenticado.
    const developer = await prisma.developer.create({
      data: {
        email: `exec-ca9-ca4-dev-${Date.now()}@test.com`,
        name: 'Dev Exec CA9 CA4 Teste',
        githubAccountId: githubAccount.id,
      },
    });
    developerId = developer.id;

    // Repositório da conta GitHub.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: `exec-ca9-ca4-repo-${Date.now()}`,
        fullName: 'owner/exec-ca9-ca4-repo',
        url: 'https://github.com/owner/exec-ca9-ca4-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto do desenvolvedor.
    const project = await prisma.project.create({
      data: {
        name: `exec-ca9-ca4-projeto-${Date.now()}`,
        developerId,
        repositoryId: repository.id,
      },
    });

    // Demanda pertencente ao desenvolvedor.
    const demand = await prisma.demand.create({
      data: {
        title: `exec-ca9-ca4-demanda-${Date.now()}`,
        description: 'Descrição da demanda de execução (CA9 CA4).',
        type: 'feature',
        priority: 'high',
        projectId: project.id,
        status: 'PlanApproved',
      },
    });

    // Plano APROVADO com a tarefa.
    const plan = await prisma.taskPlan.create({
      data: {
        demandId: demand.id,
        status: TaskPlanStatus.Approved,
        approvedAt: new Date(),
      },
    });

    // Tarefa sem dependências (dependências atendidas).
    const task = await prisma.task.create({
      data: {
        title: `exec-ca9-ca4-tarefa-${Date.now()}`,
        description: 'Tarefa com resultado rejeitado e saldo insuficiente (CA4).',
        demandId: demand.id,
        planId: plan.id,
        status: TaskStatus.Eligible,
        order: 1,
      },
    });
    taskId = task.id;

    // Saldo insuficiente (0 créditos): o único impedimento deve ser o saldo.
    await prisma.creditBalance.create({
      data: { developerId, amount: 0 },
    });

    // Token JWT do desenvolvedor.
    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });

    // --- Cria uma tentativa finalizada como sucesso e rejeita o resultado ---
    // (feito diretamente via Prisma para não passar pela validação de saldo de /executar).
    const now = new Date();
    const attempt = await prisma.executionAttempt.create({
      data: {
        taskId,
        status: ExecutionAttemptStatus.CompletedWithResult,
        startedAt: now,
        finishedAt: now,
        creditConsumed: 1,
        creditRefunded: 0,
      },
    });

    // Resultado de execução rejeitado (satisfaz a CA3, para que o CA4 seja o
    // impedimento que se manifesta).
    await prisma.executionResult.create({
      data: {
        executionAttemptId: attempt.id,
        diff: JSON.stringify({ arquivos: [] }),
        filesChanged: 0,
        summary: 'resultado rejeitado na execução anterior',
        decision: 'Rejected',
        decisionReason: 'resultado rejeitado pelo desenvolvedor',
        decidedAt: now,
      },
    });
  });

  afterAll(async () => {
    // Limpeza dos recursos criados nesta spec (ordem respeita FKs).
    await prisma.executionResult.deleteMany({
      where: { executionAttempt: { task: { demand: { title: { contains: 'exec-ca9-ca4-' } } } } },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-ca4-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-ca4-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-ca4-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-ca4-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-ca4-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-ca4-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca9-ca4-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca9-ca4-' } } });
    await prisma.repository.deleteMany({ where: { name: { contains: 'exec-ca9-ca4-repo-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca9-ca4-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'execghca9ca4' } },
    });
    await app.close();
  });

  it('deve impedir a regeneração (400) quando o saldo é insuficiente, informando o motivo e sem criar nova ExecutionAttempt (CA4)', async () => {
    const attemptsAntes = await prisma.executionAttempt.count({
      where: { taskId },
    });

    const response = await request(app.getHttpServer())
      .post(`/tarefas/${taskId}/regenerar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);

    expect(response.body.statusCode).toBe(400);
    expect(response.body.message).toMatch(/saldo insuficiente/i);

    // Nenhuma nova ExecutionAttempt foi criada para esta tarefa.
    const attemptsDepois = await prisma.executionAttempt.count({
      where: { taskId },
    });
    expect(attemptsDepois).toBe(attemptsAntes);
  });
});

/**
 * E2E — US09 / CA5: Desenvolvedor não regenera tarefa de outro desenvolvedor
 * (POST /tarefas/:id/regenerar).
 *
 * Cenário: Tarefa A pertence ao desenvolvedor A (plano aprovado, resultado
 * rejeitado). O desenvolvedor B (outro desenvolvedor, não dono da tarefa)
 * chama POST /tarefas/:id/regenerar com o TOKEN dele, passando o id da tarefa
 * do desenvolvedor A → regeneração impedida (403) e nenhuma nova
 * ExecutionAttempt é criada para aquela tarefa.
 */
describe('Executions (e2e) - POST /tarefas/:id/regenerar (CA5 isolamento)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;

  // Desenvolvedor A (dono da tarefa alvo).
  let accessTokenA: string;
  let developerIdA: string;
  let taskIdA: string;

  // Desenvolvedor B (outro desenvolvedor, não dono da tarefa A).
  let accessTokenB: string;
  let developerIdB: string;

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
        executionAttempt: { task: { demand: { title: { contains: 'exec-ca9-ca5-' } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-ca5-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-ca5-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-ca5-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-ca5-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-ca5-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-ca5-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca9-ca5-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca9-ca5-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca9-ca5-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'execghca9ca5' } },
    });

    // --- Desenvolvedor A (dono da tarefa) ---
    const githubAccountA = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-exec-ca9-ca5-a-${Date.now()}`,
        githubLogin: `execghca9ca5a-${Date.now()}`,
        accessToken: `ghp_test_${Date.now()}_ca9_ca5_a_token`,
        scopes: 'repo user:email',
      },
    });

    const developerA = await prisma.developer.create({
      data: {
        email: `exec-ca9-ca5-dev-a-${Date.now()}@test.com`,
        name: 'Dev Exec CA9 CA5 A Teste',
        githubAccountId: githubAccountA.id,
      },
    });
    developerIdA = developerA.id;

    const repositoryA = await prisma.repository.create({
      data: {
        githubAccountId: githubAccountA.id,
        name: `exec-ca9-ca5-repo-a-${Date.now()}`,
        fullName: 'owner/exec-ca9-ca5-repo-a',
        url: 'https://github.com/owner/exec-ca9-ca5-repo-a',
        owner: 'owner',
        private: false,
      },
    });

    const projectA = await prisma.project.create({
      data: {
        name: `exec-ca9-ca5-projeto-a-${Date.now()}`,
        developerId: developerIdA,
        repositoryId: repositoryA.id,
      },
    });

    const demandA = await prisma.demand.create({
      data: {
        title: `exec-ca9-ca5-demanda-a-${Date.now()}`,
        description: 'Descrição da demanda de execução (CA9 CA5 - desenvolvedor A).',
        type: 'feature',
        priority: 'high',
        projectId: projectA.id,
        status: 'PlanApproved',
      },
    });

    // Plano APROVADO com a tarefa.
    const planA = await prisma.taskPlan.create({
      data: {
        demandId: demandA.id,
        status: TaskPlanStatus.Approved,
        approvedAt: new Date(),
      },
    });

    // Tarefa sem dependências (dependências atendidas).
    const taskA = await prisma.task.create({
      data: {
        title: `exec-ca9-ca5-tarefa-a-${Date.now()}`,
        description: 'Tarefa do desenvolvedor A com resultado rejeitado.',
        demandId: demandA.id,
        planId: planA.id,
        status: TaskStatus.Eligible,
        order: 1,
      },
    });
    taskIdA = taskA.id;

    // Cria ExecutionAttempt e ExecutionResult rejeitado diretamente via Prisma
    // (para que a CA3 esteja satisfeita e o CA5 seja o impedimento que se manifesta).
    const now = new Date();
    const attemptA = await prisma.executionAttempt.create({
      data: {
        taskId: taskA.id,
        status: ExecutionAttemptStatus.CompletedWithResult,
        startedAt: now,
        finishedAt: now,
        creditConsumed: 1,
        creditRefunded: 0,
      },
    });

    await prisma.executionResult.create({
      data: {
        executionAttemptId: attemptA.id,
        diff: JSON.stringify({ arquivos: [] }),
        filesChanged: 0,
        summary: 'resultado rejeitado na execução anterior',
        decision: 'Rejected',
        decisionReason: 'resultado rejeitado pelo desenvolvedor',
        decidedAt: now,
      },
    });

    // Saldo suficiente (5 créditos) para o desenvolvedor A.
    await prisma.creditBalance.create({
      data: { developerId: developerIdA, amount: 5 },
    });

    accessTokenA = await jwtService.signAsync({
      userId: developerIdA,
      email: developerA.email,
    });

    // --- Desenvolvedor B (outro desenvolvedor, não dono da tarefa A) ---
    const githubAccountB = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-exec-ca9-ca5-b-${Date.now()}`,
        githubLogin: `execghca9ca5b-${Date.now()}`,
        accessToken: `ghp_test_${Date.now()}_ca9_ca5_b_token`,
        scopes: 'repo user:email',
      },
    });

    const developerB = await prisma.developer.create({
      data: {
        email: `exec-ca9-ca5-dev-b-${Date.now()}@test.com`,
        name: 'Dev Exec CA9 CA5 B Teste',
        githubAccountId: githubAccountB.id,
      },
    });
    developerIdB = developerB.id;

    // Projeto próprio do desenvolvedor B (diferente do de A).
    const repositoryB = await prisma.repository.create({
      data: {
        githubAccountId: githubAccountB.id,
        name: `exec-ca9-ca5-repo-b-${Date.now()}`,
        fullName: 'owner/exec-ca9-ca5-repo-b',
        url: 'https://github.com/owner/exec-ca9-ca5-repo-b',
        owner: 'owner',
        private: false,
      },
    });

    const projectB = await prisma.project.create({
      data: {
        name: `exec-ca9-ca5-projeto-b-${Date.now()}`,
        developerId: developerIdB,
        repositoryId: repositoryB.id,
      },
    });

    const demandB = await prisma.demand.create({
      data: {
        title: `exec-ca9-ca5-demanda-b-${Date.now()}`,
        description: 'Descrição da demanda de execução (CA9 CA5 - desenvolvedor B).',
        type: 'feature',
        priority: 'high',
        projectId: projectB.id,
        status: 'PlanApproved',
      },
    });

    const planB = await prisma.taskPlan.create({
      data: {
        demandId: demandB.id,
        status: TaskPlanStatus.Approved,
        approvedAt: new Date(),
      },
    });

    await prisma.task.create({
      data: {
        title: `exec-ca9-ca5-tarefa-b-${Date.now()}`,
        description: 'Tarefa do desenvolvedor B.',
        demandId: demandB.id,
        planId: planB.id,
        status: TaskStatus.Eligible,
        order: 1,
      },
    });

    // Saldo suficiente (5 créditos) para o desenvolvedor B.
    await prisma.creditBalance.create({
      data: { developerId: developerIdB, amount: 5 },
    });

    accessTokenB = await jwtService.signAsync({
      userId: developerIdB,
      email: developerB.email,
    });
  });

  afterAll(async () => {
    // Limpeza dos recursos criados nesta spec (ordem respeita FKs).
    await prisma.executionResult.deleteMany({
      where: {
        executionAttempt: { task: { demand: { title: { contains: 'exec-ca9-ca5-' } } } },
      },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-ca5-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-ca5-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca9-ca5-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-ca5-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-ca5-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-ca5-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca9-ca5-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca9-ca5-' } } });
    await prisma.repository.deleteMany({ where: { name: { contains: 'exec-ca9-ca5-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca9-ca5-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'execghca9ca5' } },
    });
    await app.close();
  });

  it('deve impedir a regeneração (403) quando o desenvolvedor não é dono da tarefa e não cria ExecutionAttempt (CA5 isolamento)', async () => {
    const attemptsAntes = await prisma.executionAttempt.count({
      where: { taskId: taskIdA },
    });

    const response = await request(app.getHttpServer())
      .post(`/tarefas/${taskIdA}/regenerar`)
      .set('Authorization', `Bearer ${accessTokenB}`)
      .expect(403);

    expect(response.body.statusCode).toBe(403);
    expect(response.body.message).toContain('não tem permissão');

    // Nenhuma nova ExecutionAttempt foi criada para a tarefa do desenvolvedor A.
    const attemptsDepois = await prisma.executionAttempt.count({
      where: { taskId: taskIdA },
    });
    expect(attemptsDepois).toBe(attemptsAntes);
  });
});

/**
 * E2E — US09 / CA2: Histórico de tentativas mantido na regeneração
 * (POST /tarefas/:id/regenerar).
 *
 * Cenário: Tarefa em Plano de Tarefas aprovado, dependências atendidas,
 * saldo suficiente (5 créditos), com uma tentativa anterior finalizada como
 * falha e um ExecutionResult rejeitado vinculado.
 *
 * Chama POST /tarefas/:id/regenerar, espera 201, e verifica que:
 *  - Uma nova ExecutionAttempt foi criada (contagem aumenta em 1).
 *  - A ExecutionAttempt anterior ainda existe no banco (não foi apagada).
 *  - O ExecutionResult anterior (decisão 'Rejected') permanece vinculado à
 *    attempt anterior e consultável.
 *  - A decisão (decision, decisionReason, decidedAt) permanece intacta.
 */
describe('Executions (e2e) - POST /tarefas/:id/regenerar (CA2 histórico mantido)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let taskId: string;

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
      where: { executionAttempt: { task: { demand: { title: { contains: 'exec-ca9-ca2-' } } } } },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-ca2-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca2-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca2-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-ca2-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-ca2-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-ca2-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca9-ca2-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca2-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca2-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'execghca9ca2' } },
    });

    // Conta GitHub do desenvolvedor (exigida pelo FK de Developer e Repository).
    const githubAccount = await prisma.gitHubAccount.create({
      data: {
        githubUserId: `gh-exec-ca9-ca2-${Date.now()}`,
        githubLogin: `execghca9ca2-${Date.now()}`,
        accessToken: `ghp_test_${Date.now()}_ca9_ca2_token`,
        scopes: 'repo user:email',
      },
    });

    // Desenvolvedor autenticado.
    const developer = await prisma.developer.create({
      data: {
        email: `exec-ca2-dev-${Date.now()}@test.com`,
        name: 'Dev Exec CA2 Teste',
        githubAccountId: githubAccount.id,
      },
    });
    developerId = developer.id;

    // Repositório da conta GitHub.
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: githubAccount.id,
        name: `exec-ca2-repo-${Date.now()}`,
        fullName: 'owner/exec-ca2-repo',
        url: 'https://github.com/owner/exec-ca2-repo',
        owner: 'owner',
        private: false,
      },
    });

    // Projeto do desenvolvedor.
    const project = await prisma.project.create({
      data: {
        name: `exec-ca2-projeto-${Date.now()}`,
        developerId,
        repositoryId: repository.id,
      },
    });

    // Demanda pertencente ao desenvolvedor.
    const demand = await prisma.demand.create({
      data: {
        title: `exec-ca9-ca2-demanda-${Date.now()}`,
        description: 'Descrição da demanda de execução (CA9 CA2 histórico).',
        type: 'feature',
        priority: 'high',
        projectId: project.id,
        status: 'PlanApproved',
      },
    });

    // Plano APROVADO com a tarefa.
    const plan = await prisma.taskPlan.create({
      data: {
        demandId: demand.id,
        status: TaskPlanStatus.Approved,
        approvedAt: new Date(),
      },
    });

    // Tarefa sem dependências (dependências atendidas).
    const task = await prisma.task.create({
      data: {
        title: `exec-ca9-ca2-tarefa-${Date.now()}`,
        description: 'Tarefa com resultado rejeitado para teste de histórico (CA2).',
        demandId: demand.id,
        planId: plan.id,
        status: TaskStatus.Eligible,
        order: 1,
      },
    });
    taskId = task.id;

    // Saldo suficiente (5 créditos) para o desenvolvedor.
    await prisma.creditBalance.create({
      data: { developerId, amount: 5 },
    });

    // Token JWT do desenvolvedor.
    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });

    // --- Cria uma tentativa anterior e a finaliza como falha ---
    // Inicia a execução (Attempt em Executing, crédito debitado).
    await request(app.getHttpServer())
      .post(`/tarefas/${taskId}/executar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    // Finaliza como falha (Attempt em Failed, crédito reembolsado, saldo volta a 5).
    await request(app.getHttpServer())
      .post(`/tarefas/${taskId}/finalizar-falha`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ failureReason: 'resultado rejeitado na execução anterior' })
      .expect(200);

    // Cria um ExecutionResult rejeitado vinculado à tentativa anterior (satisfaz CA3).
    const attemptAnterior = await prisma.executionAttempt.findFirst({
      where: { taskId },
    });
    await prisma.executionResult.create({
      data: {
        executionAttemptId: attemptAnterior!.id,
        diff: JSON.stringify({ arquivos: [] }),
        filesChanged: 0,
        summary: 'resultado rejeitado na execução anterior',
        decision: 'Rejected',
        decisionReason: 'resultado rejeitado pelo desenvolvedor',
        decidedAt: new Date(),
      },
    });
  });

  afterAll(async () => {
    // Limpeza dos recursos criados nesta spec (ordem respeita FKs).
    await prisma.executionResult.deleteMany({
      where: { executionAttempt: { task: { demand: { title: { contains: 'exec-ca9-ca2-' } } } } },
    });
    await prisma.executionAttempt.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-ca2-' } } } },
    });
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { contains: 'exec-ca2-' } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { contains: 'exec-ca2-' } } },
    });
    await prisma.taskDependency.deleteMany({
      where: { task: { demand: { title: { contains: 'exec-ca9-ca2-' } } } },
    });
    await prisma.task.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-ca2-' } } },
    });
    await prisma.taskPlan.deleteMany({
      where: { demand: { title: { contains: 'exec-ca9-ca2-' } } },
    });
    await prisma.demand.deleteMany({ where: { title: { contains: 'exec-ca9-ca2-' } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'exec-ca2-' } } });
    await prisma.repository.deleteMany({ where: { name: { contains: 'exec-ca2-repo-' } } });
    await prisma.developer.deleteMany({
      where: { email: { contains: 'exec-ca2-' } },
    });
    await prisma.gitHubAccount.deleteMany({
      where: { githubLogin: { contains: 'execghca9ca2' } },
    });
    await app.close();
  });

  it('deve manter as tentativas anteriores, resultados e decisões após a regeneração (CA2)', async () => {
    // Conta as attempts antes da regeneração (deve ser 1: a tentativa anterior).
    const attemptsAntes = await prisma.executionAttempt.count({
      where: { taskId },
    });
    expect(attemptsAntes).toBe(1);

    // Recupera a attempt anterior e seu resultado rejeitado.
    const attemptAnterior = await prisma.executionAttempt.findFirst({
      where: { taskId },
    });
    expect(attemptAnterior).not.toBeNull();
    const attemptAnteriorId = attemptAnterior!.id;

    const resultadoAnterior = await prisma.executionResult.findFirst({
      where: { executionAttemptId: attemptAnteriorId },
    });
    expect(resultadoAnterior).not.toBeNull();
    expect(resultadoAnterior!.decision).toBe('Rejected');
    expect(resultadoAnterior!.decisionReason).toBeDefined();
    expect(resultadoAnterior!.decidedAt).toBeDefined();

    // Chama a regeneração.
    const response = await request(app.getHttpServer())
      .post(`/tarefas/${taskId}/regenerar`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    const body = response.body.data as {
      id: string;
      taskId: string;
      status: string;
      creditConsumed: number;
      creditRefunded: number;
      startedAt: string;
    };

    expect(body.id).toBeDefined();
    expect(body.taskId).toBe(taskId);
    expect(body.status).toBe(ExecutionAttemptStatus.Executing);
    expect(body.creditConsumed).toBe(1);
    expect(body.creditRefunded).toBe(0);

    // A nova attempt é diferente da anterior.
    expect(body.id).not.toBe(attemptAnteriorId);

    // Contagem de attempts aumentou em 1 (1 → 2).
    const attemptsDepois = await prisma.executionAttempt.count({
      where: { taskId },
    });
    expect(attemptsDepois).toBe(attemptsAntes + 1);

    // A attempt anterior ainda existe no banco (não foi apagada).
    const attemptAnteriorDepois = await prisma.executionAttempt.findUnique({
      where: { id: attemptAnteriorId },
    });
    expect(attemptAnteriorDepois).not.toBeNull();
    expect(attemptAnteriorDepois!.id).toBe(attemptAnteriorId);
    expect(attemptAnteriorDepois!.taskId).toBe(taskId);

    // O ExecutionResult anterior permanece vinculado à attempt anterior.
    const resultadoAnteriorDepois = await prisma.executionResult.findFirst({
      where: { executionAttemptId: attemptAnteriorId },
    });
    expect(resultadoAnteriorDepois).not.toBeNull();
    expect(resultadoAnteriorDepois!.executionAttemptId).toBe(attemptAnteriorId);
    expect(resultadoAnteriorDepois!.decision).toBe('Rejected');
    expect(resultadoAnteriorDepois!.decisionReason).toBe(resultadoAnterior!.decisionReason);
    expect(resultadoAnteriorDepois!.decidedAt).toBeDefined();

    // A nova attempt não possui ExecutionResult ainda (está em Executing).
    const resultadoNovaAttempt = await prisma.executionResult.findFirst({
      where: { executionAttemptId: body.id },
    });
    expect(resultadoNovaAttempt).toBeNull();
  });
});
