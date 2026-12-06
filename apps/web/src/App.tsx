import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { Login } from './features/auth/Login.tsx';
import { ProjectsSelect } from './features/projects/ProjectsSelect';
import { DemandDetail } from './features/demands/DemandDetail';
import { ReviewResult } from './features/demands/ReviewResult';
import { CreditsBilling } from './features/credits/CreditsBilling';
import { Sidebar, defaultSidebarSections } from './features/layout/Sidebar';
import { DevelopersList } from './features/developers/DevelopersList';
import { DeveloperDetail } from './features/developers/DeveloperDetail';
import { useAuth } from './main.tsx';

type Role = 'Admin' | 'Developer';

/**
 * Renderiza os filhos apenas quando o usuário autenticado é Admin.
 * Qualquer outro papel (ou ausência de token) exibe uma mensagem de acesso
 * negado, refletindo no front-end a proteção @Roles(Role.Admin) do backend
 * (CA2 — Desenvolvedor não consegue acessar /developers).
 *
 * O papel do usuário vem do AuthContext (definido após o fluxo OAuth em
 * main.tsx), em vez de ser decodido localmente a partir do JWT.
 */
function AdminOnly({ children }: { children: React.ReactNode }) {
  const { role } = useAuth();
  if (role !== 'Admin') {
    return (
      <div
        role="alert"
        style={{
          padding: '24px',
          color: '#DC2626',
          fontFamily: 'Inter, system-ui, sans-serif',
          textAlign: 'center',
        }}>
        Acesso negado: esta área é exclusiva para Administradores.
      </div>
    );
  }
  return <>{children}</>;
}

/**
 * Shell da aplicação com roteamento (React Router v6).
 *
 * - Sem token: qualquer rota renderiza o Login.
 * - Com token: /projects é o Workspace (seletor de Projetos/Demandas) e
 *   /demands/:id renderiza o detalhe de uma Demanda.
 * - As rotas /developers e /developers/:id são protegidas por AdminOnly:
 *   apenas usuários com role 'Admin' as acessam (CA2).
 */
function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'row', flex: 1, minHeight: 0 }}>
      <Sidebar sections={defaultSidebarSections} />
      <main style={{ flex: 1, width: '100%', minHeight: 0, padding: '0 24px 24px 0' }}>{children}</main>
    </div>
  );
}

export default function App() {
  const token = localStorage.getItem('token');

  return (
    <BrowserRouter>
      <Routes>
        {!token ? (
          <>
            <Route path="/login" element={<Login />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </>
        ) : (
          <>
            {/* Já autenticado: acessar /login volta para o Workspace */}
            <Route path="/login" element={<Navigate to="/projects" replace />} />
            <Route path="/projects" element={<ProjectsSelect />} />
            <Route path="/demands/:id" element={<AuthLayout><DemandDetail /></AuthLayout>} />
            <Route path="/revisao-resultado/:demandId/:taskId" element={<AuthLayout><ReviewResult /></AuthLayout>} />
            <Route path="/creditos-faturamento" element={<AuthLayout><CreditsBilling /></AuthLayout>} />
            <Route
              path="/developers"
              element={<AdminOnly><AuthLayout><DevelopersList /></AuthLayout></AdminOnly>}
            />
            <Route
              path="/developers/:id"
              element={<AdminOnly><AuthLayout><DeveloperDetail /></AuthLayout></AdminOnly>}
            />
            <Route path="/" element={<Navigate to="/projects" replace />} />
          </>
        )}
      </Routes>
    </BrowserRouter>
  );
}
