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
import { Role } from '../src/generated/prisma/enums.js';

/**
 * E2E — Tarefa 1 (US14, CA1 e CA4): GET /developers (listagem com paginação e busca).
 *
 * Cenários:
 * - Admin consulta listagem → 200 com array de { id, email, name, role, createdAt }.
 * - Lista vazia (sem desenvolvedores) → 200 com array vazio [], sem erro.
 */
describe('GET /developers (listagem) — CA1 e CA4', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let adminToken: string;

  const ADMIN_EMAIL = 'admin-list@test.com';
  const DEV_EMAILS = [
    'dev-list-a@test.com',
    'dev-list-b@test.com',
    'dev-list-c@test.com',
  ];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = moduleRef.get(PrismaService);
    jwtService = moduleRef.get(JwtService);

    // Estado limpo e idempotente.
    await prisma.developer.deleteMany({
      where: { email: { in: [ADMIN_EMAIL, ...DEV_EMAILS] } },
    });

    // Admin
    await prisma.developer.create({
      data: { email: ADMIN_EMAIL, name: 'Admin Listagem', role: 'Admin' },
    });

    // Desenvolvedores de exemplo
    for (const email of DEV_EMAILS) {
      await prisma.developer.create({
        data: { email, name: `Dev ${email.split('@')[0]}` },
      });
    }

    adminToken = await jwtService.signAsync({
      sub: 'admin-list-id',
      email: ADMIN_EMAIL,
      role: Role.Admin,
    });
  });

  afterAll(async () => {
    await prisma.developer.deleteMany({
      where: { email: { in: [ADMIN_EMAIL, ...DEV_EMAILS] } },
    });
    await app.close();
  });

  it('CA1: Admin consulta listagem → 200 com array de desenvolvedores (id, email, name, role, createdAt)', async () => {
    const response = await request(app.getHttpServer())
      .get('/developers')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const body = response.body;
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data.length).toBeGreaterThanOrEqual(3);

    for (const dev of body.data) {
      expect(dev).toMatchObject({
        id: expect.any(String),
        email: expect.any(String),
        name: expect.any(String),
        role: expect.any(String),
        createdAt: expect.any(String),
      });
    }
  });

  it('CA1: paginação via page e limit reduz a quantidade retornada', async () => {
    const response = await request(app.getHttpServer())
      .get('/developers?page=1&limit=1')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data.length).toBeLessThanOrEqual(1);
  });

  it('CA1: busca por q (email ou nome) filtra a listagem', async () => {
    const response = await request(app.getHttpServer())
      .get(`/developers?q=${encodeURIComponent(DEV_EMAILS[0])}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data.length).toBeGreaterThanOrEqual(1);
    expect(
      response.body.data.some((d: { email: string }) => d.email === DEV_EMAILS[0]),
    ).toBe(true);
  });

  it('CA4: lista vazia → 200 com array vazio [], sem erro', async () => {
    // Remove todos os desenvolvedores (incluindo o admin). O JWT do admin
    // já foi gerado e é stateless, então a autenticação ainda funciona.
    await prisma.developer.deleteMany({
      where: { email: { in: [ADMIN_EMAIL, ...DEV_EMAILS] } },
    });

    const response = await request(app.getHttpServer())
      .get('/developers')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data.length).toBe(0);
  });
});
