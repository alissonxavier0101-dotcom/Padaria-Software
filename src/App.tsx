/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ConfigProvider } from 'antd';
import ptBR from 'antd/es/locale/pt_BR';
import { getPadariaTheme } from './theme/antdTheme';
import { AuthProvider } from './hooks/useAuth';
import { ThemeProvider, useTheme } from './hooks/useTheme';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import { AuthScreen } from './components/AuthScreen';
import { useAuth } from './hooks/useAuth';
import { VALIDATE_MESSAGES_PT_BR } from './utils/antdLocale';
import { exposeAppVersion } from './utils/version';
import './App.css';

exposeAppVersion();

// Mensagens estáticas (message/Modal.confirm) são renderizadas fora da árvore
// React do app; o holderRender garante locale e validação em pt-BR também nelas.
ConfigProvider.config({
  holderRender: (children) => (
    <ConfigProvider
      locale={ptBR}
      form={{ validateMessages: VALIDATE_MESSAGES_PT_BR }}
    >
      {children}
    </ConfigProvider>
  ),
});

function AppContent() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--ant-bg-layout)',
      }}>
        <div style={{ textAlign: 'center' }}>
          <div className="loading-spinner" style={{ margin: '0 auto 16px' }} />
          <p style={{ color: 'var(--ant-text-secondary)' }}>Carregando Padaria da Rô...</p>
        </div>
      </div>
    );
  }

  return user ? <RouterProvider router={router} /> : <AuthScreen />;
}

function ThemedApp() {
  const { theme: currentTheme } = useTheme();
  const themeConfig = getPadariaTheme(currentTheme);

  return (
    <ConfigProvider
      theme={themeConfig}
      locale={ptBR}
      form={{ validateMessages: VALIDATE_MESSAGES_PT_BR }}
    >
      <AppContent />
    </ConfigProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ThemedApp />
      </AuthProvider>
    </ThemeProvider>
  );
}
