process.env.JWT_SECRET = 'test-secret-movimentacoes-tarefa-3';
process.env.DATABASE_URL =
  'postgresql://app:app@localhost:5432/appdb?schema=public';

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/**
 * Tarefa 3 — Rota GET /credits/movimentacoes devolve o histórico de movimentações.
 *
 * Cobre: US13 "consultar Saldo e histórico de Movimentações";
 *   CA2 (cada movimentação com origem, data, quantidade),
 *   CA3 (movimentação de entrada vinculada ao Pedido),
 *   CA4 (movimentação de saída vinculada à Tarefa/Tentativa),
 *   CA5 (sem movimentações → lista vazia [] e saldo inalterado).
 *
 * Casos:
 * - com token válido e histórico existente -> 200 com lista de movimentações (CA2, CA3, CA4)
 * - com token válido e sem histórico -> 200 com lista vazia [] e saldo (CA5)
 * - sem token -> 401
 */
describe('Tarefa 3 — GET /credits/movimentacoes', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let developerId: string;
  let token: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = moduleRef.get(PrismaService);
    jwtService = moduleRef.get(JwtService);

    // Desenvolvedor com saldo confirmado e histórico de movimentações.
    const developer = await prisma.developer.create({
      data: {
        email: 'dev.mov@teste.local',
        name: 'Dev Movimentacoes',
      },
    });
    developerId = developer.id;

    await prisma.creditBalance.create({
      data: {
        developerId: developer.id,
        amount: 250,
      },
    });

    // Movimentações existentes (deverão vir ordenadas por createdAt descrescente).
    await prisma.creditMovement.createMany({
      data: [
        {
          developerId,
          type: 'Credit',
          amount: 100,
          balanceAfter: 100,
          source: 'CreditOrder',
          sourceId: 'credit-order-1',
          createdAt: new Date('2026-01-02T10:00:00Z'),
        },
        {
          developerId,
          type: 'Debit',
          amount: 30,
          balanceAfter: 70,
          source: 'ExecutionAttempt',
          sourceId: 'execution-attempt-1',
          createdAt: new Date('2026-01-03T10:00:00Z'),
        },
      ],
    });

    // Emite JWT válido (mesmo payload do JwtStrategy/AuthGuard).
    token = await jwtService.signAsync({
      sub: developer.id,
      email: developer.email,
      role: developer.role,
    });
  });

  afterAll(async () => {
    // Limpeza dos dados de teste criados nesta suíte.
    await prisma.creditMovement.deleteMany({ where: { developerId } });
    await prisma.creditBalance.delete({ where: { developerId } });
    await prisma.developer.delete({ where: { id: developerId } });
    await app.close();
  });

  it('deve retornar 200 com lista de movimentações quando autenticado (CA2, CA3, CA4)', async () => {
    const response = await request(app.getHttpServer())
      .get('/credits/movimentacoes')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const body = response.body.data;

    expect(Array.isArray(body)).toBe(true);
    expect(body.length).toBe(2);

    // Ordenação decrescente por data: a mais recente primeiro (strings ISO comparam lexicograficamente).
    expect(body[0].data >= body[1].data).toBe(true);

    const entrada = body.find((m: unknown) => (m as { tipo: string }).tipo === 'entrada');
    const saida = body.find((m: unknown) => (m as { tipo: string }).tipo === 'saída');

    expect(entrada).toMatchObject({
      tipo: 'entrada',
      quantidade: 100,
      saldoApós: 100,
      origem: 'Pedido',
      idDaOrigem: 'credit-order-1',
    });
    expect(saida).toMatchObject({
      tipo: 'saída',
      quantidade: 30,
      saldoApós: 70,
      origem: 'Tentativa',
      idDaOrigem: 'execution-attempt-1',
    });

    // Todos os campos obrigatórios do DTO de resposta estão presentes.
    for (const m of body) {
      expect(m).toHaveProperty('id');
      expect(m).toHaveProperty('tipo');
      expect(m).toHaveProperty('quantidade');
      expect(m).toHaveProperty('saldoApós');
      expect(m).toHaveProperty('origem');
      expect(m).toHaveProperty('idDaOrigem');
      expect(m).toHaveProperty('data');
    }
  });

  it('deve retornar 200 com lista vazia quando não há movimentações (CA5)', async () => {
    // Remove eventual registro remanescente de execuções anteriores (idempotência).
    await prisma.developer.deleteMany({
      where: { email: 'dev.sem-mov@teste.local' },
    });
    const devSemMov = await prisma.developer.create({
      data: {
        email: 'dev.sem-mov@teste.local',
        name: 'Dev Sem Mov',
      },
    });
    await prisma.creditBalance.create({
      data: { developerId: devSemMov.id, amount: 0 },
    });
    const tokenSemMov = await jwtService.signAsync({
      sub: devSemMov.id,
      email: devSemMov.email,
      role: devSemMov.role,
    });

    const response = await request(app.getHttpServer())
      .get('/credits/movimentacoes')
      .set('Authorization', `Bearer ${tokenSemMov}`)
      .expect(200);

    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data).toEqual([]);

    await prisma.creditBalance.delete({ where: { developerId: devSemMov.id } });
    await prisma.developer.delete({ where: { id: devSemMov.id } });
  });

  it('deve retornar 401 quando não enviado token de autenticação', async () => {
    await request(app.getHttpServer())
      .get('/credits/movimentacoes')
      .expect(401);
  });
});
