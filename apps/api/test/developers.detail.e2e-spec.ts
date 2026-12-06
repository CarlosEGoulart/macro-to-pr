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
 * E2E — Tarefa 2 (US14, CA3): GET /developers/:id (detalhe sem campos sensíveis).
 *
 * Cenários:
 * - Admin consulta conta específica → 200 com { id, email, name, role, createdAt },
 *   sem accessToken, githubAccountId, projetos, demandas.
 * - Desenvolvedor não existente → 404 Not Found.
 */
describe('GET /developers/:id (detalhe) — CA3', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let adminToken: string;
  let developerId: string;

  const ADMIN_EMAIL = 'admin-detail@test.com';
  const DEV_EMAIL = 'dev-detail@test.com';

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
      where: { email: { in: [ADMIN_EMAIL, DEV_EMAIL] } },
    });

    // Admin
    const admin = await prisma.developer.create({
      data: { email: ADMIN_EMAIL, name: 'Admin Detalhe', role: Role.Admin },
    });

    // Desenvolvedor alvo da consulta
    const developer = await prisma.developer.create({
      data: { email: DEV_EMAIL, name: 'Dev Detalhe' },
    });
    developerId = developer.id;

    adminToken = await jwtService.signAsync({
      sub: admin.id,
      email: ADMIN_EMAIL,
      role: Role.Admin,
    });
  });

  afterAll(async () => {
    await prisma.developer.deleteMany({
      where: { email: { in: [ADMIN_EMAIL, DEV_EMAIL] } },
    });
    await app.close();
  });

  it('CA3: Admin consulta conta específica → 200 com campos básicos e sem campos sensíveis', async () => {
    const response = await request(app.getHttpServer())
      .get(`/developers/${developerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const body = response.body;
    expect(body.data).toMatchObject({
      id: developerId,
      email: DEV_EMAIL,
      name: 'Dev Detalhe',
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
});
