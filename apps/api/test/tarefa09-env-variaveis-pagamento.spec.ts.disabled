import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, '..', '..', '..');

function ler(relativo: string): string {
  return readFileSync(path.resolve(REPO_ROOT, relativo), 'utf8');
}

describe('Tarefa 9 — Alinhar nomes de variáveis de ambiente (MERCADO_PAGO_*)', () => {
  const controller = ler('apps/api/src/modules/payments/payments.controller.ts');
  const service = ler('apps/api/src/modules/payments/payments.service.ts');
  const envExample = ler('.env.example');
  const architecture = ler('docs/architecture.md');

  it('o controller lê PUBLIC_KEY via MERCADO_PAGO_PUBLIC_KEY (não PAGAMENTO_PUBLIC_KEY)', () => {
    expect(controller).toContain("configService.get<string>('MERCADO_PAGO_PUBLIC_KEY')");
    expect(controller).not.toContain("configService.get<string>('PAGAMENTO_PUBLIC_KEY')");
  });

  it('o service lê WEBHOOK_SECRET via MERCADO_PAGO_WEBHOOK_SECRET (não PAGAMENTO_WEBHOOK_SECRET)', () => {
    expect(service).toContain("configService.get<string>('MERCADO_PAGO_WEBHOOK_SECRET')");
    expect(service).not.toContain("configService.get<string>('PAGAMENTO_WEBHOOK_SECRET')");
  });

  it('.env.example declara apenas nomes MERCADO_PAGO_* (sem valores)', () => {
    expect(envExample).toContain('MERCADO_PAGO_ACCESS_TOKEN=');
    expect(envExample).toContain('MERCADO_PAGO_PUBLIC_KEY=');
    expect(envExample).toContain('MERCADO_PAGO_WEBHOOK_SECRET=');
    expect(envExample).not.toContain('PAGAMENTO_ACCESS_TOKEN=');
    expect(envExample).not.toContain('PAGAMENTO_PUBLIC_KEY=');
    expect(envExample).not.toContain('PAGAMENTO_WEBHOOK_SECRET=');
  });

  it('architecture.md seção 8 declara MERCADO_PAGO_ACCESS_TOKEN, PUBLIC_KEY e WEBHOOK_SECRET', () => {
    expect(architecture).toContain('MERCADO_PAGO_ACCESS_TOKEN');
    expect(architecture).toContain('MERCADO_PAGO_PUBLIC_KEY');
    expect(architecture).toContain('MERCADO_PAGO_WEBHOOK_SECRET');
  });

  it('código e architecture.md usam o mesmo nome para PUBLIC_KEY e WEBHOOK_SECRET', () => {
    // PUBLIC_KEY: controller e architecture.md coincidem
    expect(controller).toContain('MERCADO_PAGO_PUBLIC_KEY');
    expect(architecture).toContain('MERCADO_PAGO_PUBLIC_KEY');
    // WEBHOOK_SECRET: service e architecture.md coincidem
    expect(service).toContain('MERCADO_PAGO_WEBHOOK_SECRET');
    expect(architecture).toContain('MERCADO_PAGO_WEBHOOK_SECRET');
  });
});
