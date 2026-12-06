import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { Sidebar, defaultSidebarSections } from './Sidebar';

// Mock de localStorage para ambiente jsdom
const localStorageStore: Record<string, string> = {};
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: (key: string) => localStorageStore[key] ?? null,
    setItem: (key: string, value: string) => { localStorageStore[key] = value; },
    clear: () => { Object.keys(localStorageStore).forEach((k) => delete localStorageStore[k]); },
    removeItem: (key: string) => { delete localStorageStore[key]; },
    length: 0,
    key: () => null,
  },
  writable: true,
});

function renderSidebar(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/projects" element={<div data-testid="workspace-page" />} />
        <Route path="/demands/:id" element={<div data-testid="demand-detail-page" />} />
        <Route path="/revisao-resultado" element={<div data-testid="revisao-page" />} />
        <Route path="/creditos-faturamento" element={<div data-testid="creditos-page" />} />
        <Route path="/contas-desenvolvedores" element={<div data-testid="contas-page" />} />
        <Route path="/" element={<div data-testid="root-page" />} />
      </Routes>
      <Sidebar sections={defaultSidebarSections} />
    </MemoryRouter>
  );
}

describe('Sidebar — itens com to e matchPath (Tarefa 7)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('todo item de navegação possui `to` e `matchPath` definidos', () => {
    const itens: Array<{ label: string; to?: string; matchPath?: string }> = [];
    defaultSidebarSections.forEach((s) => {
      s.items.forEach((i) => itens.push({ label: i.label, to: i.to, matchPath: i.matchPath }));
    });

    // Início / Acesso
    expect(itens.find((i) => i.label === 'Início / Acesso')).toMatchObject({ to: '/', matchPath: '/' });
    // Workspace
    expect(itens.find((i) => i.label === 'Workspace')).toMatchObject({ to: '/projects', matchPath: '/projects' });
    // Detalhe da Demanda (agora com `to`)
    expect(itens.find((i) => i.label === 'Detalhe da Demanda')).toMatchObject({ to: '/demands', matchPath: '/demands' });
    // Revisão de Resultados
    expect(itens.find((i) => i.label === 'Revisão de Resultados')).toMatchObject({ to: '/revisao-resultado', matchPath: '/revisao-resultado' });
    // Créditos & Faturamento
    expect(itens.find((i) => i.label === 'Créditos & Faturamento')).toMatchObject({ to: '/creditos-faturamento', matchPath: '/creditos-faturamento' });
    // Contas de Desenvolvedores
    expect(itens.find((i) => i.label === 'Contas de Desenvolvedores')).toMatchObject({ to: '/contas-desenvolvedores', matchPath: '/contas-desenvolvedores' });
  });

  it('clicar em "Revisão de Resultados" navega para /revisao-resultado', () => {
    renderSidebar('/projects');
    fireEvent.click(screen.getByText('Revisão de Resultados'));
    expect(screen.getByTestId('revisao-page')).toBeInTheDocument();
  });

  it('clicar em "Créditos & Faturamento" navega para /creditos-faturamento', () => {
    renderSidebar('/projects');
    fireEvent.click(screen.getByText('Créditos & Faturamento'));
    expect(screen.getByTestId('creditos-page')).toBeInTheDocument();
  });

  it('clicar em "Contas de Desenvolvedores" navega para /contas-desenvolvedores', () => {
    renderSidebar('/projects');
    fireEvent.click(screen.getByText('Contas de Desenvolvedores'));
    expect(screen.getByTestId('contas-page')).toBeInTheDocument();
  });

  it('destaque de rota ativa: "Revisão de Resultados" em /revisao-resultado', () => {
    renderSidebar('/revisao-resultado');
    const item = screen.getByText('Revisão de Resultados').closest('a');
    expect(item).toHaveStyle('background-color: rgba(97, 100, 241, 0.1)');
    expect(item).toHaveStyle('color: rgb(97, 100, 241)');
  });

  it('destaque de rota ativa: "Créditos & Faturamento" em /creditos-faturamento', () => {
    renderSidebar('/creditos-faturamento');
    const item = screen.getByText('Créditos & Faturamento').closest('a');
    expect(item).toHaveStyle('background-color: rgba(97, 100, 241, 0.1)');
    expect(item).toHaveStyle('color: rgb(97, 100, 241)');
  });

  it('destaque de rota ativa: "Contas de Desenvolvedores" em /contas-desenvolvedores', () => {
    renderSidebar('/contas-desenvolvedores');
    const item = screen.getByText('Contas de Desenvolvedores').closest('a');
    expect(item).toHaveStyle('background-color: rgba(97, 100, 241, 0.1)');
    expect(item).toHaveStyle('color: rgb(97, 100, 241)');
  });

  it('destaque de rota ativa: "Detalhe da Demanda" em /demands/:id', () => {
    renderSidebar('/demands/dem-1');
    const item = screen.getByText('Detalhe da Demanda').closest('a');
    expect(item).toHaveStyle('background-color: rgba(97, 100, 241, 0.1)');
    expect(item).toHaveStyle('color: rgb(97, 100, 241)');
  });
});
