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
 * E2E — Tarefa 3 (US14, CA2): proteção de rota com RolesGuard @Roles('Admin').
 *
 * Cenários:
 * - Desenvolvedor (não Admin) chama GET /developers → 403 Forbidden.
 * - Desenvolvedor (não Admin) chama GET /developers/:id → 403 Forbidden.
 *
 * Nota comportamental: a proteção já está implementada nos controllers
 * (@Roles(Role.Admin) em ambos os endpoints, Tarefas 1 e 2) e o RolesGuard
 * está registrado globalmente via APP_GUARD (app.module.ts). Este teste valida
 * que o 403 é de fato devolvido para um Desenvolvedor não-Admin.
 */
describe('GET /developers e GET /developers/:id — CA2 (403 para não-Admin)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let devToken: string;
  let developerId: string;

  const DEV_EMAIL = 'dev-ca2@test.com';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = moduleRef.get(PrismaService);
    jwtService = moduleRef.get(JwtService);

    // Estado limpo e idempotente entre rodadas.
    await prisma.developer.deleteMany({ where: { email: DEV_EMAIL } });

    // Desenvolvedor (papel padrão Developer, NÃO Admin).
    const developer = await prisma.developer.create({
      data: { email: DEV_EMAIL, name: 'Dev CA2' },
    });
    developerId = developer.id;

    devToken = await jwtService.signAsync({
      sub: developer.id,
      email: DEV_EMAIL,
      role: Role.Developer,
    });
  });

  afterAll(async () => {
    await prisma.developer.deleteMany({ where: { email: DEV_EMAIL } });
    await app.close();
  });

  it('CA2: Desenvolvedor (não Admin) chama GET /developers → 403 Forbidden', async () => {
    const response = await request(app.getHttpServer())
      .get('/developers')
      .set('Authorization', `Bearer ${devToken}`)
      .expect(403);

    expect(response.body.statusCode).toBe(403);
  });

  it('CA2: Desenvolvedor (não Admin) chama GET /developers/:id → 403 Forbidden', async () => {
    const response = await request(app.getHttpServer())
      .get(`/developers/${developerId}`)
      .set('Authorization', `Bearer ${devToken}`)
      .expect(403);

    expect(response.body.statusCode).toBe(403);
  });
});
