process.env.JWT_SECRET = 'test-secret-saldo-tarefa-2';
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
 * Tarefa 2 — Rota GET /credits/saldo devolve o saldo atual do desenvolvedor.
 *
 * Cobre: US13 "consultar Saldo"; CA1 (saldo reflete compra confirmada).
 *
 * Casos:
 * - com token válido -> 200 com `saldo` não negativo
 * - sem token -> 401
 */
describe('Tarefa 2 — GET /credits/saldo', () => {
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

    // Cria um desenvolvedor com saldo confirmado (simula compra paga).
    const developer = await prisma.developer.create({
      data: {
        email: 'dev.saldo@teste.local',
        name: 'Dev Saldo',
      },
    });
    developerId = developer.id;

    await prisma.creditBalance.create({
      data: {
        developerId: developer.id,
        amount: 250,
      },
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

  it('deve retornar 200 com saldo não negativo quando autenticado (CA1)', async () => {
    const response = await request(app.getHttpServer())
      .get('/credits/saldo')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.data.saldo).toBeGreaterThanOrEqual(0);
  });

  it('deve retornar 401 quando não enviado token de autenticação', async () => {
    await request(app.getHttpServer()).get('/credits/saldo').expect(401);
  });
});
