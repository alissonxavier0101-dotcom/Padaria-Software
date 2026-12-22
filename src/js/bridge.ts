/**
 * Bridge entre módulos JS legados e React hooks
 * Este arquivo expõe as funções JS existentes para uso nos hooks React
 */

// Importar módulos JS existentes
import './bootstrap.js';

// Tipos para TypeScript
declare global {
  interface Window {
    // Insumos
    loadInsumos: () => Promise<any[]>;
    createInsumo: (data: any) => Promise<void>;
    updateInsumo: (id: string, data: any) => Promise<void>;
    deleteInsumo: (id: string) => Promise<void>;

    // Fornecedores
    loadFornecedores: () => Promise<any[]>;
    createFornecedor: (data: any) => Promise<void>;
    updateFornecedor: (id: string, data: any) => Promise<void>;
    deleteFornecedor: (id: string) => Promise<void>;

    // Receitas
    loadReceitas: () => Promise<any[]>;
    createReceita: (data: any) => Promise<void>;
    updateReceita: (id: string, data: any) => Promise<void>;
    deleteReceita: (id: string) => Promise<void>;

    // Produção
    loadProducoes: () => Promise<any[]>;
    createProducao: (data: any) => Promise<void>;
    updateProducao: (id: string, data: any) => Promise<void>;
    deleteProducao: (id: string) => Promise<void>;

    // Vendas
    loadVendas: () => Promise<any[]>;
    createVenda: (data: any) => Promise<void>;

    // Pedidos
    loadPedidos: () => Promise<any[]>;
    createPedido: (data: any) => Promise<void>;
    updatePedido: (id: string, data: any) => Promise<void>;
    deletePedido: (id: string) => Promise<void>;

    // Clientes
    loadClientes: () => Promise<any[]>;
    createCliente: (data: any) => Promise<void>;
    updateCliente: (id: string, data: any) => Promise<void>;
    deleteCliente: (id: string) => Promise<void>;

    // Auth
    loginWithGoogle: () => Promise<void>;
    loginWithEmail: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
    getCurrentUser: () => Promise<any>;
  }
}

// Função para aguardar o bootstrap completar
export async function waitForBootstrap(): Promise<void> {
  return new Promise((resolve) => {
    const checkBootstrap = () => {
      if ((window as any).bootstrapReady) {
        resolve();
      } else {
        setTimeout(checkBootstrap, 50);
      }
    };
    checkBootstrap();
  });
}

// Exportar funções de compatibilidade
export const legacyApi = {
  // Insumos
  loadInsumos: () => (window as any).loadInsumos?.(),
  createInsumo: (data: any) => (window as any).createInsumo?.(data),
  updateInsumo: (id: string, data: any) => (window as any).updateInsumo?.(id, data),
  deleteInsumo: (id: string) => (window as any).deleteInsumo?.(id),

  // Fornecedores
  loadFornecedores: () => (window as any).loadFornecedores?.(),
  createFornecedor: (data: any) => (window as any).createFornecedor?.(data),
  updateFornecedor: (id: string, data: any) => (window as any).updateFornecedor?.(id, data),
  deleteFornecedor: (id: string) => (window as any).deleteFornecedor?.(id),

  // Auth
  loginWithGoogle: () => (window as any).loginWithGoogle?.(),
  loginWithEmail: (email: string, password: string) => (window as any).loginWithEmail?.(email, password),
  logout: () => (window as any).logout?.(),
  getCurrentUser: () => (window as any).getCurrentUser?.(),
};

export default legacyApi;