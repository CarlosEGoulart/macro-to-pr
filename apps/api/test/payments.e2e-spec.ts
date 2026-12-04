import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { AppModule } from '../src/app.module.js';
import { JwtModule } from '@nestjs/jwt';
import request from 'supertest';
import { vi } from 'vitest';
import { GatewayService } from '../src/modules/payments/gateway.service.js';
import { PaymentStatus } from '../src/generated/prisma/client.js';

// Variáveis de ambiente exigidas para bootar a AppModule (PrismaClient + JwtStrategy)
process.env.JWT_SECRET = 'test-secret-123456';
process.env.DATABASE_URL =
  'postgresql://app:app@localhost:5432/appdb?schema=public';
// Public Key de teste do gateway (nunca vem do repositório; injetada via env)
process.env.MERCADO_PAGO_PUBLIC_KEY = 'TEST-PUBLIC-KEY-12345';
// Segredo de assinatura do webhook (usado nos testes de HMAC-SHA256)
process.env.MERCADO_PAGO_WEBHOOK_SECRET = 'test-webhook-secret-12345';

describe('Payments (e2e) - GET /pagamentos/configuracao', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule, JwtModule.register({ secret: process.env.JWT_SECRET })],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = moduleFixture.get(PrismaService);
    await app.init();

    jwtService = moduleFixture.get(JwtService);

    // Desenvolvedor autenticado para gerar o token válido
    const developer = await prisma.developer.create({
      data: {
        email: 'dev-pagamento@test.com',
        name: 'Dev Pagamento Teste',
      },
    });

    accessToken = await jwtService.signAsync({
      userId: developer.id,
      email: developer.email,
    });
  });

  afterAll(async () => {
    await prisma.developer.deleteMany({
      where: { email: 'dev-pagamento@test.com' },
    });
    await app.close();
  });

  it('deve devolver 200 com publicKey não vazia quando chamado com token válido', async () => {
    const response = await request(app.getHttpServer())
      .get('/pagamentos/configuracao')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    const body = response.body as {
      data: { publicKey: string };
    };

    expect(body.data).toBeDefined();
    expect(typeof body.data.publicKey).toBe('string');
    expect(body.data.publicKey.length).toBeGreaterThan(0);
    expect(body.data.publicKey).toBe(process.env.MERCADO_PAGO_PUBLIC_KEY);
  });

  it('deve devolver 401 quando GET /pagamentos/configuracao é chamado sem token', async () => {
    await request(app.getHttpServer())
      .get('/pagamentos/configuracao')
      .expect(401);
  });
});

describe('Payments (e2e) - POST /webhooks/mercadopago', () => {
  let webhookApp: INestApplication;
  let webhookPrisma: PrismaService;
  let jwtService: JwtService;
  let _accessToken: string;
  let developerId: string;
  let creditOrderId: string;
  let creditPackage: any;

  const WEBHOOK_SECRET = 'test-webhook-secret-12345';
  const GATEWAY_PAYMENT_ID = 'gateway-payment-webhook-123';

  const gatewayMock = {
    buscarPagamento: vi.fn(),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        AppModule,
        JwtModule.register({ secret: process.env.JWT_SECRET }),
      ],
    })
      .overrideProvider(GatewayService)
      .useValue(gatewayMock)
      .compile();

    webhookApp = moduleFixture.createNestApplication();
    webhookPrisma = moduleFixture.get(PrismaService);
    await webhookApp.init();

    jwtService = moduleFixture.get(JwtService);

    // Desenvolvedor autenticado (o webhook é público, mas precisamos do
    // desenvolvedor para criar o Pedido e o Payment no banco).
    const developer = await webhookPrisma.developer.create({
      data: {
        email: 'dev-webhook@test.com',
        name: 'Dev Webhook Teste',
      },
    });
    developerId = developer.id;

    _accessToken = await jwtService.signAsync({
      userId: developerId,
      email: developer.email,
    });

    // Pacote de créditos.
    creditPackage = await webhookPrisma.creditPackage.create({
      data: {
        name: 'Pacote Webhook',
        creditsAmount: 100,
        priceCents: 4990,
        active: true,
        sortOrder: 10,
      },
    });

    // Pedido de créditos em Aguardando pagamento.
    const creditOrder = await webhookPrisma.creditOrder.create({
      data: {
        developerId,
        packageId: creditPackage.id,
        creditsAmount: 100,
        priceCents: 4990,
        status: 'AwaitingPayment',
      },
    });
    creditOrderId = creditOrder.id;

    // Payment já existente (criado na cobrança, Tarefa 3) com o
    // gatewayPaymentId que o webhook irá referenciar via data.id.
    await webhookPrisma.payment.create({
      data: {
        creditOrderId: creditOrder.id,
        gateway: 'MercadoPago',
        gatewayPaymentId: GATEWAY_PAYMENT_ID,
        amountCents: 4990,
        status: PaymentStatus.AwaitingConfirmation,
        payload: {},
        signatureVerified: false,
      },
    });
  });

  afterAll(async () => {
    await webhookPrisma.creditMovement.deleteMany({
      where: { developerId, sourceId: creditOrderId },
    });
    await webhookPrisma.creditBalance.deleteMany({
      where: { developerId },
    });
    await webhookPrisma.payment.deleteMany({
      where: { gatewayPaymentId: GATEWAY_PAYMENT_ID },
    });
    await webhookPrisma.creditOrder.deleteMany({
      where: { id: creditOrderId },
    });
    await webhookPrisma.creditPackage.deleteMany({
      where: { name: 'Pacote Webhook' },
    });
    await webhookPrisma.developer.deleteMany({
      where: { email: 'dev-webhook@test.com' },
    });
    await webhookApp.close();
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    // O dublê devolve `approved` para simular pagamento confirmado no gateway.
    gatewayMock.buscarPagamento.mockResolvedValue({
      id: GATEWAY_PAYMENT_ID,
      status: 'approved',
    });
    // Isola o estado entre testes: Payment volta a AwaitingConfirmation,
    // Pedido volta a AguardandoPayment, saldo e movimento são limpos.
    await webhookPrisma.payment.update({
      where: { gatewayPaymentId: GATEWAY_PAYMENT_ID },
      data: { status: PaymentStatus.AwaitingConfirmation, confirmedAt: null },
    });
    await webhookPrisma.creditOrder.update({
      where: { id: creditOrderId },
      data: { status: 'AwaitingPayment' as const },
    });
    await webhookPrisma.creditMovement.deleteMany({
      where: { developerId, sourceId: creditOrderId },
    });
    await webhookPrisma.creditBalance.deleteMany({
      where: { developerId },
    });
  });

  /**
   * Monta a assinatura HMAC-SHA256 de uma notificação do Mercado Pago.
   *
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

  it('deve devolver 200, marcar Payment como Confirmed e o Pedido como Paid (CA1 + webhook público)', async () => {
    const { xSignature } = assinarNotificacao(GATEWAY_PAYMENT_ID, 'req-webhook-001');

    const response = await request(webhookApp.getHttpServer())
      .post(`/webhooks/mercadopago?data.id=${GATEWAY_PAYMENT_ID}`)
      .set('x-signature', xSignature)
      .set('x-request-id', 'req-webhook-001')
      .send({})
      .expect(200);

    expect(response.body.data.received).toBe(true);

    // Payment atualizado para Confirmed.
    const payment = await webhookPrisma.payment.findUnique({
      where: { gatewayPaymentId: GATEWAY_PAYMENT_ID },
    });
    expect(payment).not.toBeNull();
    expect(payment!.status).toBe(PaymentStatus.Confirmed);
    expect(payment!.confirmedAt).not.toBeNull();

    // Pedido atualizado para Paid (créditos ao Saldo — CA1).
    const order = await webhookPrisma.creditOrder.findUnique({
      where: { id: creditOrderId },
    });
    expect(order).not.toBeNull();
    expect(order!.status).toBe('Paid');

    // Saldo do desenvolvedor foi criado/atualizado com o amountCents do pedido (CA1 + CA7).
    const balance = await webhookPrisma.creditBalance.findUnique({
      where: { developerId },
    });
    expect(balance).not.toBeNull();
    expect(balance!.amount).toBe(creditPackage.creditsAmount); // quantidade de créditos, não preço em centavos

    // Movimento de entrada foi registrado (CA1).
    const movements = await webhookPrisma.creditMovement.findMany({
      where: { developerId, sourceId: creditOrderId },
    });
    expect(movements.length).toBe(1);
    expect(movements[0].type).toBe('Credit');
    expect(movements[0].amount).toBe(creditPackage.creditsAmount);
    expect(movements[0].balanceAfter).toBe(creditPackage.creditsAmount);
    expect(movements[0].source).toBe('CreditOrder');
  });

  it('deve devolver 401 quando a assinatura do webhook é inválida (CA4)', async () => {
    // Assinatura intencionalmente errada.
    const xSignatureInvalida = 'ts=0,v1=assinatura-invalida-que-nao-confere';

    await request(webhookApp.getHttpServer())
      .post(`/webhooks/mercadopago?data.id=${GATEWAY_PAYMENT_ID}`)
      .set('x-signature', xSignatureInvalida)
      .set('x-request-id', 'req-webhook-002')
      .send({})
      .expect(401);

    // Nada mudou: Payment continua AwaitingConfirmation, Pedido continua AguardandoPayment.
    const payment = await webhookPrisma.payment.findUnique({
      where: { gatewayPaymentId: GATEWAY_PAYMENT_ID },
    });
    expect(payment!.status).toBe(PaymentStatus.AwaitingConfirmation);

    const order = await webhookPrisma.creditOrder.findUnique({
      where: { id: creditOrderId },
    });
    expect(order!.status).toBe('AwaitingPayment');

    // Nada mudou no saldo nem houve movimento (CA4).
    const balance = await webhookPrisma.creditBalance.findUnique({
      where: { developerId },
    });
    expect(balance).toBeNull();

    const movements = await webhookPrisma.creditMovement.findMany({
      where: { developerId },
    });
    expect(movements.length).toBe(0);
  });

  it('não duplica efeitos colaterais quando a mesma notificação é recebida duas vezes (CA6)', async () => {
    const { xSignature } = assinarNotificacao(GATEWAY_PAYMENT_ID, 'req-webhook-003');

    // Primeira chamada: processa normalmente.
    await request(webhookApp.getHttpServer())
      .post(`/webhooks/mercadopago?data.id=${GATEWAY_PAYMENT_ID}`)
      .set('x-signature', xSignature)
      .set('x-request-id', 'req-webhook-003')
      .send({})
      .expect(200);

    let payment = await webhookPrisma.payment.findUnique({
      where: { gatewayPaymentId: GATEWAY_PAYMENT_ID },
    });
    expect(payment!.status).toBe(PaymentStatus.Confirmed);

    let order = await webhookPrisma.creditOrder.findUnique({
      where: { id: creditOrderId },
    });
    expect(order!.status).toBe('Paid');

    // Segunda chamada com a mesma notificação: não deve duplicar efeitos.
    await request(webhookApp.getHttpServer())
      .post(`/webhooks/mercadopago?data.id=${GATEWAY_PAYMENT_ID}`)
      .set('x-signature', xSignature)
      .set('x-request-id', 'req-webhook-003')
      .send({})
      .expect(200);

    payment = await webhookPrisma.payment.findUnique({
      where: { gatewayPaymentId: GATEWAY_PAYMENT_ID },
    });
    expect(payment!.status).toBe(PaymentStatus.Confirmed);

    order = await webhookPrisma.creditOrder.findUnique({
      where: { id: creditOrderId },
    });
    expect(order!.status).toBe('Paid');

    // Saldo não foi duplicado: continua com o amountCents de um único pedido.
    const balance = await webhookPrisma.creditBalance.findUnique({
      where: { developerId },
    });
    expect(balance).not.toBeNull();
    expect(balance!.amount).toBe(creditPackage.creditsAmount);

    // Movimento não foi duplicado: continua com exatamente um.
    const movements = await webhookPrisma.creditMovement.findMany({
      where: { developerId, sourceId: creditOrderId },
    });
    expect(movements.length).toBe(1);

    // O gateway não deve ser chamado duas vezes para o mesmo pagamento
    // (o dublê é chamado, mas a transação não duplica efeitos colaterais).
    expect(gatewayMock.buscarPagamento).toHaveBeenCalledTimes(2);
  });

  it('deve devolver 200, marcar Payment como NotApproved e o Pedido como NotPaid, sem crédito ao saldo (CA5 - pagamento recusado)', async () => {
    gatewayMock.buscarPagamento.mockResolvedValue({
      id: GATEWAY_PAYMENT_ID,
      status: 'rejected',
    });

    const { xSignature } = assinarNotificacao(GATEWAY_PAYMENT_ID, 'req-webhook-004');

    const response = await request(webhookApp.getHttpServer())
      .post(`/webhooks/mercadopago?data.id=${GATEWAY_PAYMENT_ID}`)
      .set('x-signature', xSignature)
      .set('x-request-id', 'req-webhook-004')
      .send({})
      .expect(200);

    expect(response.body.data.received).toBe(true);

    // Payment atualizado para NotApproved.
    const payment = await webhookPrisma.payment.findUnique({
      where: { gatewayPaymentId: GATEWAY_PAYMENT_ID },
    });
    expect(payment).not.toBeNull();
    expect(payment!.status).toBe(PaymentStatus.NotApproved);

    // Pedido atualizado para NotPaid (CA5: identificável como não pago).
    const order = await webhookPrisma.creditOrder.findUnique({
      where: { id: creditOrderId },
    });
    expect(order).not.toBeNull();
    expect(order!.status).toBe('NotPaid');

    // Nenhum saldo foi criado e nenhum movimento de entrada (CA5: nenhum crédito).
    const balance = await webhookPrisma.creditBalance.findUnique({
      where: { developerId },
    });
    expect(balance).toBeNull();

    const movements = await webhookPrisma.creditMovement.findMany({
      where: { developerId, sourceId: creditOrderId },
    });
    expect(movements.length).toBe(0);
  });

  it('deve devolver 200 e manter o Pedido inalterado (AwaitingPayment) quando o pagamento está em análise (CA5 - pending)', async () => {
    gatewayMock.buscarPagamento.mockResolvedValue({
      id: GATEWAY_PAYMENT_ID,
      status: 'pending',
    });

    const { xSignature } = assinarNotificacao(GATEWAY_PAYMENT_ID, 'req-webhook-005');

    const response = await request(webhookApp.getHttpServer())
      .post(`/webhooks/mercadopago?data.id=${GATEWAY_PAYMENT_ID}`)
      .set('x-signature', xSignature)
      .set('x-request-id', 'req-webhook-005')
      .send({})
      .expect(200);

    expect(response.body.data.received).toBe(true);

    // Payment inalterado (continua AwaitingConfirmation).
    const payment = await webhookPrisma.payment.findUnique({
      where: { gatewayPaymentId: GATEWAY_PAYMENT_ID },
    });
    expect(payment).not.toBeNull();
    expect(payment!.status).toBe(PaymentStatus.AwaitingConfirmation);

    // Pedido inalterado (permanece AwaitingPayment até o gateway confirmar ao servidor).
    const order = await webhookPrisma.creditOrder.findUnique({
      where: { id: creditOrderId },
    });
    expect(order).not.toBeNull();
    expect(order!.status).toBe('AwaitingPayment');

    // Nenhum saldo nem movimento de entrada (CA5: nenhum crédito enquanto não aprovado).
    const balance = await webhookPrisma.creditBalance.findUnique({
      where: { developerId },
    });
    expect(balance).toBeNull();

    const movements = await webhookPrisma.creditMovement.findMany({
      where: { developerId, sourceId: creditOrderId },
    });
    expect(movements.length).toBe(0);
  });
});
