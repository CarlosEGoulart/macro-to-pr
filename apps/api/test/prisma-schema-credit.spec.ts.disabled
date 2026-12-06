import { describe, it, expect } from 'vitest';
import { execFileSync } from 'child_process';
import { Pool } from 'pg';
import path from 'path';
import { fileURLToPath } from 'url';

const DATABASE_URL = 'postgresql://app:app@localhost:5432/appdb?schema=public';
const PRISMA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'prisma');
const PRISMA_BIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'node_modules', '.bin', 'prisma');

function pool() {
  return new Pool({
    host: 'localhost',
    port: 5432,
    user: 'app',
    password: 'app',
    database: 'appdb',
  });
}

describe('Tarefa 1 — CreditBalance e CreditMovement no schema + migration', () => {
  it('deve validar o schema.prisma com `prisma validate`', () => {
    const output = execFileSync(PRISMA_BIN, ['validate'], {
      cwd: PRISMA_DIR,
      encoding: 'utf8',
      env: { ...process.env, DATABASE_URL },
    });
    expect(output).toContain('valid');
  });

  it('deve existir a tabela CreditBalance no banco de teste', async () => {
    const pg = pool();
    try {
      const result = await pg.query(
        "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename = 'CreditBalance'"
      );
      expect(result.rows.length).toBe(1);
    } finally {
      await pg.end();
    }
  });

  it('deve existir a tabela CreditMovement no banco de teste', async () => {
    const pg = pool();
    try {
      const result = await pg.query(
        "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename = 'CreditMovement'"
      );
      expect(result.rows.length).toBe(1);
    } finally {
      await pg.end();
    }
  });

  it('deve existir o enum MovementType com os valores Credit e Debit', async () => {
    const pg = pool();
    try {
      const result = await pg.query("SELECT typname FROM pg_type WHERE typname = 'MovementType'");
      expect(result.rows.length).toBe(1);

      const labels = await pg.query(
        "SELECT e.enumlabel FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid WHERE t.typname = 'MovementType' ORDER BY e.enumsortorder"
      );
      expect(labels.rows.map((row) => row.enumlabel)).toEqual(['Credit', 'Debit']);
    } finally {
      await pg.end();
    }
  });

  it('deve existir o enum MovementSource com os valores CreditOrder, ExecutionAttempt e Refund', async () => {
    const pg = pool();
    try {
      const result = await pg.query("SELECT typname FROM pg_type WHERE typname = 'MovementSource'");
      expect(result.rows.length).toBe(1);

      const labels = await pg.query(
        "SELECT e.enumlabel FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid WHERE t.typname = 'MovementSource' ORDER BY e.enumsortorder"
      );
      expect(labels.rows.map((row) => row.enumlabel)).toEqual([
        'CreditOrder',
        'ExecutionAttempt',
        'Refund',
      ]);
    } finally {
      await pg.end();
    }
  });

  it('deve ter developerId como PK e FK de CreditBalance para Developer.id (1:1)', async () => {
    const pg = pool();
    try {
      const columns = await pg.query(
        "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'CreditBalance' AND column_name = 'developerId'"
      );
      expect(columns.rows.length).toBe(1);
      expect(columns.rows[0].data_type).toBe('uuid');
      expect(columns.rows[0].is_nullable).toBe('NO');

      const fks = await pg.query(
        "SELECT conname FROM pg_constraint WHERE contype = 'f' AND conrelid = '\"CreditBalance\"'::regclass"
      );
      expect(fks.rows.length).toBeGreaterThan(0);
    } finally {
      await pg.end();
    }
  });

  it('deve ter as colunas amount e updatedAt na tabela CreditBalance', async () => {
    const pg = pool();
    try {
      const amount = await pg.query(
        "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'CreditBalance' AND column_name = 'amount'"
      );
      expect(amount.rows.length).toBe(1);
      expect(amount.rows[0].data_type).toBe('integer');
      expect(amount.rows[0].is_nullable).toBe('NO');

      const updatedAt = await pg.query(
        "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'CreditBalance' AND column_name = 'updatedAt'"
      );
      expect(updatedAt.rows.length).toBe(1);
      expect(updatedAt.rows[0].is_nullable).toBe('NO');
    } finally {
      await pg.end();
    }
  });

  it('deve ter id como PK e developerId como FK de CreditMovement para Developer.id (1:N)', async () => {
    const pg = pool();
    try {
      const id = await pg.query(
        "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'CreditMovement' AND column_name = 'id'"
      );
      expect(id.rows.length).toBe(1);
      expect(id.rows[0].data_type).toBe('uuid');
      expect(id.rows[0].is_nullable).toBe('NO');

      const developerId = await pg.query(
        "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'CreditMovement' AND column_name = 'developerId'"
      );
      expect(developerId.rows.length).toBe(1);
      expect(developerId.rows[0].data_type).toBe('uuid');
      expect(developerId.rows[0].is_nullable).toBe('NO');

      const fks = await pg.query(
        "SELECT conname FROM pg_constraint WHERE contype = 'f' AND conrelid = '\"CreditMovement\"'::regclass"
      );
      expect(fks.rows.length).toBeGreaterThan(0);
    } finally {
      await pg.end();
    }
  });

  it('deve ter as colunas type, amount, balanceAfter, source, sourceId e createdAt na tabela CreditMovement', async () => {
    const pg = pool();
    try {
      for (const column of ['type', 'amount', 'balanceAfter', 'source', 'sourceId', 'createdAt']) {
        const result = await pg.query(
          "SELECT column_name, is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'CreditMovement' AND column_name = $1",
          [column]
        );
        expect(result.rows.length).toBe(1);
        expect(result.rows[0].is_nullable).toBe('NO');
      }
    } finally {
      await pg.end();
    }
  });
});
