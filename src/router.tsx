import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { Spin } from 'antd';
import { Layout } from './components/Layout';

// Base path do GitHub Pages / Vite
const BASE_PATH = '/Padaria-Software';

// Lazy load dos módulos - Code Splitting
const InsumosPage = lazy(() => import('./components/modules/Insumos').then(m => ({ default: m.InsumosPage })));
const FornecedoresPage = lazy(() => import('./components/modules/Fornecedores').then(m => ({ default: m.FornecedoresPage })));
const ReceitasPage = lazy(() => import('./components/modules/Receitas').then(m => ({ default: m.ReceitasPage })));
const ProducaoPage = lazy(() => import('./components/modules/Producao').then(m => ({ default: m.ProducaoPage })));
const VendasPage = lazy(() => import('./components/modules/Vendas').then(m => ({ default: m.VendasPage })));
const PedidosPage = lazy(() => import('./components/modules/Pedidos').then(m => ({ default: m.PedidosPage })));
const ClientesPage = lazy(() => import('./components/modules/Clientes').then(m => ({ default: m.ClientesPage })));
const FinanceiroPage = lazy(() => import('./components/modules/Financeiro').then(m => ({ default: m.FinanceiroPage })));
const ReactDocsSearchPage = lazy(() => import('./docs-react/ReactDocsSearch').then(m => ({ default: m.ReactDocsSearch })));

// Wrapper com Suspense para lazy loading
const LazyWrapper = ({ children }: { children: React.ReactNode }) => (
  <Suspense fallback={<Spin size="large" style={{ display: 'flex', justifyContent: 'center', padding: 48 }} />}>
    {children}
  </Suspense>
);

export const router = createBrowserRouter([
  {
    path: BASE_PATH,
    element: <Layout />,
    children: [
      { index: true, element: <LazyWrapper><InsumosPage /></LazyWrapper> },
      { path: 'insumos', element: <LazyWrapper><InsumosPage /></LazyWrapper> },
      { path: 'fornecedores', element: <LazyWrapper><FornecedoresPage /></LazyWrapper> },
      { path: 'receitas', element: <LazyWrapper><ReceitasPage /></LazyWrapper> },
      { path: 'producao', element: <LazyWrapper><ProducaoPage /></LazyWrapper> },
      { path: 'vendas', element: <LazyWrapper><VendasPage /></LazyWrapper> },
      { path: 'pedidos', element: <LazyWrapper><PedidosPage /></LazyWrapper> },
      { path: 'clientes', element: <LazyWrapper><ClientesPage /></LazyWrapper> },
      { path: 'financeiro', element: <LazyWrapper><FinanceiroPage /></LazyWrapper> },
      { path: 'react-docs', element: <LazyWrapper><ReactDocsSearchPage /></LazyWrapper> },
    ],
  },
], {
  future: {
    v7_startTransition: true,
  } as any,
});

export default function Router() {
  return <RouterProvider router={router} />;
}