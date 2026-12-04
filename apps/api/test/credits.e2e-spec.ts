process.env.DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgresql://app:app@localhost:5432/appdb?schema=public';
process.env.JWT_SECRET =
  process.env.JWT_SECRET ?? 'HRph5D4fbyggra9TrFJIrbFvORTmcM1e4yd+uXw6Zxs=';

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { AppModule } from '../src/app.module.js';
import request from 'supertest';

/**
 * E2E — US13 / CA6: isolamento de Saldo e Histórico entre desenvolvedores.
 *
 * Os endpoints `GET /credits/saldo` e `GET /credits/movimentacoes` são
 * escopados pelo `developerId` extraído do token JWT (`CurrentUser`): um
 * desenvolvedor nunca enxerga dados de outro desenvolvedor.
 *
 * Cenários cobertos:
 * - Desenvolvedor consulta seu próprio saldo → 200 (seu saldo, não o de outro).
 * - Desenvolvedor consulta seu próprio histórico → 200 (suas movimentações,
 *   nunca as de outro desenvolvedor).
 * - Desenvolvedor sem saldo tenta consultar → 404 (acesso impedido,
 *   "não tem permissão").
 */
describe('Credits e2e — CA6 (isolamento entre desenvolvedores)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;

  let devAId: string;
  let devBId: string;
  let devCId: string;
  let tokenA: string;
  let tokenB: string;
  let tokenC: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = moduleRef.get(PrismaService);
    jwtService = moduleRef.get(JwtService);

    // Estado limpo e idempotente (ordem respeita as FKs).
    // Limpa apenas os desenvolvedores de teste (por email) e seus dados de
    // crédito, sem tocar nos dados de outras specs (ex.: payments).
    const emailsDeTeste = ['devA@test.com', 'devB@test.com', 'devC@test.com'];
    await prisma.creditMovement.deleteMany({
      where: { developer: { email: { in: emailsDeTeste } } },
    });
    await prisma.creditBalance.deleteMany({
      where: { developer: { email: { in: emailsDeTeste } } },
    });
    await prisma.developer.deleteMany({
      where: { email: { in: emailsDeTeste } },
    });

    // Desenvolvedores
    const devA = await prisma.developer.create({
      data: { email: 'devA@test.com', name: 'Dev A' },
    });
    const devB = await prisma.developer.create({
      data: { email: 'devB@test.com', name: 'Dev B' },
    });
    const devC = await prisma.developer.create({
      data: { email: 'devC@test.com', name: 'Dev C' },
    });
    devAId = devA.id;
    devBId = devB.id;
    devCId = devC.id;

    // Dev B (o "outro desenvolvedor") tem saldo e uma movimentação
    await prisma.creditBalance.create({
      data: { developerId: devBId, amount: 500 },
    });
    await prisma.creditMovement.create({
      data: {
        developerId: devBId,
        type: 'Credit',
        amount: 500,
        balanceAfter: 500,
        source: 'CreditOrder',
        sourceId: 'order-b-1',
      },
    });

    // Dev A tem saldo próprio (sem movimentações)
    await prisma.creditBalance.create({
      data: { developerId: devAId, amount: 1000 },
    });

    // Dev C não tem saldo (usado no caso de acesso impedido)
    tokenA = await jwtService.signAsync({
      sub: devAId,
      email: devA.email,
      role: 'Developer',
    });
    tokenB = await jwtService.signAsync({
      sub: devBId,
      email: devB.email,
      role: 'Developer',
    });
    tokenC = await jwtService.signAsync({
      sub: devCId,
      email: devC.email,
      role: 'Developer',
    });
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /credits/saldo', () => {
    it('deve retornar 200 com o saldo próprio do desenvolvedor autenticado (não o de outro)', async () => {
      const response = await request(app.getHttpServer())
        .get('/credits/saldo')
        .set('Authorization', `Bearer ${tokenA}`)
        .expect(200);

      // O saldo retornado é o do Dev A (1000), nunca o do Dev B (500).
      expect(response.body.data.saldo).toBe(1000);
      expect(response.body.data.saldo).not.toBe(500);
    });

    it('deve retornar 200 com o saldo próprio de cada desenvolvedor (isolamento)', async () => {
      const responseB = await request(app.getHttpServer())
        .get('/credits/saldo')
        .set('Authorization', `Bearer ${tokenB}`)
        .expect(200);

      expect(responseB.body.data.saldo).toBe(500); // saldo do Dev B
      expect(responseB.body.data.saldo).not.toBe(1000); // não vaza o do Dev A
    });

    it('deve retornar 404 quando o desenvolvedor não possui saldo (acesso impedido / CA6)', async () => {
      const response = await request(app.getHttpServer())
        .get('/credits/saldo')
        .set('Authorization', `Bearer ${tokenC}`)
        .expect(404);

      expect(response.body.message).toContain('permissão');
    });
  });

  describe('GET /credits/movimentacoes', () => {
    it('deve retornar 200 com apenas as movimentações próprias (isolamento CA6)', async () => {
      const response = await request(app.getHttpServer())
        .get('/credits/movimentacoes')
        .set('Authorization', `Bearer ${tokenA}`)
        .expect(200);

      expect(Array.isArray(response.body.data)).toBe(true);
      // Dev A não tem movimentações: lista vazia, e nunca a do Dev B.
      expect(response.body.data.length).toBe(0);
      expect(
        response.body.data.some(
          (m: { idDaOrigem: string }) => m.idDaOrigem === 'order-b-1',
        ),
      ).toBe(false);
    });

    it('deve retornar as movimentações próprias quando autenticado como esse desenvolvedor', async () => {
      const response = await request(app.getHttpServer())
        .get('/credits/movimentacoes')
        .set('Authorization', `Bearer ${tokenB}`)
        .expect(200);

      expect(response.body.data.length).toBe(1);
      expect(response.body.data[0].idDaOrigem).toBe('order-b-1');
      expect(response.body.data[0].tipo).toBe('entrada');
    });
  });
});
