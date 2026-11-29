import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { AppModule } from '../src/app.module.js';
import request from 'supertest';
import { JwtModule } from '@nestjs/jwt';
import { vi } from 'vitest';

// Variáveis de ambiente exigidas para bootar a AppModule (JwtStrategy + PrismaClient)
process.env.JWT_SECRET = 'test-secret-123456';
process.env.DATABASE_URL =
  'postgresql://app:app@localhost:5432/appdb?schema=public';

describe('Demands (e2e) - POST /demands', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let accessToken: string;
  let developerId: string;
  let repositoryId: string;
  let projectId: string;
  let otherDeveloperId: string;
  let otherProjectId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule, JwtModule.register({ secret: process.env.JWT_SECRET })],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = moduleFixture.get(PrismaService);
    await app.init();

    const jwtService = moduleFixture.get(JwtService);

    // Conta GitHub vinculada ao desenvolvedor (exige tabela GitHubAccount após migration add_github_account)
    await prisma.gitHubAccount.deleteMany({ where: { id: '00000000-0000-0000-0000-000000000300' } });
    await prisma.gitHubAccount.create({
      data: {
        id: '00000000-0000-0000-0000-000000000300',
        githubUserId: 'gh-e2e-demand-user',
        githubLogin: 'e2edemand',
        accessToken: 'ghp_e2e_demand_token',
        scopes: 'repo user:email',
      },
    });

    // Dados de seed (idempotentes entre rodadas)
    await prisma.developer.deleteMany({ where: { email: 'dev-demand@test.com' } });
    const developer = await prisma.developer.create({
      data: {
        email: 'dev-demand@test.com',
        name: 'Dev Demand Teste',
        githubAccountId: '00000000-0000-0000-0000-000000000300',
      },
    });
    developerId = developer.id;

    await prisma.repository.deleteMany({ where: { githubAccountId: '00000000-0000-0000-0000-000000000300' } });
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: '00000000-0000-0000-0000-000000000300',
        name: 'repo-demand',
        fullName: 'owner/repo-demand',
        url: 'https://github.com/owner/repo-demand',
        owner: 'owner',
        private: false,
      },
    });
    repositoryId = repository.id;

    // Projeto associado ao desenvolvedor e ao repositório
    await prisma.project.deleteMany({ where: { developerId } });
    const project = await prisma.project.create({
      data: {
        name: 'Projeto Demand',
        developerId,
        repositoryId,
      },
    });
    projectId = project.id;

    // Outro desenvolvedor com seu próprio projeto (cenário de permissão CA3)
    await prisma.gitHubAccount.deleteMany({ where: { id: '00000000-0000-0000-0000-000000000301' } });
    await prisma.gitHubAccount.create({
      data: {
        id: '00000000-0000-0000-0000-000000000301',
        githubUserId: 'gh-e2e-other-user',
        githubLogin: 'e2eother',
        accessToken: 'ghp_e2e_other_token',
        scopes: 'repo user:email',
      },
    });

    await prisma.developer.deleteMany({ where: { email: 'dev-other@test.com' } });
    const otherDeveloper = await prisma.developer.create({
      data: {
        email: 'dev-other@test.com',
        name: 'Dev Outro Teste',
        githubAccountId: '00000000-0000-0000-0000-000000000301',
      },
    });
    otherDeveloperId = otherDeveloper.id;

    await prisma.repository.deleteMany({ where: { githubAccountId: '00000000-0000-0000-0000-000000000301' } });
    const otherRepository = await prisma.repository.create({
      data: {
        githubAccountId: '00000000-0000-0000-0000-000000000301',
        name: 'repo-other',
        fullName: 'owner/repo-other',
        url: 'https://github.com/owner/repo-other',
        owner: 'owner',
        private: false,
      },
    });

    await prisma.project.deleteMany({ where: { developerId: otherDeveloperId } });
    const otherProject = await prisma.project.create({
      data: {
        name: 'Projeto Outro',
        developerId: otherDeveloperId,
        repositoryId: otherRepository.id,
      },
    });
    otherProjectId = otherProject.id;

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    // Limpeza das tabelas envolvidas com tratamento de PrismaClientKnownRequestError
    // (tabelas que podem não existir no RED)
    try {
      await prisma.demand.deleteMany({ where: {} });
    } catch (error) {
      const isTableNotFound =
        error instanceof PrismaClientKnownRequestError &&
        (error.message.includes('does not exist') ||
          error.message.includes('undefined_table'));
      if (!isTableNotFound) {
        throw error;
      }
      // Tabela ainda não existe (RED) — ignora
    }
    try {
      await prisma.project.deleteMany({ where: { developerId } });
    } catch (error) {
      const isTableNotFound =
        error instanceof PrismaClientKnownRequestError &&
        (error.message.includes('does not exist') ||
          error.message.includes('undefined_table'));
      if (!isTableNotFound) {
        throw error;
      }
    }
    await prisma.repository.deleteMany({ where: { githubAccountId: '00000000-0000-0000-0000-000000000300' } });
    await prisma.developer.deleteMany({ where: { email: 'dev-demand@test.com' } });
    await prisma.gitHubAccount.deleteMany({ where: { id: '00000000-0000-0000-0000-000000000300' } });
    await prisma.project.deleteMany({ where: { developerId: otherDeveloperId } });
    await prisma.repository.deleteMany({ where: { githubAccountId: '00000000-0000-0000-0000-000000000301' } });
    await prisma.developer.deleteMany({ where: { email: 'dev-other@test.com' } });
    await prisma.gitHubAccount.deleteMany({ where: { id: '00000000-0000-0000-0000-000000000301' } });
    await app.close();
  });

  it('deve criar uma demanda associada ao projeto e retornar o objeto completo com id (CA1)', async () => {
    const response = await request(app.getHttpServer())
      .post('/demands')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        title: 'Nova demanda',
        description: 'Descrição da demanda',
        type: 'feature',
        priority: 'high',
        projectId,
      })
      .expect(201);

    const body = (response.body.data ?? response.body) as {
      id: string;
      title: string;
      description: string;
      projectId: string;
      type: string;
      priority: string;
    };
    expect(body).toHaveProperty('id');
    expect(typeof body.id).toBe('string');
    expect(body.id.length).toBeGreaterThan(0);
    expect(body.title).toBe('Nova demanda');
    expect(body.description).toBe('Descrição da demanda');
    expect(body.projectId).toBe(projectId);
    expect(body.type).toBe('feature');
    expect(body.priority).toBe('high');
  });

  it('deve retornar 400 quando o corpo da requisição está vazio (CA2)', async () => {
    const response = await request(app.getHttpServer())
      .post('/demands')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({})
      .expect(400);

    expect(response.body.statusCode).toBe(400);
    const fields = Array.isArray(response.body.message)
      ? response.body.message.map((m: any) => (m && m.property ? m.property : m))
      : [response.body.message];
    expect(fields.some((f: string) => String(f).includes('title'))).toBe(true);
    expect(fields.some((f: string) => String(f).includes('description'))).toBe(true);
  });

  it('deve retornar 400 quando um campo obrigatório está faltando (CA2)', async () => {
    const response = await request(app.getHttpServer())
      .post('/demands')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        description: 'Descrição sem título',
        type: 'feature',
        priority: 'high',
        projectId,
      })
      .expect(400);

    expect(response.body.statusCode).toBe(400);
    const fields = Array.isArray(response.body.message)
      ? response.body.message.map((m: any) => (m && m.property ? m.property : m))
      : [response.body.message];
    expect(fields.some((f: string) => String(f).includes('title'))).toBe(true);
  });

  it('deve retornar 403 quando o projeto não pertence ao desenvolvedor autenticado (CA3)', async () => {
    await request(app.getHttpServer())
      .post('/demands')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        title: 'Demanda em projeto alheio',
        description: 'Tentativa de criar demanda em projeto de outro desenvolvedor',
        type: 'feature',
        priority: 'high',
        projectId: otherProjectId,
      })
      .expect(403);
  });

  it('deve retornar 401 quando POST /demands é chamado sem token', async () => {
    await request(app.getHttpServer())
      .post('/demands')
      .send({
        title: 'Nova demanda',
        description: 'Descrição da demanda',
        type: 'feature',
        priority: 'high',
        projectId,
      })
      .expect(401);
  });

  describe('GET /demands/:id', () => {
    let demandId: string;

    beforeAll(async () => {
      const created = await request(app.getHttpServer())
        .post('/demands')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          title: 'Demanda para detalhe',
          description: 'Descrição da demanda de detalhe',
          type: 'feature',
          priority: 'high',
          projectId,
        })
        .expect(201);
      const body = (created.body.data ?? created.body) as { id: string };
      demandId = body.id;
    });

    it('deve retornar 200 com dados completos da demanda (incluindo projeto e repositório) com token válido', async () => {
      const response = await request(app.getHttpServer())
        .get(`/demands/${demandId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const body = (response.body.data ?? response.body) as {
        id: string;
        title: string;
        description: string;
        type: string;
        priority: string;
        status: string;
        project: { id: string; name: string; repository: { id: string; name: string } };
      };
      expect(body.id).toBe(demandId);
      expect(body.title).toBe('Demanda para detalhe');
      expect(body.description).toBe('Descrição da demanda de detalhe');
      expect(body.type).toBe('feature');
      expect(body.priority).toBe('high');
      expect(body.project.id).toBe(projectId);
      expect(body.project.repository).toBeDefined();
    });

    it('deve retornar 401 quando GET /demands/:id é chamado sem token', async () => {
      await request(app.getHttpServer())
        .get(`/demands/${demandId}`)
        .expect(401);
    });

    it('deve retornar 404 quando a demanda não existe', async () => {
      const naoExiste = '00000000-0000-0000-0000-000000000999';
      await request(app.getHttpServer())
        .get(`/demands/${naoExiste}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404);
    });
  });
});

describe('Demands (e2e) - POST /demands/:id/plans', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let repositoryId: string;
  let projectId: string;
  let otherDeveloperId: string;
  let otherProjectId: string;

  const GITHUB_ACCOUNT_PLAN_ID = '00000000-0000-0000-0000-000000000500';
  const GITHUB_ACCOUNT_PLAN_OUT_ID = '00000000-0000-0000-0000-000000000501';

  const nvidiaTasks = [
    {
      title: 'Tarefa 01 - Analisar requisitos',
      description: 'Analisar os requisitos da demanda.',
      order: 1,
      dependsOn: [],
    },
    {
      title: 'Tarefa 02 - Implementar funcionalidade',
      description: 'Implementar a funcionalidade solicitada.',
      order: 2,
      dependsOn: ['Tarefa 01 - Analisar requisitos'],
    },
  ];

  const mockNvidiaResponse = {
    ok: true,
    status: 200,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({ tasks: nvidiaTasks }),
          },
        },
      ],
    }),
  } as unknown as Response;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule, JwtModule.register({ secret: process.env.JWT_SECRET })],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = moduleFixture.get(PrismaService);
    await app.init();

    const jwtServiceLocal = moduleFixture.get(JwtService);
    jwtService = jwtServiceLocal;

    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_PLAN_ID } });
    await prisma.gitHubAccount.create({
      data: {
        id: GITHUB_ACCOUNT_PLAN_ID,
        githubUserId: 'gh-e2e-plan-user',
        githubLogin: 'e2eplan',
        accessToken: 'ghp_e2e_plan_token',
        scopes: 'repo user:email',
      },
    });

    await prisma.developer.deleteMany({ where: { email: 'dev-plan@test.com' } });
    const developer = await prisma.developer.create({
      data: {
        email: 'dev-plan@test.com',
        name: 'Dev Plan Teste',
        githubAccountId: GITHUB_ACCOUNT_PLAN_ID,
      },
    });
    developerId = developer.id;

    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_PLAN_ID } });
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: GITHUB_ACCOUNT_PLAN_ID,
        name: 'repo-plan',
        fullName: 'owner/repo-plan',
        url: 'https://github.com/owner/repo-plan',
        owner: 'owner',
        private: false,
      },
    });
    repositoryId = repository.id;

    await prisma.project.deleteMany({ where: { developerId } });
    const project = await prisma.project.create({
      data: {
        name: 'Projeto Plan',
        developerId,
        repositoryId,
      },
    });
    projectId = project.id;

    // Outro desenvolvedor com seu próprio projeto (cenário NFR01)
    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_PLAN_OUT_ID } });
    await prisma.gitHubAccount.create({
      data: {
        id: GITHUB_ACCOUNT_PLAN_OUT_ID,
        githubUserId: 'gh-e2e-plan-out-user',
        githubLogin: 'e2eplanout',
        accessToken: 'ghp_e2e_plan_out_token',
        scopes: 'repo user:email',
      },
    });

    await prisma.developer.deleteMany({ where: { email: 'dev-plan-out@test.com' } });
    const otherDeveloper = await prisma.developer.create({
      data: {
        email: 'dev-plan-out@test.com',
        name: 'Dev Plan Outro Teste',
        githubAccountId: GITHUB_ACCOUNT_PLAN_OUT_ID,
      },
    });
    otherDeveloperId = otherDeveloper.id;

    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_PLAN_OUT_ID } });
    const otherRepository = await prisma.repository.create({
      data: {
        githubAccountId: GITHUB_ACCOUNT_PLAN_OUT_ID,
        name: 'repo-plan-out',
        fullName: 'owner/repo-plan-out',
        url: 'https://github.com/owner/repo-plan-out',
        owner: 'owner',
        private: false,
      },
    });

    await prisma.project.deleteMany({ where: { developerId: otherDeveloperId } });
    const otherProject = await prisma.project.create({
      data: {
        name: 'Projeto Plan Outro',
        developerId: otherDeveloperId,
        repositoryId: otherRepository.id,
      },
    });
    otherProjectId = otherProject.id;

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    try {
      await prisma.taskDependency.deleteMany({ where: {} });
    } catch {
      // ignore
    }
    try {
      await prisma.task.deleteMany({ where: {} });
    } catch {
      // ignore
    }
    try {
      await prisma.taskPlan.deleteMany({ where: {} });
    } catch {
      // ignore
    }
    try {
      await prisma.demand.deleteMany({ where: {} });
    } catch {
      // ignore
    }
    try {
      await prisma.project.deleteMany({ where: { developerId } });
    } catch {
      // ignore
    }
    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_PLAN_ID } });
    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_PLAN_ID } });
    await prisma.developer.deleteMany({ where: { email: 'dev-plan@test.com' } });
    await prisma.project.deleteMany({ where: { developerId: otherDeveloperId } });
    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_PLAN_OUT_ID } });
    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_PLAN_OUT_ID } });
    await prisma.developer.deleteMany({ where: { email: 'dev-plan-out@test.com' } });
    await app.close();
  });

  it('deve gerar plano com tarefas e dependências para demanda em Draft (CA1, CA2)', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(mockNvidiaResponse);

    // Cria recursos próprios isolados do beforeAll
    const ghPlan = await prisma.gitHubAccount.create({
      data: {
        githubUserId: 'gh-e2e-plan-ca1-' + Date.now(),
        githubLogin: 'e2eplan-ca1',
        accessToken: 'ghp_e2e_plan_ca1',
        scopes: 'repo user:email',
      },
    });
    const devPlan = await prisma.developer.create({
      data: {
        email: `dev-plan-ca1-${Date.now()}@test.com`,
        name: 'Dev Plan CA1',
        githubAccountId: ghPlan.id,
      },
    });
    const repoPlan = await prisma.repository.create({
      data: {
        githubAccountId: ghPlan.id,
        name: 'repo-plan-ca1',
        fullName: 'owner/repo-plan-ca1',
        url: 'https://github.com/owner/repo-plan-ca1',
        owner: 'owner',
        private: false,
      },
    });
    const projPlan = await prisma.project.create({
      data: { name: 'Projeto Plan CA1', developerId: devPlan.id, repositoryId: repoPlan.id },
    });
    const tokenPlan = await jwtService.signAsync({
      userId: devPlan.id,
      email: devPlan.email,
    });

    const created = await request(app.getHttpServer())
      .post('/demands')
      .set('Authorization', `Bearer ${tokenPlan}`)
      .send({
        title: 'Demanda para plano',
        description: 'Descrição da demanda para plano.',
        type: 'feature',
        priority: 'high',
        projectId: projPlan.id,
      })
      .expect(201);
    const demandId = (created.body.data ?? created.body).id;

    const response = await request(app.getHttpServer())
      .post(`/demands/${demandId}/plans`)
      .set('Authorization', `Bearer ${tokenPlan}`)
      .expect(201);

    const body = (response.body.data ?? response.body) as {
      plan: {
        id: string;
        demandId: string;
        status: string;
        tasks: Array<{
          id: string;
          title: string;
          description: string;
          status: string;
          order: number;
          dependencies: Array<{ dependsOnTaskId: string }>;
        }>;
      };
    };

    expect(body.plan).toBeDefined();
    expect(body.plan.demandId).toBe(demandId);
    expect(body.plan.status).toBe('Generated');
    expect(Array.isArray(body.plan.tasks)).toBe(true);
    expect(body.plan.tasks.length).toBeGreaterThanOrEqual(1);

    // CA2: dependências representadas
    const task2 = body.plan.tasks.find((t) => t.title === 'Tarefa 02 - Implementar funcionalidade');
    expect(task2).toBeDefined();
    expect(task2!.dependencies).toHaveLength(1);
    const task1 = body.plan.tasks.find((t) => t.title === 'Tarefa 01 - Analisar requisitos');
    expect(task1).toBeDefined();
    expect(task2!.dependencies[0].dependsOnTaskId).toBe(task1!.id);

    // Todas as tarefas estão em Pending (não iniciadas)
    expect(body.plan.tasks.every((t) => t.status === 'Pending')).toBe(true);

    // A demanda deve ter passado para AwaitingPlanApproval
    const demandAfter = await prisma.demand.findUnique({ where: { id: demandId } });
    expect(demandAfter).not.toBeNull();
    expect(demandAfter!.status).toBe('AwaitingPlanApproval');

    fetchSpy.mockRestore();

    // Limpeza dos recursos criados neste teste (ordem respeitando FKs)
    const tasksOfDemand = await prisma.task.findMany({
      where: { demandId: demandId },
      select: { id: true },
    });
    await prisma.taskDependency.deleteMany({
      where: { taskId: { in: tasksOfDemand.map((t) => t.id) } },
    });
    await prisma.task.deleteMany({ where: { demandId: demandId } });
    await prisma.taskPlan.deleteMany({ where: { demandId: demandId } });
    await prisma.demand.delete({ where: { id: demandId } });
    await prisma.project.delete({ where: { id: projPlan.id } });
    await prisma.repository.delete({ where: { id: repoPlan.id } });
    await prisma.developer.delete({ where: { id: devPlan.id } });
    await prisma.gitHubAccount.delete({ where: { id: ghPlan.id } });
  });

  it('deve retornar 400 quando a demanda não está em Draft (CA3)', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(mockNvidiaResponse);

    // Cria recursos próprios isolados do beforeAll
    const ghPlanCA3 = await prisma.gitHubAccount.create({
      data: {
        githubUserId: 'gh-e2e-plan-ca3-' + Date.now(),
        githubLogin: 'e2eplan-ca3',
        accessToken: 'ghp_e2e_plan_ca3',
        scopes: 'repo user:email',
      },
    });
    const devPlanCA3 = await prisma.developer.create({
      data: {
        email: `dev-plan-ca3-${Date.now()}@test.com`,
        name: 'Dev Plan CA3',
        githubAccountId: ghPlanCA3.id,
      },
    });
    const repoPlanCA3 = await prisma.repository.create({
      data: {
        githubAccountId: ghPlanCA3.id,
        name: 'repo-plan-ca3',
        fullName: 'owner/repo-plan-ca3',
        url: 'https://github.com/owner/repo-plan-ca3',
        owner: 'owner',
        private: false,
      },
    });
    const projPlanCA3 = await prisma.project.create({
      data: { name: 'Projeto Plan CA3', developerId: devPlanCA3.id, repositoryId: repoPlanCA3.id },
    });
    const tokenPlanCA3 = await jwtService.signAsync({
      userId: devPlanCA3.id,
      email: devPlanCA3.email,
    });

    const created = await request(app.getHttpServer())
      .post('/demands')
      .set('Authorization', `Bearer ${tokenPlanCA3}`)
      .send({
        title: 'Demanda não draft',
        description: 'Descrição.',
        type: 'feature',
        priority: 'high',
        projectId: projPlanCA3.id,
      })
      .expect(201);
    const demandId = (created.body.data ?? created.body).id;

    // Força a demanda para fora de Draft
    await prisma.demand.update({
      where: { id: demandId },
      data: { status: 'AwaitingPlanApproval' },
    });

    await request(app.getHttpServer())
      .post(`/demands/${demandId}/plans`)
      .set('Authorization', `Bearer ${tokenPlanCA3}`)
      .expect(400);

    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();

    // Limpeza dos recursos criados neste teste (ordem respeitando FKs)
    await prisma.taskPlan.deleteMany({ where: { demandId: demandId } });
    await prisma.demand.delete({ where: { id: demandId } });
    await prisma.project.delete({ where: { id: projPlanCA3.id } });
    await prisma.repository.delete({ where: { id: repoPlanCA3.id } });
    await prisma.developer.delete({ where: { id: devPlanCA3.id } });
    await prisma.gitHubAccount.delete({ where: { id: ghPlanCA3.id } });
  });

  it('deve retornar 401 quando POST /demands/:id/plans é chamado sem token (ID9)', async () => {
    const naoExiste = '00000000-0000-0000-0000-000000000999';
    await request(app.getHttpServer())
      .post(`/demands/${naoExiste}/plans`)
      .expect(401);
  });

  it('deve retornar 404 quando a demanda não existe', async () => {
    const naoExiste = '00000000-0000-0000-0000-000000000999';
    await request(app.getHttpServer())
      .post(`/demands/${naoExiste}/plans`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(404);
  });

  it('deve retornar 403 quando a demanda pertence a outro desenvolvedor (NFR01)', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(mockNvidiaResponse);

    // Cria recursos próprios do outro desenvolvedor (isolado do beforeAll)
    const ghOut = await prisma.gitHubAccount.create({
      data: {
        githubUserId: 'gh-nfr-out-' + Date.now(),
        githubLogin: 'nfrrout',
        accessToken: 'ghp_nfr_out',
        scopes: 'repo user:email',
      },
    });
    const devOut = await prisma.developer.create({
      data: {
        email: `nfr-out-${Date.now()}@test.com`,
        name: 'NFR Out',
        githubAccountId: ghOut.id,
      },
    });
    const repoOut = await prisma.repository.create({
      data: {
        githubAccountId: ghOut.id,
        name: 'repo-nfr-out',
        fullName: 'owner/repo-nfr-out',
        url: 'https://github.com/owner/repo-nfr-out',
        owner: 'owner',
        private: false,
      },
    });
    const projOut = await prisma.project.create({
      data: { name: 'Projeto NFR Out', developerId: devOut.id, repositoryId: repoOut.id },
    });
    const tokenOut = await jwtService.signAsync({
      userId: devOut.id,
      email: devOut.email,
    });

    // O outro desenvolvedor cria uma demanda no projeto próprio (permitido)
    const createdByOther = await request(app.getHttpServer())
      .post('/demands')
      .set('Authorization', `Bearer ${tokenOut}`)
      .send({
        title: 'Demanda de outro dev',
        description: 'Descrição da demanda alheia.',
        type: 'feature',
        priority: 'high',
        projectId: projOut.id,
      })
      .expect(201);
    const otherDemandId = (createdByOther.body.data ?? createdByOther.body).id;

    // O desenvolvedor autenticado (não dono) tenta gerar plano → 403 (NFR01)
    await request(app.getHttpServer())
      .post(`/demands/${otherDemandId}/plans`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);

    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();

    // Limpeza dos recursos criados neste teste
    await prisma.demand.deleteMany({ where: { projectId: projOut.id } });
    await prisma.project.delete({ where: { id: projOut.id } });
    await prisma.repository.delete({ where: { id: repoOut.id } });
    await prisma.developer.delete({ where: { id: devOut.id } });
    await prisma.gitHubAccount.delete({ where: { id: ghOut.id } });
  });

  it('não inicia ExecutionAttempt quando a geração falha por informações insuficientes (CA3)', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('timeout'));

    // Cria recursos próprios isolados do beforeAll
    const gh = await prisma.gitHubAccount.create({
      data: {
        githubUserId: 'gh-fail-' + Date.now(),
        githubLogin: 'ghfail',
        accessToken: 'ghp_fail',
        scopes: 'repo user:email',
      },
    });
    const dev = await prisma.developer.create({
      data: {
        email: `dev-fail-${Date.now()}@test.com`,
        name: 'Dev Fail',
        githubAccountId: gh.id,
      },
    });
    const repo = await prisma.repository.create({
      data: {
        githubAccountId: gh.id,
        name: 'repo-fail',
        fullName: 'owner/repo-fail',
        url: 'https://github.com/owner/repo-fail',
        owner: 'owner',
        private: false,
      },
    });
    const proj = await prisma.project.create({
      data: { name: 'Projeto Fail', developerId: dev.id, repositoryId: repo.id },
    });
    const token = await jwtService.signAsync({
      userId: dev.id,
      email: dev.email,
    });

    const created = await request(app.getHttpServer())
      .post('/demands')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Demanda falha',
        description: 'Descrição.',
        type: 'feature',
        priority: 'high',
        projectId: proj.id,
      })
      .expect(201);
    const demandId = (created.body.data ?? created.body).id;

    await request(app.getHttpServer())
      .post(`/demands/${demandId}/plans`)
      .set('Authorization', `Bearer ${token}`)
      .expect(400);

    expect(fetchSpy).toHaveBeenCalled();

    // Limpeza
    await prisma.task.deleteMany({ where: { demandId } });
    await prisma.taskPlan.deleteMany({ where: { demandId } });
    await prisma.demand.delete({ where: { id: demandId } });
    await prisma.project.delete({ where: { id: proj.id } });
    await prisma.repository.delete({ where: { id: repo.id } });
    await prisma.developer.delete({ where: { id: dev.id } });
    await prisma.gitHubAccount.delete({ where: { id: gh.id } });

    fetchSpy.mockRestore();
  });
});

describe('Demands (e2e) - GET /demands/:id/plans', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let projectId: string;
  let otherDeveloperId: string;
  let otherProjectId: string;

  const GITHUB_ACCOUNT_GET_PLANS_ID = '00000000-0000-0000-0000-000000000600';
  const GITHUB_ACCOUNT_GET_PLANS_OUT_ID = '00000000-0000-0000-0000-000000000601';

  const DEMAND_PLAN_ID = '00000000-0000-0000-0000-000000000700';
  const PLAN_GENERATED_ID = '00000000-0000-0000-0000-000000000701';
  const PLAN_REJECTED_ID = '00000000-0000-0000-0000-000000000702';
  const TASK_1_ID = '00000000-0000-0000-0000-000000000710';
  const TASK_2_ID = '00000000-0000-0000-0000-000000000711';
  const TASK_3_ID = '00000000-0000-0000-0000-000000000712';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule, JwtModule.register({ secret: process.env.JWT_SECRET })],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = moduleFixture.get(PrismaService);
    await app.init();

    const jwtServiceLocal = moduleFixture.get(JwtService);
    jwtService = jwtServiceLocal;

    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_GET_PLANS_ID } });
    await prisma.gitHubAccount.create({
      data: {
        id: GITHUB_ACCOUNT_GET_PLANS_ID,
        githubUserId: 'gh-e2e-get-plans-user',
        githubLogin: 'e2egetplans',
        accessToken: 'ghp_e2e_get_plans_token',
        scopes: 'repo user:email',
      },
    });

    await prisma.developer.deleteMany({ where: { email: 'dev-get-plans@test.com' } });
    const developer = await prisma.developer.create({
      data: {
        email: 'dev-get-plans@test.com',
        name: 'Dev Get Plans Teste',
        githubAccountId: GITHUB_ACCOUNT_GET_PLANS_ID,
      },
    });
    developerId = developer.id;

    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_GET_PLANS_ID } });
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: GITHUB_ACCOUNT_GET_PLANS_ID,
        name: 'repo-get-plans',
        fullName: 'owner/repo-get-plans',
        url: 'https://github.com/owner/repo-get-plans',
        owner: 'owner',
        private: false,
      },
    });

    await prisma.project.deleteMany({ where: { developerId } });
    const project = await prisma.project.create({
      data: {
        name: 'Projeto Get Plans',
        developerId,
        repositoryId: repository.id,
      },
    });
    projectId = project.id;

    // Outro desenvolvedor com seu próprio projeto (cenário NFR01)
    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_GET_PLANS_OUT_ID } });
    await prisma.gitHubAccount.create({
      data: {
        id: GITHUB_ACCOUNT_GET_PLANS_OUT_ID,
        githubUserId: 'gh-e2e-get-plans-out-user',
        githubLogin: 'e2egetplansout',
        accessToken: 'ghp_e2e_get_plans_out_token',
        scopes: 'repo user:email',
      },
    });

    await prisma.developer.deleteMany({ where: { email: 'dev-get-plans-out@test.com' } });
    const otherDeveloper = await prisma.developer.create({
      data: {
        email: 'dev-get-plans-out@test.com',
        name: 'Dev Get Plans Outro Teste',
        githubAccountId: GITHUB_ACCOUNT_GET_PLANS_OUT_ID,
      },
    });
    otherDeveloperId = otherDeveloper.id;

    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_GET_PLANS_OUT_ID } });
    const otherRepository = await prisma.repository.create({
      data: {
        githubAccountId: GITHUB_ACCOUNT_GET_PLANS_OUT_ID,
        name: 'repo-get-plans-out',
        fullName: 'owner/repo-get-plans-out',
        url: 'https://github.com/owner/repo-get-plans-out',
        owner: 'owner',
        private: false,
      },
    });

    await prisma.project.deleteMany({ where: { developerId: otherDeveloperId } });
    const otherProject = await prisma.project.create({
      data: {
        name: 'Projeto Get Plans Outro',
        developerId: otherDeveloperId,
        repositoryId: otherRepository.id,
      },
    });
    otherProjectId = otherProject.id;

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    try {
      await prisma.taskDependency.deleteMany({ where: {} });
    } catch {
      // ignore
    }
    try {
      await prisma.task.deleteMany({ where: {} });
    } catch {
      // ignore
    }
    try {
      await prisma.taskPlan.deleteMany({ where: {} });
    } catch {
      // ignore
    }
    try {
      await prisma.demand.deleteMany({ where: {} });
    } catch {
      // ignore
    }
    try {
      await prisma.project.deleteMany({ where: { developerId } });
    } catch {
      // ignore
    }
    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_GET_PLANS_ID } });
    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_GET_PLANS_ID } });
    await prisma.developer.deleteMany({ where: { email: 'dev-get-plans@test.com' } });
    try {
      await prisma.project.deleteMany({ where: { developerId: otherDeveloperId } });
    } catch {
      // ignore
    }
    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_GET_PLANS_OUT_ID } });
    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_GET_PLANS_OUT_ID } });
    await prisma.developer.deleteMany({ where: { email: 'dev-get-plans-out@test.com' } });
    await app.close();
  });

  it('deve listar os planos da demanda incluindo rejeitados com token válido → 200 (CA4)', async () => {
    // Cria a demanda pertencente ao desenvolvedor autenticado
    await prisma.demand.create({
      data: {
        id: DEMAND_PLAN_ID,
        title: 'Demanda para listar planos',
        description: 'Descrição da demanda para listar planos.',
        type: 'feature',
        priority: 'high',
        projectId,
        status: 'AwaitingPlanApproval',
      },
    });

    // Plano Gerado com 2 tarefas (uma com dependência da outra)
    await prisma.taskPlan.create({
      data: {
        id: PLAN_GENERATED_ID,
        demandId: DEMAND_PLAN_ID,
        status: 'Generated',
      },
    });
    await prisma.task.create({
      data: {
        id: TASK_1_ID,
        title: 'Tarefa 01 - Analisar requisitos',
        description: 'Analisar os requisitos.',
        demandId: DEMAND_PLAN_ID,
        planId: PLAN_GENERATED_ID,
        status: 'Pending',
        order: 1,
      },
    });
    await prisma.task.create({
      data: {
        id: TASK_2_ID,
        title: 'Tarefa 02 - Implementar funcionalidade',
        description: 'Implementar a funcionalidade.',
        demandId: DEMAND_PLAN_ID,
        planId: PLAN_GENERATED_ID,
        status: 'Pending',
        order: 2,
      },
    });
    await prisma.taskDependency.create({
      data: {
        taskId: TASK_2_ID,
        dependsOnTaskId: TASK_1_ID,
      },
    });

    // Plano Rejeitado com 1 tarefa (deve aparecer no histórico)
    await prisma.taskPlan.create({
      data: {
        id: PLAN_REJECTED_ID,
        demandId: DEMAND_PLAN_ID,
        status: 'Rejected',
        rejectionReason: 'Escopo insuficiente.',
      },
    });
    await prisma.task.create({
      data: {
        id: TASK_3_ID,
        title: 'Tarefa 03 - Tarefa do plano rejeitado',
        description: 'Tarefa do plano rejeitado.',
        demandId: DEMAND_PLAN_ID,
        planId: PLAN_REJECTED_ID,
        status: 'Pending',
        order: 1,
      },
    });

    const response = await request(app.getHttpServer())
      .get(`/demands/${DEMAND_PLAN_ID}/plans`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    const body = (response.body.data ?? response.body) as Array<{
      id: string;
      demandId: string;
      status: string;
      rejectionReason?: string;
      tasks: Array<{
        id: string;
        title: string;
        status: string;
        order: number;
        dependencies: Array<{ dependsOnTaskId: string }>;
      }>;
    }>;

    expect(Array.isArray(body)).toBe(true);
    expect(body.length).toBe(2);

    // Ambos os planos (Gerado e Rejeitado) devem aparecer
    const statuses = body.map((p) => p.status).sort();
    expect(statuses).toEqual(['Generated', 'Rejected']);

    const planGenerated = body.find((p) => p.id === PLAN_GENERATED_ID);
    expect(planGenerated).toBeDefined();
    expect(planGenerated!.tasks.length).toBe(2);
    expect(planGenerated!.tasks.every((t) => t.status === 'Pending')).toBe(true);

    // CA2: dependências representadas
    const task2 = planGenerated!.tasks.find((t) => t.id === TASK_2_ID);
    expect(task2).toBeDefined();
    expect(task2!.dependencies).toHaveLength(1);
    expect(task2!.dependencies[0].dependsOnTaskId).toBe(TASK_1_ID);

    const planRejected = body.find((p) => p.id === PLAN_REJECTED_ID);
    expect(planRejected).toBeDefined();
    expect(planRejected!.rejectionReason).toBe('Escopo insuficiente.');
    expect(planRejected!.tasks.length).toBe(1);
  });

  it('deve retornar 401 quando GET /demands/:id/plans é chamado sem token (ID9)', async () => {
    await request(app.getHttpServer())
      .get(`/demands/${DEMAND_PLAN_ID}/plans`)
      .expect(401);
  });

  it('deve retornar 404 quando a demanda não existe', async () => {
    const naoExiste = '00000000-0000-0000-0000-000000000999';
    await request(app.getHttpServer())
      .get(`/demands/${naoExiste}/plans`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(404);
  });

  it('deve retornar 403 quando a demanda pertence a outro desenvolvedor (NFR01)', async () => {
    // Cria demanda própria do outro desenvolvedor
    const otherDemand = await prisma.demand.create({
      data: {
        title: 'Demanda de outro dev',
        description: 'Descrição da demanda alheia.',
        type: 'feature',
        priority: 'high',
        projectId: otherProjectId,
        status: 'Draft',
      },
    });

    // O desenvolvedor autenticado (não dono) tenta listar planos → 403 (NFR01)
    await request(app.getHttpServer())
      .get(`/demands/${otherDemand.id}/plans`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);

    // Limpeza dos recursos criados neste teste
    await prisma.taskPlan.deleteMany({ where: { demandId: otherDemand.id } });
    await prisma.task.deleteMany({ where: { demandId: otherDemand.id } });
    await prisma.demand.delete({ where: { id: otherDemand.id } });
  });
});

describe('Demands (e2e) - PATCH /plans/:id/approve', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let projectId: string;
  let otherDeveloperId: string;
  let otherProjectId: string;

  const GITHUB_ACCOUNT_APPROVE_ID = '00000000-0000-0000-0000-000000000800';
  const GITHUB_ACCOUNT_APPROVE_OUT_ID = '00000000-0000-0000-0000-000000000801';

  const DEMAND_APPROVE_ID = '00000000-0000-0000-0000-000000000810';
  const PLAN_APPROVE_ID = '00000000-0000-0000-0000-000000000811';
  const TASK_APPROVE_1_ID = '00000000-0000-0000-0000-000000000820';
  const TASK_APPROVE_2_ID = '00000000-0000-0000-0000-000000000821';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule, JwtModule.register({ secret: process.env.JWT_SECRET })],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = moduleFixture.get(PrismaService);
    await app.init();

    const jwtServiceLocal = moduleFixture.get(JwtService);
    jwtService = jwtServiceLocal;

    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_APPROVE_ID } });
    await prisma.gitHubAccount.create({
      data: {
        id: GITHUB_ACCOUNT_APPROVE_ID,
        githubUserId: 'gh-e2e-approve-user',
        githubLogin: 'e2eapprove',
        accessToken: 'ghp_e2e_approve_token',
        scopes: 'repo user:email',
      },
    });

    await prisma.developer.deleteMany({ where: { email: 'dev-approve@test.com' } });
    const developer = await prisma.developer.create({
      data: {
        email: 'dev-approve@test.com',
        name: 'Dev Approve Teste',
        githubAccountId: GITHUB_ACCOUNT_APPROVE_ID,
      },
    });
    developerId = developer.id;

    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_APPROVE_ID } });
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: GITHUB_ACCOUNT_APPROVE_ID,
        name: 'repo-approve',
        fullName: 'owner/repo-approve',
        url: 'https://github.com/owner/repo-approve',
        owner: 'owner',
        private: false,
      },
    });

    await prisma.project.deleteMany({ where: { developerId } });
    const project = await prisma.project.create({
      data: {
        name: 'Projeto Approve',
        developerId,
        repositoryId: repository.id,
      },
    });
    projectId = project.id;

    // Outro desenvolvedor com seu próprio projeto (cenário NFR01)
    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_APPROVE_OUT_ID } });
    await prisma.gitHubAccount.create({
      data: {
        id: GITHUB_ACCOUNT_APPROVE_OUT_ID,
        githubUserId: 'gh-e2e-approve-out-user',
        githubLogin: 'e2eapproveout',
        accessToken: 'ghp_e2e_approve_out_token',
        scopes: 'repo user:email',
      },
    });

    await prisma.developer.deleteMany({ where: { email: 'dev-approve-out@test.com' } });
    const otherDeveloper = await prisma.developer.create({
      data: {
        email: 'dev-approve-out@test.com',
        name: 'Dev Approve Outro Teste',
        githubAccountId: GITHUB_ACCOUNT_APPROVE_OUT_ID,
      },
    });
    otherDeveloperId = otherDeveloper.id;

    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_APPROVE_OUT_ID } });
    const otherRepository = await prisma.repository.create({
      data: {
        githubAccountId: GITHUB_ACCOUNT_APPROVE_OUT_ID,
        name: 'repo-approve-out',
        fullName: 'owner/repo-approve-out',
        url: 'https://github.com/owner/repo-approve-out',
        owner: 'owner',
        private: false,
      },
    });

    await prisma.project.deleteMany({ where: { developerId: otherDeveloperId } });
    const otherProject = await prisma.project.create({
      data: {
        name: 'Projeto Approve Outro',
        developerId: otherDeveloperId,
        repositoryId: otherRepository.id,
      },
    });
    otherProjectId = otherProject.id;

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    try {
      await prisma.task.deleteMany({ where: {} });
    } catch {
      // ignore
    }
    try {
      await prisma.taskPlan.deleteMany({ where: {} });
    } catch {
      // ignore
    }
    try {
      await prisma.demand.deleteMany({ where: {} });
    } catch {
      // ignore
    }
    try {
      await prisma.project.deleteMany({ where: { developerId } });
    } catch {
      // ignore
    }
    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_APPROVE_ID } });
    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_APPROVE_ID } });
    await prisma.developer.deleteMany({ where: { email: 'dev-approve@test.com' } });
    try {
      await prisma.project.deleteMany({ where: { developerId: otherDeveloperId } });
    } catch {
      // ignore
    }
    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_APPROVE_OUT_ID } });
    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_APPROVE_OUT_ID } });
    await prisma.developer.deleteMany({ where: { email: 'dev-approve-out@test.com' } });
    await app.close();
  });

  it('deve aprovar o plano → 200, plano Approved, demanda PlanApproved, tarefas Eligible (CA4)', async () => {
    // Cria a demanda pertencente ao desenvolvedor autenticado
    await prisma.demand.create({
      data: {
        id: DEMAND_APPROVE_ID,
        title: 'Demanda para aprovar plano',
        description: 'Descrição da demanda para aprovar plano.',
        type: 'feature',
        priority: 'high',
        projectId,
        status: 'AwaitingPlanApproval',
      },
    });

    // Plano Gerado com 2 tarefas em Pending
    await prisma.taskPlan.create({
      data: {
        id: PLAN_APPROVE_ID,
        demandId: DEMAND_APPROVE_ID,
        status: 'Generated',
      },
    });
    await prisma.task.create({
      data: {
        id: TASK_APPROVE_1_ID,
        title: 'Tarefa 01 - Analisar requisitos',
        description: 'Analisar os requisitos.',
        demandId: DEMAND_APPROVE_ID,
        planId: PLAN_APPROVE_ID,
        status: 'Pending',
        order: 1,
      },
    });
    await prisma.task.create({
      data: {
        id: TASK_APPROVE_2_ID,
        title: 'Tarefa 02 - Implementar funcionalidade',
        description: 'Implementar a funcionalidade.',
        demandId: DEMAND_APPROVE_ID,
        planId: PLAN_APPROVE_ID,
        status: 'Pending',
        order: 2,
      },
    });

    const response = await request(app.getHttpServer())
      .patch(`/plans/${PLAN_APPROVE_ID}/approve`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    const body = (response.body.data ?? response.body) as {
      plan: {
        id: string;
        demandId: string;
        status: string;
        approvedAt?: string;
        tasks: Array<{
          id: string;
          status: string;
        }>;
      };
    };

    expect(body.plan).toBeDefined();
    expect(body.plan.id).toBe(PLAN_APPROVE_ID);
    expect(body.plan.status).toBe('Approved');
    expect(body.plan.approvedAt).toBeDefined();
    expect(body.plan.tasks.length).toBe(2);
    expect(body.plan.tasks.every((t) => t.status === 'Eligible')).toBe(true);

    // A demanda deve ter passado para PlanApproved
    const demandAfter = await prisma.demand.findUnique({ where: { id: DEMAND_APPROVE_ID } });
    expect(demandAfter).not.toBeNull();
    expect(demandAfter!.status).toBe('PlanApproved');

    // As tarefas devem estar em Eligible no banco
    const tasksAfter = await prisma.task.findMany({ where: { planId: PLAN_APPROVE_ID } });
    expect(tasksAfter.every((t) => t.status === 'Eligible')).toBe(true);
  });

  it('deve retornar 401 quando PATCH /plans/:id/approve é chamado sem token (ID9)', async () => {
    await request(app.getHttpServer())
      .patch(`/plans/${PLAN_APPROVE_ID}/approve`)
      .expect(401);
  });

  it('deve retornar 404 quando o plano não existe', async () => {
    const naoExiste = '00000000-0000-0000-0000-000000000999';
    await request(app.getHttpServer())
      .patch(`/plans/${naoExiste}/approve`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(404);
  });

  it('deve retornar 403 quando o plano pertence a outro desenvolvedor (NFR01)', async () => {
    // Cria demanda própria do outro desenvolvedor
    const otherDemand = await prisma.demand.create({
      data: {
        title: 'Demanda de outro dev para aprovar',
        description: 'Descrição da demanda alheia.',
        type: 'feature',
        priority: 'high',
        projectId: otherProjectId,
        status: 'AwaitingPlanApproval',
      },
    });

    const otherPlan = await prisma.taskPlan.create({
      data: {
        demandId: otherDemand.id,
        status: 'Generated',
      },
    });

    // O desenvolvedor autenticado (não dono) tenta aprovar o plano → 403 (NFR01)
    await request(app.getHttpServer())
      .patch(`/plans/${otherPlan.id}/approve`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);

    // Limpeza dos recursos criados neste teste
    await prisma.task.deleteMany({ where: { demandId: otherDemand.id } });
    await prisma.taskPlan.deleteMany({ where: { demandId: otherDemand.id } });
    await prisma.demand.delete({ where: { id: otherDemand.id } });
  });
});

describe('Demands (e2e) - PATCH /plans/:id/reject', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let projectId: string;
  let otherDeveloperId: string;
  let otherProjectId: string;

  const GITHUB_ACCOUNT_REJECT_ID = '00000000-0000-0000-0000-000000000900';
  const GITHUB_ACCOUNT_REJECT_OUT_ID = '00000000-0000-0000-0000-000000000901';

  const DEMAND_REJECT_ID = '00000000-0000-0000-0000-000000000910';
  const PLAN_REJECT_ID = '00000000-0000-0000-0000-000000000911';
  const TASK_REJECT_1_ID = '00000000-0000-0000-0000-000000000920';
  const TASK_REJECT_2_ID = '00000000-0000-0000-0000-000000000921';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule, JwtModule.register({ secret: process.env.JWT_SECRET })],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = moduleFixture.get(PrismaService);
    await app.init();

    const jwtServiceLocal = moduleFixture.get(JwtService);
    jwtService = jwtServiceLocal;

    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_REJECT_ID } });
    await prisma.gitHubAccount.create({
      data: {
        id: GITHUB_ACCOUNT_REJECT_ID,
        githubUserId: 'gh-e2e-reject-user',
        githubLogin: 'e2ereject',
        accessToken: 'ghp_e2e_reject_token',
        scopes: 'repo user:email',
      },
    });

    await prisma.developer.deleteMany({ where: { email: 'dev-reject@test.com' } });
    const developer = await prisma.developer.create({
      data: {
        email: 'dev-reject@test.com',
        name: 'Dev Reject Teste',
        githubAccountId: GITHUB_ACCOUNT_REJECT_ID,
      },
    });
    developerId = developer.id;

    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_REJECT_ID } });
    const repository = await prisma.repository.create({
      data: {
        githubAccountId: GITHUB_ACCOUNT_REJECT_ID,
        name: 'repo-reject',
        fullName: 'owner/repo-reject',
        url: 'https://github.com/owner/repo-reject',
        owner: 'owner',
        private: false,
      },
    });

    await prisma.project.deleteMany({ where: { developerId } });
    const project = await prisma.project.create({
      data: {
        name: 'Projeto Reject',
        developerId,
        repositoryId: repository.id,
      },
    });
    projectId = project.id;

    // Outro desenvolvedor com seu próprio projeto (cenário NFR01)
    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_REJECT_OUT_ID } });
    await prisma.gitHubAccount.create({
      data: {
        id: GITHUB_ACCOUNT_REJECT_OUT_ID,
        githubUserId: 'gh-e2e-reject-out-user',
        githubLogin: 'e2erejectout',
        accessToken: 'ghp_e2e_reject_out_token',
        scopes: 'repo user:email',
      },
    });

    await prisma.developer.deleteMany({ where: { email: 'dev-reject-out@test.com' } });
    const otherDeveloper = await prisma.developer.create({
      data: {
        email: 'dev-reject-out@test.com',
        name: 'Dev Reject Outro Teste',
        githubAccountId: GITHUB_ACCOUNT_REJECT_OUT_ID,
      },
    });
    otherDeveloperId = otherDeveloper.id;

    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_REJECT_OUT_ID } });
    const otherRepository = await prisma.repository.create({
      data: {
        githubAccountId: GITHUB_ACCOUNT_REJECT_OUT_ID,
        name: 'repo-reject-out',
        fullName: 'owner/repo-reject-out',
        url: 'https://github.com/owner/repo-reject-out',
        owner: 'owner',
        private: false,
      },
    });

    await prisma.project.deleteMany({ where: { developerId: otherDeveloperId } });
    const otherProject = await prisma.project.create({
      data: {
        name: 'Projeto Reject Outro',
        developerId: otherDeveloperId,
        repositoryId: otherRepository.id,
      },
    });
    otherProjectId = otherProject.id;

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    try {
      await prisma.task.deleteMany({ where: {} });
    } catch {
      // ignore
    }
    try {
      await prisma.taskPlan.deleteMany({ where: {} });
    } catch {
      // ignore
    }
    try {
      await prisma.demand.deleteMany({ where: {} });
    } catch {
      // ignore
    }
    try {
      await prisma.project.deleteMany({ where: { developerId } });
    } catch {
      // ignore
    }
    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_REJECT_ID } });
    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_REJECT_ID } });
    await prisma.developer.deleteMany({ where: { email: 'dev-reject@test.com' } });
    try {
      await prisma.project.deleteMany({ where: { developerId: otherDeveloperId } });
    } catch {
      // ignore
    }
    await prisma.repository.deleteMany({ where: { githubAccountId: GITHUB_ACCOUNT_REJECT_OUT_ID } });
    await prisma.gitHubAccount.deleteMany({ where: { id: GITHUB_ACCOUNT_REJECT_OUT_ID } });
    await prisma.developer.deleteMany({ where: { email: 'dev-reject-out@test.com' } });
    await app.close();
  });

  it('deve rejeitar o plano → 200, plano Rejected com rejectionReason, demanda AwaitingNewPlan (CA4, RN03)', async () => {
    // Cria a demanda pertencente ao desenvolvedor autenticado
    await prisma.demand.create({
      data: {
        id: DEMAND_REJECT_ID,
        title: 'Demanda para rejeitar plano',
        description: 'Descrição da demanda para rejeitar plano.',
        type: 'feature',
        priority: 'high',
        projectId,
        status: 'AwaitingPlanApproval',
      },
    });

    // Plano Gerado com 2 tarefas em Pending
    await prisma.taskPlan.create({
      data: {
        id: PLAN_REJECT_ID,
        demandId: DEMAND_REJECT_ID,
        status: 'Generated',
      },
    });
    await prisma.task.create({
      data: {
        id: TASK_REJECT_1_ID,
        title: 'Tarefa 01 - Analisar requisitos',
        description: 'Analisar os requisitos.',
        demandId: DEMAND_REJECT_ID,
        planId: PLAN_REJECT_ID,
        status: 'Pending',
        order: 1,
      },
    });
    await prisma.task.create({
      data: {
        id: TASK_REJECT_2_ID,
        title: 'Tarefa 02 - Implementar funcionalidade',
        description: 'Implementar a funcionalidade.',
        demandId: DEMAND_REJECT_ID,
        planId: PLAN_REJECT_ID,
        status: 'Pending',
        order: 2,
      },
    });

    const response = await request(app.getHttpServer())
      .patch(`/plans/${PLAN_REJECT_ID}/reject`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ rejectionReason: 'Escopo insuficiente para continuar.' })
      .expect(200);

    const body = (response.body.data ?? response.body) as {
      plan: {
        id: string;
        demandId: string;
        status: string;
        rejectionReason?: string;
        rejectedAt?: string;
        tasks: Array<{
          id: string;
          status: string;
        }>;
      };
    };

    expect(body.plan).toBeDefined();
    expect(body.plan.id).toBe(PLAN_REJECT_ID);
    expect(body.plan.status).toBe('Rejected');
    expect(body.plan.rejectionReason).toBe('Escopo insuficiente para continuar.');
    expect(body.plan.rejectedAt).toBeDefined();
    expect(body.plan.tasks.length).toBe(2);
    // As tarefas continuam em Pending (não foram executadas nem alteradas)
    expect(body.plan.tasks.every((t) => t.status === 'Pending')).toBe(true);

    // A demanda deve ter passado para AwaitingNewPlan (não permanece AwaitingPlanApproval)
    const demandAfter = await prisma.demand.findUnique({ where: { id: DEMAND_REJECT_ID } });
    expect(demandAfter).not.toBeNull();
    expect(demandAfter!.status).toBe('AwaitingNewPlan');

    // O plano rejeitado permanece no banco (não foi sobrescrito)
    const planAfter = await prisma.taskPlan.findUnique({ where: { id: PLAN_REJECT_ID } });
    expect(planAfter).not.toBeNull();
    expect(planAfter!.status).toBe('Rejected');
    expect(planAfter!.rejectionReason).toBe('Escopo insuficiente para continuar.');
  });

  it('deve retornar 400 quando o motivo da rejeição não é informado (RN02)', async () => {
    await request(app.getHttpServer())
      .patch(`/plans/${PLAN_REJECT_ID}/reject`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({})
      .expect(400);
  });

  it('deve retornar 401 quando PATCH /plans/:id/reject é chamado sem token (ID9)', async () => {
    await request(app.getHttpServer())
      .patch(`/plans/${PLAN_REJECT_ID}/reject`)
      .expect(401);
  });

  it('deve retornar 404 quando o plano não existe', async () => {
    const naoExiste = '00000000-0000-0000-0000-000000000999';
    await request(app.getHttpServer())
      .patch(`/plans/${naoExiste}/reject`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ rejectionReason: 'Motivo qualquer.' })
      .expect(404);
  });

  it('deve retornar 403 quando o plano pertence a outro desenvolvedor (NFR01)', async () => {
    // Cria demanda própria do outro desenvolvedor
    const otherDemand = await prisma.demand.create({
      data: {
        title: 'Demanda de outro dev para rejeitar',
        description: 'Descrição da demanda alheia.',
        type: 'feature',
        priority: 'high',
        projectId: otherProjectId,
        status: 'AwaitingPlanApproval',
      },
    });

    const otherPlan = await prisma.taskPlan.create({
      data: {
        demandId: otherDemand.id,
        status: 'Generated',
      },
    });

    // O desenvolvedor autenticado (não dono) tenta rejeitar o plano → 403 (NFR01)
    await request(app.getHttpServer())
      .patch(`/plans/${otherPlan.id}/reject`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ rejectionReason: 'Não é meu plano.' })
      .expect(403);

    // Limpeza dos recursos criados neste teste
    await prisma.task.deleteMany({ where: { demandId: otherDemand.id } });
    await prisma.taskPlan.deleteMany({ where: { demandId: otherDemand.id } });
    await prisma.demand.delete({ where: { id: otherDemand.id } });
  });

  it('deve retornar 400 quando o plano já não está em status Generated', async () => {
    // Cria um plano já aprovado para o desenvolvedor autenticado
    const demandAlreadyApproved = await prisma.demand.create({
      data: {
        title: 'Demanda plano já aprovado',
        description: 'Descrição.',
        type: 'feature',
        priority: 'high',
        projectId,
        status: 'PlanApproved',
      },
    });

    const planAlreadyApproved = await prisma.taskPlan.create({
      data: {
        demandId: demandAlreadyApproved.id,
        status: 'Approved',
      },
    });

    // Não é possível rejeitar um plano que já não está em Generated → 400
    await request(app.getHttpServer())
      .patch(`/plans/${planAlreadyApproved.id}/reject`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ rejectionReason: 'Tentativa tardia.' })
      .expect(400);

    // Limpeza
    await prisma.task.deleteMany({ where: { demandId: demandAlreadyApproved.id } });
    await prisma.taskPlan.deleteMany({ where: { demandId: demandAlreadyApproved.id } });
    await prisma.demand.delete({ where: { id: demandAlreadyApproved.id } });
  });
});
