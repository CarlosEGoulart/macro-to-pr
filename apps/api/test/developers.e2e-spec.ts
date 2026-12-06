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
 * E2E — Tarefa 6 (US14, CA1–CA4): suíte integrada de contas de Desenvolvedores.
 *
 * Valida ponta a ponta:
 * - CA1: Admin consulta listagem → 200 com { id, email, name, role, createdAt },
 *   paginação (page/limit) e busca (q) por email ou nome.
 * - CA2: Desenvolvedor (não Admin) acessa listagem → 403 Forbidden.
 * - CA2: Desenvolvedor (não Admin) acessa detalhe → 403 Forbidden.
 * - CA3: Admin acessa detalhe → 200 com campos básicos apenas,
 *   sem accessToken, githubAccountId, projetos, demandas.
 * - Detalhe inexistente → 404 Not Found.
 * - CA4: Lista vazia → 200 com array vazio [], sem erro.
 */
describe('Desenvolvedores — e2e integrado (CA1–CA4)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let adminToken: string;
  let devToken: string;
  let adminId: string;
  let devId: string;

  const ADMIN_EMAIL = 'admin-integrated@test.com';
  const DEV_EMAIL = 'dev-integrated@test.com';
  const LIST_EMAILS = [
    'dev-int-alpha@test.com',
    'dev-int-beta@test.com',
    'dev-int-gamma@test.com',
  ];

  /**
   * Remove todos os registros dependentes (FK → Developer) e depois os
   * próprios Desenvolvedores. Garante isolamento entre specs, já que outros
   * specs podem deixar dados residuais no banco (CreditBalance, CreditOrder,
   * Project, CreditMovement referenciam Developer).
   */
  async function limparBanco() {
    await prisma.creditBalance.deleteMany({});
    await prisma.creditMovement.deleteMany({});
    await prisma.creditOrder.deleteMany({});
    await prisma.project.deleteMany({});
    await prisma.developer.deleteMany({});
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = moduleRef.get(PrismaService);
    jwtService = moduleRef.get(JwtService);

    // Estado limpo e idempotente.
    await limparBanco();

    // Admin
    const admin = await prisma.developer.create({
      data: { email: ADMIN_EMAIL, name: 'Admin Integrado', role: Role.Admin },
    });
    adminId = admin.id;

    // Desenvolvedor (não Admin)
    const dev = await prisma.developer.create({
      data: { email: DEV_EMAIL, name: 'Dev Integrado' },
    });
    devId = dev.id;

    // Desenvolvedores para listagem / busca / paginação
    for (const email of LIST_EMAILS) {
      await prisma.developer.create({
        data: { email, name: `Dev Int ${email.split('@')[0]}` },
      });
    }

    adminToken = await jwtService.signAsync({
      sub: adminId,
      email: ADMIN_EMAIL,
      role: Role.Admin,
    });

    devToken = await jwtService.signAsync({
      sub: devId,
      email: DEV_EMAIL,
      role: Role.Developer,
    });
  });

  afterAll(async () => {
    await limparBanco();
    await app.close();
  });

  // ------------------------------------------------------------------
  // CA1 — listagem com campos básicos, paginação e busca
  // ------------------------------------------------------------------
  it('CA1: Admin consulta listagem → 200 com array de { id, email, name, role, createdAt }', async () => {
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
      .get(`/developers?q=${encodeURIComponent(LIST_EMAILS[0])}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data.length).toBeGreaterThanOrEqual(1);
    expect(
      response.body.data.some((d: { email: string }) => d.email === LIST_EMAILS[0]),
    ).toBe(true);
  });

  // ------------------------------------------------------------------
  // CA2 — 403 para não-Admin em listagem e detalhe
  // ------------------------------------------------------------------
  it('CA2: Desenvolvedor (não Admin) acessa listagem → 403 Forbidden', async () => {
    const response = await request(app.getHttpServer())
      .get('/developers')
      .set('Authorization', `Bearer ${devToken}`)
      .expect(403);

    expect(response.body.statusCode).toBe(403);
  });

  it('CA2: Desenvolvedor (não Admin) acessa detalhe → 403 Forbidden', async () => {
    const response = await request(app.getHttpServer())
      .get(`/developers/${devId}`)
      .set('Authorization', `Bearer ${devToken}`)
      .expect(403);

    expect(response.body.statusCode).toBe(403);
  });

  // ------------------------------------------------------------------
  // CA3 — detalhe com campos básicos apenas, sem sensíveis
  // ------------------------------------------------------------------
  it('CA3: Admin acessa detalhe → 200 com campos básicos e sem campos sensíveis', async () => {
    const response = await request(app.getHttpServer())
      .get(`/developers/${devId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const body = response.body;
    expect(body.data).toMatchObject({
      id: devId,
      email: DEV_EMAIL,
      name: 'Dev Integrado',
      role: expect.any(String),
      createdAt: expect.any(String),
    });

    // Campos sensíveis NÃO devem aparecer.
    expect(body.data).not.toHaveProperty('accessToken');
    expect(body.data).not.toHaveProperty('githubAccountId');
    expect(body.data).not.toHaveProperty('projects');
    expect(body.data).not.toHaveProperty('demands');
    expect(body.data).not.toHaveProperty('projectIds');
  });

  it('CA3: desenvolvedor inexistente → 404 Not Found', async () => {
    const naoExiste = '00000000-0000-0000-0000-000000000000';

    await request(app.getHttpServer())
      .get(`/developers/${naoExiste}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  // ------------------------------------------------------------------
  // CA4 — lista vazia sem erro
  // ------------------------------------------------------------------
  it('CA4: lista vazia → 200 com array vazio [], sem erro', async () => {
    await limparBanco();

    const response = await request(app.getHttpServer())
      .get('/developers')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data.length).toBe(0);
  });
});
