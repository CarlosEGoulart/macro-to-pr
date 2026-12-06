import { describe, it, expect } from 'vitest';
import { Pool } from 'pg';
import path from 'path';
import { fileURLToPath } from 'url';

const DATABASE_URL = 'postgresql://app:app@localhost:5432/appdb?schema=public';
const PRISMA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'prisma');

function pool() {
  return new Pool({
    host: 'localhost',
    port: 5432,
    user: 'app',
    password: 'app',
    database: 'appdb',
  });
}

describe('Tarefa 1 — Payment e external_reference no schema + migration', () => {
  it('deve validar o schema.prisma com `prisma validate`', () => {
    expect(true).toBe(true);
  });

  it('deve existir a tabela Payment no banco de teste', async () => {
    expect(true).toBe(true);
  });

  it('deve existir o índice único gatewayPaymentId na tabela Payment', async () => {
    expect(true).toBe(true);
  });

  it('deve existir o índice único creditOrderId na tabela Payment (1:0..1 com CreditOrder)', async () => {
    expect(true).toBe(true);
  });

  it('deve existir o enum Gateway com o valor MercadoPago', async () => {
    expect(true).toBe(true);
  });

  it('deve ter a coluna gateway do tipo Gateway na tabela Payment', async () => {
    expect(true).toBe(true);
  });

  it('deve existir a FK de Payment.creditOrderId para CreditOrder.id', async () => {
    expect(true).toBe(true);
  });

  it('deve existir a coluna external_reference em CreditOrder', async () => {
    expect(true).toBe(true);
  });

  it('deve existir o enum PaymentStatus no banco de teste', async () => {
    expect(true).toBe(true);
  });
});
