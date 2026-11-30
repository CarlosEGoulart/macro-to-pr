import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { AppModule } from '../src/app.module.js';
import request from 'supertest';
import { JwtModule } from '@nestjs/jwt';
import { vi } from 'vitest';

// Variáveis de ambiente exigidas para bootar a AppModule (JwtStrategy + PrismaClient)
process.env.JWT_SECRET = 'test-secret-123456';
process.env.DATABASE_URL =
  'postgresql://app:app@localhost:5432/appdb?schema=public';

describe('Credits (e2e) - POST /credit-orders', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;
  let developerId: string;
  let packageId: string;

  const GITHUB_ACCOUNT_ID = '00000000-0000-0000-0000-000000000400';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        AppModule,
        JwtModule.register({ secret: process.env.JWT_SECRET }),
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = moduleFixture.get(PrismaService);
    await app.init();

    jwtService = moduleFixture.get(JwtService);

    // Limpeza completa das tabelas de crédito (ordem respeitando FKs)
    await prisma.$transaction(async (tx) => {
      await tx.creditOrder.deleteMany({});
      await tx.creditPackage.deleteMany({});
      await tx.developer.deleteMany({});
      await tx.gitHubAccount.deleteMany({});
    });

    await prisma.gitHubAccount.create({
      data: {
        id: GITHUB_ACCOUNT_ID,
        githubUserId: 'gh-e2e-credit-user',
        githubLogin: 'e2ecredit',
        accessToken: 'ghp_e2e_credit_token',
        scopes: 'repo user:email',
      },
    });

    const developer = await prisma.developer.create({
      data: {
        email: 'dev-credit@test.com',
        name: 'Dev Credit Teste',
        githubAccountId: GITHUB_ACCOUNT_ID,
      },
    });
    developerId = developer.id;

    const creditPackage = await prisma.creditPackage.create({
      data: {
        name: 'Pacote Starter',
        creditsAmount: 100,
        priceCents: 4990,
        active: true,
        sortOrder: 1,
      },
    });
    packageId = creditPackage.id;

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    await prisma.$transaction(async (tx) => {
      await tx.creditOrder.deleteMany({});
      await tx.creditPackage.deleteMany({});
      await tx.developer.deleteMany({});
      await tx.gitHubAccount.deleteMany({});
    });
    await app.close();
  });

  it('deve criar um Pedido de créditos em Aguardando pagamento, copiando créditos e preço do pacote, sem alterar o saldo (CA1 + CA5)', async () => {
    const ordersBefore = await prisma.creditOrder.count();

    const response = await request(app.getHttpServer())
      .post('/credit-orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ packageId })
      .expect(201);

    const body = (response.body.data ?? response.body) as {
      id: string;
      developerId: string;
      packageId: string;
      creditsAmount: number;
      priceCents: number;
      status: string;
      createdAt: string;
    };

    expect(body.id).toBeDefined();
    expect(typeof body.id).toBe('string');
    expect(body.developerId).toBe(developerId);
    expect(body.packageId).toBe(packageId);
    // Créditos e preço copiados do pacote (foto do preço)
    expect(body.creditsAmount).toBe(100);
    expect(body.priceCents).toBe(4990);
    // Status Aguardando pagamento
    expect(body.status).toBe('AwaitingPayment');
    expect(body.createdAt).toBeDefined();

    // Um novo pedido foi criado
    const ordersAfter = await prisma.creditOrder.count();
    expect(ordersAfter).toBe(ordersBefore + 1);

    // Saldo inalterado: nenhum CreditMovement foi criado (não há tabela de
    // movimentação de crédito nesta issue; o pedido não gera efeito colateral
    // no saldo — créditos só são liberados após confirmação de pagamento, US12)
    const orderInDb = await prisma.creditOrder.findUnique({
      where: { id: body.id },
      include: { package: true },
    });
    expect(orderInDb).not.toBeNull();
    expect(orderInDb!.status).toBe('AwaitingPayment');
    expect(orderInDb!.creditsAmount).toBe(100);
    expect(orderInDb!.priceCents).toBe(4990);
    // Não há pagamento repetido automaticamente: o pedido permanece aguardando
    expect(orderInDb!.paidAt).toBeNull();
  });

  it('deve retornar 404 ao tentar acessar um Pedido de outro desenvolvedor (CA4)', async () => {
    // Pacote próprio para evitar conflito com a regra de borda (um pedido
    // "Aguardando pagamento" por desenvolvedor + pacote, já criado no teste CA1).
    const pacote = await prisma.creditPackage.create({
      data: {
        name: 'Pacote Isolamento CA4',
        creditsAmount: 50,
        priceCents: 2990,
        active: true,
        sortOrder: 99,
      },
    });

    // Outro desenvolvedor, com conta GitHub própria (githubAccountId é único)
    const outroGitHubAccountId = '00000000-0000-0000-0000-000000000401';
    await prisma.gitHubAccount.create({
      data: {
        id: outroGitHubAccountId,
        githubUserId: 'gh-e2e-credit-user-2',
        githubLogin: 'e2ecredit2',
        accessToken: 'ghp_e2e_credit_token2',
        scopes: 'repo user:email',
      },
    });
    const outroDeveloper = await prisma.developer.create({
      data: {
        email: 'dev-other@test.com',
        name: 'Dev Outro Teste',
        githubAccountId: outroGitHubAccountId,
      },
    });
    const outroAccessToken = await jwtService.signAsync({
      userId: outroDeveloper.id,
      email: outroDeveloper.email,
    });

    // Cria um Pedido como o desenvolvedor autenticado (developerId do token)
    const createResponse = await request(app.getHttpServer())
      .post('/credit-orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ packageId: pacote.id })
      .expect(201);
    const orderId = (createResponse.body.data ?? createResponse.body).id;

    // O outro desenvolvedor tenta acessar o mesmo Pedido -> deve ser impedido
    await request(app.getHttpServer())
      .get(`/credit-orders/${orderId}`)
      .set('Authorization', `Bearer ${outroAccessToken}`)
      .expect(404);
  });

  it('deve retornar 401 quando POST /credit-orders é chamado sem token', async () => {
    await request(app.getHttpServer())
      .post('/credit-orders')
      .send({ packageId })
      .expect(401);
  });
});
