import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { Login } from './features/auth/Login.tsx';
import { ProjectsSelect } from './features/projects/ProjectsSelect';
import { DemandDetail } from './features/demands/DemandDetail';
import { ReviewResult } from './features/demands/ReviewResult';
import { CreditsBilling } from './features/credits/CreditsBilling';
import { Sidebar, defaultSidebarSections } from './features/layout/Sidebar';
import { DevelopersList } from './features/developers/DevelopersList';
import { DeveloperDetail } from './features/developers/DeveloperDetail';

/**
 * Shell da aplicação com roteamento (React Router v6).
 *
 * - Sem token: qualquer rota renderiza o Login.
 * - Com token: /projects é o Workspace (seletor de Projetos/Demandas) e
 *   /demands/:id renderiza o detalhe de uma Demanda.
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
            <Route path="/developers" element={<AuthLayout><DevelopersList /></AuthLayout>} />
            <Route path="/developers/:id" element={<AuthLayout><DeveloperDetail /></AuthLayout>} />
            <Route path="/" element={<Navigate to="/projects" replace />} />
          </>
        )}
      </Routes>
    </BrowserRouter>
  );
}
