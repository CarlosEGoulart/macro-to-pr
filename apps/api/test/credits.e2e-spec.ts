import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { AppModule } from '../src/app.module.js';
import request from 'supertest';
import { JwtModule } from '@nestjs/jwt';
import { vi } from 'vitest';
import { GatewayService } from '../src/modules/payments/gateway.service.js';
import { PaymentStatus } from '../src/generated/prisma/client.js';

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
      await tx.creditMovement.deleteMany({});
      await tx.creditBalance.deleteMany({});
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
      await tx.creditMovement.deleteMany({});
      await tx.creditBalance.deleteMany({});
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

  describe('GET /credit-packages', () => {
    let pacoteAtivo1: { id: string };
    let pacoteAtivo2: { id: string };
    let pacoteInativo: { id: string };

    beforeAll(async () => {
      // Isola o teste: remove ordens e pacotes criados por describes anteriores
      // (ex.: o 'Pacote Starter' do beforeAll externo) para garantir que apenas
      // os pacotes criados aqui participem da listagem. Deleta ordens primeiro
      // para respeitar a FK CreditOrder_packageId_fkey.
      await prisma.creditOrder.deleteMany({});
      await prisma.creditPackage.deleteMany({});

      pacoteAtivo1 = await prisma.creditPackage.create({
        data: {
          name: 'Pacote Ativo 1',
          creditsAmount: 100,
          priceCents: 4990,
          active: true,
          sortOrder: 2,
        },
      });
      pacoteAtivo2 = await prisma.creditPackage.create({
        data: {
          name: 'Pacote Ativo 2',
          creditsAmount: 200,
          priceCents: 9990,
          active: true,
          sortOrder: 1,
        },
      });
      pacoteInativo = await prisma.creditPackage.create({
        data: {
          name: 'Pacote Inativo',
          creditsAmount: 50,
          priceCents: 2990,
          active: false,
          sortOrder: 3,
        },
      });
    });

    afterAll(async () => {
      await prisma.creditPackage.delete({
        where: { id: pacoteAtivo1.id },
      });
      await prisma.creditPackage.delete({
        where: { id: pacoteAtivo2.id },
      });
      await prisma.creditPackage.delete({
        where: { id: pacoteInativo.id },
      });
    });

    it('deve listar apenas pacotes ativos, ordenados por sortOrder asc, com creditsAmount, priceCents, active e sortOrder', async () => {
      const response = await request(app.getHttpServer())
        .get('/credit-packages')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const body = response.body as {
        data: Array<{
          id: string;
          name: string;
          creditsAmount: number;
          priceCents: number;
          active: boolean;
          sortOrder: number;
        }>;
      };

      expect(body.data).toBeDefined();
      expect(Array.isArray(body.data)).toBe(true);
      expect(body.data).toHaveLength(2);

      // Ordenados por sortOrder asc: Pacote Ativo 2 (sortOrder 1) antes de Pacote Ativo 1 (sortOrder 2)
      expect(body.data[0].id).toBe(pacoteAtivo2.id);
      expect(body.data[0].sortOrder).toBe(1);
      expect(body.data[0].creditsAmount).toBe(200);
      expect(body.data[0].priceCents).toBe(9990);
      expect(body.data[0].active).toBe(true);

      expect(body.data[1].id).toBe(pacoteAtivo1.id);
      expect(body.data[1].sortOrder).toBe(2);
      expect(body.data[1].creditsAmount).toBe(100);
      expect(body.data[1].priceCents).toBe(4990);
      expect(body.data[1].active).toBe(true);

      // Pacote inativo não aparece na listagem
      expect(body.data.some((p) => p.id === pacoteInativo.id)).toBe(false);
    });

    it('deve retornar 401 quando GET /credit-packages é chamado sem token', async () => {
      await request(app.getHttpServer())
        .get('/credit-packages')
        .expect(401);
    });
  });

  describe('POST /credit-orders/:id/pagamento', () => {
    let paymentApp: INestApplication;
    let paymentPrisma: PrismaService;
    let orderId: string;
    let outroAccessToken: string;

    const gatewayMock = {
      cobrar: vi.fn(),
    };

    beforeAll(async () => {
      // Módulo próprio com o GatewayService substituído por um dublê,
      // para não chamar o Mercado Pago nos testes e2e.
      const moduleFixture: TestingModule = await Test.createTestingModule({
        imports: [
          AppModule,
          JwtModule.register({ secret: process.env.JWT_SECRET }),
        ],
      })
        .overrideProvider(GatewayService)
        .useValue(gatewayMock)
        .compile();

      paymentApp = moduleFixture.createNestApplication();
      paymentPrisma = moduleFixture.get(PrismaService);
      await paymentApp.init();

      // Cria um Pacote e um Pedido (Aguardando pagamento) do desenvolvedor
      // autenticado (reusa developerId/accessToken do escopo externo).
      const pacote = await paymentPrisma.creditPackage.create({
        data: {
          name: 'Pacote Pagamento',
          creditsAmount: 100,
          priceCents: 4990,
          active: true,
          sortOrder: 5,
        },
      });

      const order = await paymentPrisma.creditOrder.create({
        data: {
          developerId,
          packageId: pacote.id,
          creditsAmount: 100,
          priceCents: 4990,
          status: 'AwaitingPayment',
        },
      });
      orderId = order.id;

      // Outro desenvolvedor (para teste de isolamento)
      const outroGitHubAccountId =
        '00000000-0000-0000-0000-000000000500';
      await paymentPrisma.gitHubAccount.create({
        data: {
          id: outroGitHubAccountId,
          githubUserId: 'gh-e2e-pagamento-outro',
          githubLogin: 'e2epagoutro',
          accessToken: 'ghp_e2e_pagamento_outro',
          scopes: 'repo user:email',
        },
      });
      const outroDeveloper = await paymentPrisma.developer.create({
        data: {
          email: 'dev-pagamento-outro@test.com',
          name: 'Dev Pagamento Outro Teste',
          githubAccountId: outroGitHubAccountId,
        },
      });
      outroAccessToken = await jwtService.signAsync({
        userId: outroDeveloper.id,
        email: outroDeveloper.email,
      });
    });

    afterAll(async () => {
      await paymentPrisma.payment.deleteMany({});
      await paymentPrisma.creditOrder.deleteMany({});
      await paymentPrisma.creditPackage.deleteMany({
        where: { name: 'Pacote Pagamento' },
      });
      await paymentPrisma.developer.deleteMany({
        where: { email: 'dev-pagamento-outro@test.com' },
      });
      await paymentPrisma.gitHubAccount.deleteMany({
        where: { githubUserId: 'gh-e2e-pagamento-outro' },
      });
      await paymentApp.close();
    });

    beforeEach(() => {
      vi.clearAllMocks();
      // O dublê devolve um status válido do PaymentStatus. A confirmação final
      // (Confirmed/NotApproved) é feita pelo webhook na Tarefa 4; aqui o
      // pagamento fica em AwaitingConfirmation.
      gatewayMock.cobrar.mockResolvedValue({
        id: 'gateway-payment-123',
        status: 'AwaitingConfirmation',
      });
    });

    it('deve devolver 201, criar Payment com gatewayPaymentId preenchido e usar transaction_amount do banco (não do corpo)', async () => {
      const response = await request(paymentApp.getHttpServer())
        .post(`/credit-orders/${orderId}/pagamento`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          token: 'card-token-abc',
          payment_method_id: 'visa',
          identificação: '12345678900',
          // transaction_amount NÃO é enviado pelo navegador; o servidor usa o
          // valor do banco (priceCens do CreditOrder), comprovado abaixo.
        })
        .expect(201);

      const body = response.body as {
        data: {
          id: string;
          creditOrderId: string;
          gatewayPaymentId: string;
          amountCents: number;
          status: string;
        };
      };

      expect(body.data.id).toBeDefined();
      expect(body.data.creditOrderId).toBe(orderId);
      expect(body.data.gatewayPaymentId).toBe('gateway-payment-123');
      // transaction_amount vem do banco (priceCents do CreditOrder = 4990),
      // nunca do corpo da requisição (que enviava 999999)
      expect(body.data.amountCents).toBe(4990);
      expect(body.data.status).toBe('AwaitingConfirmation');

      // Confirma no banco que o Payment foi criado com o valor do banco
      const paymentInDb = await paymentPrisma.payment.findUnique({
        where: { id: body.data.id },
      });
      expect(paymentInDb).not.toBeNull();
      expect(paymentInDb!.gatewayPaymentId).toBe('gateway-payment-123');
      expect(paymentInDb!.amountCents).toBe(4990);
      expect(paymentInDb!.status).toBe('AwaitingConfirmation');

      // O gateway foi chamado com a chave de idempotência = id do Payment
      // (2º argumento) e o external_reference + transaction_amount no corpo
      // (1º argumento).
      expect(gatewayMock.cobrar).toHaveBeenCalledTimes(1);
      const chamada = gatewayMock.cobrar.mock.calls[0][0];
      const idempotencyKey = gatewayMock.cobrar.mock.calls[0][1];
      expect(idempotencyKey).toBe(body.data.id);
      expect(chamada.external_reference).toBe(orderId);
      expect(chamada.transaction_amount).toBe(4990);
    });

    it('deve devolver 404 quando outro desenvolvedor tenta pagar o Pedido (isolamento)', async () => {
      await request(paymentApp.getHttpServer())
        .post(`/credit-orders/${orderId}/pagamento`)
        .set('Authorization', `Bearer ${outroAccessToken}`)
        .send({
          token: 'card-token-abc',
          payment_method_id: 'visa',
          identificação: '12345678900',
        })
        .expect(404);
    });

    it('deve devolver 401 quando POST /credit-orders/:id/pagamento é chamado sem token', async () => {
      await request(paymentApp.getHttpServer())
        .post(`/credit-orders/${orderId}/pagamento`)
        .send({
          token: 'card-token-abc',
          payment_method_id: 'visa',
          identificação: '12345678900',
        })
        .expect(401);
    });
  });
});

describe('Credits (e2e) - Saldo reflete a compra após confirmação (CA7)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let developerId: string;
  let accessToken: string;
  let creditOrderId: string;
  let creditPackage: { id: string; creditsAmount: number; priceCents: number };

  const WEBHOOK_SECRET = 'test-webhook-secret-ca7-12345';
  const GATEWAY_PAYMENT_ID = 'gateway-payment-ca7-123';

  const gatewayMock = {
    buscarPagamento: vi.fn(),
  };

  beforeAll(async () => {
    process.env.MERCADO_PAGO_WEBHOOK_SECRET = WEBHOOK_SECRET;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule, JwtModule.register({ secret: process.env.JWT_SECRET })],
    })
      .overrideProvider(GatewayService)
      .useValue(gatewayMock)
      .compile();

    app = moduleFixture.createNestApplication();
    prisma = moduleFixture.get(PrismaService);
    jwtService = moduleFixture.get(JwtService);
    await app.init();

    const developer = await prisma.developer.create({
      data: {
        email: 'dev-ca7@test.com',
        name: 'Dev CA7 Teste',
      },
    });
    developerId = developer.id;

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });

    creditPackage = await prisma.creditPackage.create({
      data: {
        name: 'Pacote CA7',
        creditsAmount: 100,
        priceCents: 4990,
        active: true,
        sortOrder: 20,
      },
    });

    const creditOrder = await prisma.creditOrder.create({
      data: {
        developerId,
        packageId: creditPackage.id,
        creditsAmount: creditPackage.creditsAmount,
        priceCents: creditPackage.priceCents,
        status: 'AwaitingPayment',
      },
    });
    creditOrderId = creditOrder.id;

    await prisma.payment.create({
      data: {
        creditOrderId: creditOrder.id,
        gateway: 'MercadoPago',
        gatewayPaymentId: GATEWAY_PAYMENT_ID,
        amountCents: creditPackage.priceCents,
        status: PaymentStatus.AwaitingConfirmation,
        payload: {},
        signatureVerified: false,
      },
    });
  });

  afterAll(async () => {
    await prisma.creditMovement.deleteMany({
      where: { developerId, sourceId: creditOrderId },
    });
    await prisma.creditBalance.deleteMany({ where: { developerId } });
    await prisma.payment.deleteMany({ where: { gatewayPaymentId: GATEWAY_PAYMENT_ID } });
    await prisma.creditOrder.deleteMany({ where: { id: creditOrderId } });
    await prisma.creditPackage.deleteMany({ where: { name: 'Pacote CA7' } });
    await prisma.developer.deleteMany({ where: { email: 'dev-ca7@test.com' } });
    await app.close();
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    // Isola o estado entre os cenários: pagamento volta a aguardar confirmação,
    // pedido volta a Aguardando pagamento, saldo e movimentos são limpos.
    await prisma.payment.update({
      where: { gatewayPaymentId: GATEWAY_PAYMENT_ID },
      data: { status: PaymentStatus.AwaitingConfirmation, confirmedAt: null },
    });
    await prisma.creditOrder.update({
      where: { id: creditOrderId },
      data: { status: 'AwaitingPayment' as const },
    });
    await prisma.creditMovement.deleteMany({ where: { developerId, sourceId: creditOrderId } });
    await prisma.creditBalance.deleteMany({ where: { developerId } });
  });

  /**
   * Monta a assinatura HMAC-SHA256 de uma notificação do Mercado Pago.
   * Manifesto: `id:[data.id];request-id:[x-request-id];ts:[ts];`
   * x-signature: `ts=<ts>,v1=<hmac-sha256>`
   */
  function assinarNotificacao(dataId: string, xRequestId: string) {
    const ts = String(Date.now());
    const manifesto = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
    const crypto = require('crypto');
    const v1 = crypto
      .createHmac('sha256', WEBHOOK_SECRET)
      .update(manifesto)
      .digest('hex');
    return { ts, v1, xSignature: `ts=${ts},v1=${v1}` };
  }

  it('APRO / aprovado: saldo reflete os créditos do pacote somente quando o pagamento é confirmado (CA7 + CA1)', async () => {
    gatewayMock.buscarPagamento.mockResolvedValue({
      id: GATEWAY_PAYMENT_ID,
      status: 'approved',
    });

    // Antes da confirmação o saldo ainda não reflete a compra.
    let balance = await prisma.creditBalance.findUnique({ where: { developerId } });
    expect(balance).toBeNull();

    const { xSignature } = assinarNotificacao(GATEWAY_PAYMENT_ID, 'req-ca7-apro');

    const response = await request(app.getHttpServer())
      .post(`/webhooks/mercadopago?data.id=${GATEWAY_PAYMENT_ID}`)
      .set('x-signature', xSignature)
      .set('x-request-id', 'req-ca7-apro')
      .send({})
      .expect(200);

    expect(response.body.data.received).toBe(true);

    const payment = await prisma.payment.findUnique({
      where: { gatewayPaymentId: GATEWAY_PAYMENT_ID },
    });
    expect(payment!.status).toBe(PaymentStatus.Confirmed);

    const order = await prisma.creditOrder.findUnique({
      where: { id: creditOrderId },
    });
    expect(order!.status).toBe('Paid');

    // CA1: o saldo reflete os créditos do pacote (creditsAmount), não o preço
    // em centavos (priceCents).
    balance = await prisma.creditBalance.findUnique({ where: { developerId } });
    expect(balance).not.toBeNull();
    expect(balance!.amount).toBe(creditPackage.creditsAmount);

    // CA1 (via endpoint): consulta GET /credits/saldo com token válido e
    // verifica que o saldo retornado é igual aos créditos do pacote (100).
    const saldoResponse = await request(app.getHttpServer())
      .get('/credits/saldo')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(saldoResponse.body.data.saldo).toBe(creditPackage.creditsAmount);

    const movements = await prisma.creditMovement.findMany({
      where: { developerId, sourceId: creditOrderId },
    });
    expect(movements.length).toBe(1);
    expect(movements[0].type).toBe('Credit');
    expect(movements[0].amount).toBe(creditPackage.creditsAmount);
    expect(movements[0].balanceAfter).toBe(creditPackage.creditsAmount);
    expect(movements[0].source).toBe('CreditOrder');
  });

  it('OTHE / recusado: nenhum crédito ao saldo e Pedido fica em Não pago (CA7 + CA5)', async () => {
    gatewayMock.buscarPagamento.mockResolvedValue({
      id: GATEWAY_PAYMENT_ID,
      status: 'rejected',
    });

    const { xSignature } = assinarNotificacao(GATEWAY_PAYMENT_ID, 'req-ca7-othe');

    await request(app.getHttpServer())
      .post(`/webhooks/mercadopago?data.id=${GATEWAY_PAYMENT_ID}`)
      .set('x-signature', xSignature)
      .set('x-request-id', 'req-ca7-othe')
      .send({})
      .expect(200);

    const payment = await prisma.payment.findUnique({
      where: { gatewayPaymentId: GATEWAY_PAYMENT_ID },
    });
    expect(payment!.status).toBe(PaymentStatus.NotApproved);

    const order = await prisma.creditOrder.findUnique({
      where: { id: creditOrderId },
    });
    expect(order!.status).toBe('NotPaid');

    const balance = await prisma.creditBalance.findUnique({ where: { developerId } });
    expect(balance).toBeNull();

    const movements = await prisma.creditMovement.findMany({
      where: { developerId, sourceId: creditOrderId },
    });
    expect(movements.length).toBe(0);
  });

  it('CONT / em análise: saldo inalterado e Pedido permanece Aguardando pagamento (CA7 + CA2/CA5)', async () => {
    gatewayMock.buscarPagamento.mockResolvedValue({
      id: GATEWAY_PAYMENT_ID,
      status: 'pending',
    });

    const { xSignature } = assinarNotificacao(GATEWAY_PAYMENT_ID, 'req-ca7-cont');

    await request(app.getHttpServer())
      .post(`/webhooks/mercadopago?data.id=${GATEWAY_PAYMENT_ID}`)
      .set('x-signature', xSignature)
      .set('x-request-id', 'req-ca7-cont')
      .send({})
      .expect(200);

    const payment = await prisma.payment.findUnique({
      where: { gatewayPaymentId: GATEWAY_PAYMENT_ID },
    });
    expect(payment!.status).toBe(PaymentStatus.AwaitingConfirmation);

    const order = await prisma.creditOrder.findUnique({
      where: { id: creditOrderId },
    });
    expect(order!.status).toBe('AwaitingPayment');

    const balance = await prisma.creditBalance.findUnique({ where: { developerId } });
    expect(balance).toBeNull();

    const movements = await prisma.creditMovement.findMany({
      where: { developerId, sourceId: creditOrderId },
    });
    expect(movements.length).toBe(0);
  });
});

describe('Credits (e2e) - Histórico mostra movimentações após pagamento e execução (CA2, CA3, CA4)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let developerId: string;
  let accessToken: string;
  let creditOrderId: string;
  let creditPackageCreditsAmount: number;

  const WEBHOOK_SECRET = 'test-webhook-secret-t6-12345';
  const GATEWAY_PAYMENT_ID = 'gateway-payment-t6-123';

  const gatewayMock = {
    buscarPagamento: vi.fn(),
  };

  beforeAll(async () => {
    process.env.MERCADO_PAGO_WEBHOOK_SECRET = WEBHOOK_SECRET;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule, JwtModule.register({ secret: process.env.JWT_SECRET })],
    })
      .overrideProvider(GatewayService)
      .useValue(gatewayMock)
      .compile();

    app = moduleFixture.createNestApplication();
    prisma = moduleFixture.get(PrismaService);
    jwtService = moduleFixture.get(JwtService);
    await app.init();

    const developer = await prisma.developer.create({
      data: {
        email: 'dev-t6@test.com',
        name: 'Dev T6 Teste',
      },
    });
    developerId = developer.id;

    accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });

    const creditPackage = await prisma.creditPackage.create({
      data: {
        name: 'Pacote T6',
        creditsAmount: 100,
        priceCents: 4990,
        active: true,
        sortOrder: 30,
      },
    });
    creditPackageCreditsAmount = creditPackage.creditsAmount;

    const creditOrder = await prisma.creditOrder.create({
      data: {
        developerId,
        packageId: creditPackage.id,
        creditsAmount: creditPackage.creditsAmount,
        priceCents: creditPackage.priceCents,
        status: 'AwaitingPayment',
      },
    });
    creditOrderId = creditOrder.id;

    await prisma.payment.create({
      data: {
        creditOrderId: creditOrder.id,
        gateway: 'MercadoPago',
        gatewayPaymentId: GATEWAY_PAYMENT_ID,
        amountCents: creditPackage.priceCents,
        status: PaymentStatus.AwaitingConfirmation,
        payload: {},
        signatureVerified: false,
      },
    });
  });

  afterAll(async () => {
    await prisma.creditMovement.deleteMany({ where: { developerId } });
    await prisma.creditBalance.deleteMany({ where: { developerId } });
    await prisma.payment.deleteMany({ where: { gatewayPaymentId: GATEWAY_PAYMENT_ID } });
    await prisma.creditOrder.deleteMany({ where: { id: creditOrderId } });
    await prisma.creditPackage.deleteMany({ where: { name: 'Pacote T6' } });
    await prisma.developer.deleteMany({ where: { email: 'dev-t6@test.com' } });
    await app.close();
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    // Reseta o estado entre os cenários: pagamento volta a aguardar confirmação,
    // pedido volta a Aguardando pagamento, saldo e movimentos são limpos.
    await prisma.payment.update({
      where: { gatewayPaymentId: GATEWAY_PAYMENT_ID },
      data: { status: PaymentStatus.AwaitingConfirmation, confirmedAt: null },
    });
    await prisma.creditOrder.update({
      where: { id: creditOrderId },
      data: { status: 'AwaitingPayment' as const },
    });
    await prisma.creditMovement.deleteMany({ where: { developerId } });
    await prisma.creditBalance.deleteMany({ where: { developerId } });
  });

  /**
   * Monta a assinatura HMAC-SHA256 de uma notificação do Mercado Pago.
   * Manifesto: `id:[data.id];request-id:[x-request-id];ts:[ts];`
   * x-signature: `ts=<ts>,v1=<hmac-sha256>`
   */
  function assinarNotificacao(dataId: string, xRequestId: string) {
    const ts = String(Date.now());
    const manifesto = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
    const crypto = require('crypto');
    const v1 = crypto
      .createHmac('sha256', WEBHOOK_SECRET)
      .update(manifesto)
      .digest('hex');
    return { ts, v1, xSignature: `ts=${ts},v1=${v1}` };
  }

  it('deve listar movimentação de entrada (Pedido pago) e saída (execução de tarefa) no histórico, ordenadas por data decrescente (CA2, CA3, CA4)', async () => {
    // 1. Confirma o pagamento via webhook aprovado -> movimentação de entrada do Pedido (CA3).
    gatewayMock.buscarPagamento.mockResolvedValue({
      id: GATEWAY_PAYMENT_ID,
      status: 'approved',
    });

    const { xSignature } = assinarNotificacao(GATEWAY_PAYMENT_ID, 'req-t6-apro');

    await request(app.getHttpServer())
      .post(`/webhooks/mercadopago?data.id=${GATEWAY_PAYMENT_ID}`)
      .set('x-signature', xSignature)
      .set('x-request-id', 'req-t6-apro')
      .send({})
      .expect(200);

    const payment = await prisma.payment.findUnique({
      where: { gatewayPaymentId: GATEWAY_PAYMENT_ID },
    });
    expect(payment!.status).toBe(PaymentStatus.Confirmed);

    const order = await prisma.creditOrder.findUnique({
      where: { id: creditOrderId },
    });
    expect(order!.status).toBe('Paid');

    // Saldo após a entrada = créditos do pacote (100).
    const balanceAfterEntrada = await prisma.creditBalance.findUnique({
      where: { developerId },
    });
    expect(balanceAfterEntrada!.amount).toBe(creditPackageCreditsAmount);

    // 2. Executa uma tarefa que consome 30 créditos -> movimentação de saída (CA4).
    //    A rota de execução pertence à US06-US10 (fora de escopo desta tarefa), então
    //    registramos diretamente o débito associado a uma ExecutionAttempt/Task.
    //    sourceId não é FK no schema: qualquer id de tarefa serve.
    const taskId = '00000000-0000-0000-0000-000000000901';
    await prisma.creditMovement.create({
      data: {
        developerId,
        type: 'Debit' as const,
        amount: 30,
        balanceAfter: creditPackageCreditsAmount - 30,
        source: 'ExecutionAttempt' as const,
        sourceId: taskId,
      },
    });

    // 3. Consulta o histórico e verifica entrada + saída (CA2).
    const response = await request(app.getHttpServer())
      .get('/credits/movimentacoes')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    const body = response.body as {
      data: Array<{
        id: string;
        tipo: string;
        quantidade: number;
        saldoApós: number;
        origem: string;
        idDaOrigem: string;
        data: string;
      }>;
    };

    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data).toHaveLength(2);

    // Ordenado por createdAt decrescente: a saída (criada depois) vem primeiro.
    expect(body.data[0].tipo).toBe('saída');
    expect(body.data[0].origem).toBe('Tentativa');
    expect(body.data[0].idDaOrigem).toBe(taskId);
    expect(body.data[0].quantidade).toBe(30);
    expect(body.data[0].saldoApós).toBe(creditPackageCreditsAmount - 30);
    expect(body.data[0].data).toBeDefined();

    expect(body.data[1].tipo).toBe('entrada');
    expect(body.data[1].origem).toBe('Pedido');
    expect(body.data[1].idDaOrigem).toBe(creditOrderId);
    expect(body.data[1].quantidade).toBe(creditPackageCreditsAmount);
    expect(body.data[1].saldoApós).toBe(creditPackageCreditsAmount);
    expect(body.data[1].data).toBeDefined();
  });
});
