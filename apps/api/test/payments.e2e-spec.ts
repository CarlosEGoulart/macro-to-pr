import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { AppModule } from '../src/app.module.js';
import { JwtModule } from '@nestjs/jwt';
import request from 'supertest';

// Variáveis de ambiente exigidas para bootar a AppModule (PrismaClient + JwtStrategy)
process.env.JWT_SECRET = 'test-secret-123456';
process.env.DATABASE_URL =
  'postgresql://app:app@localhost:5432/appdb?schema=public';
// Public Key de teste do gateway (nunca vem do repositório; injetada via env)
process.env.PAGAMENTO_PUBLIC_KEY = 'TEST-PUBLIC-KEY-12345';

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
    expect(body.data.publicKey).toBe(process.env.PAGAMENTO_PUBLIC_KEY);
  });

  it('deve devolver 401 quando GET /pagamentos/configuracao é chamado sem token', async () => {
    await request(app.getHttpServer())
      .get('/pagamentos/configuracao')
      .expect(401);
  });
});
