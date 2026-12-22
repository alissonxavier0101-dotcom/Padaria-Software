/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ConfigProvider } from 'antd';
import ptBR from 'antd/locale/pt_BR';
import { getPadariaTheme } from './theme/antdTheme';
import { AuthProvider } from './hooks/useAuth';
import { ThemeProvider, useTheme } from './hooks/useTheme';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import { AuthScreen } from './components/AuthScreen';
import { useAuth } from './hooks/useAuth';
import './App.css';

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

  return (
    <ConfigProvider theme={getPadariaTheme(currentTheme)} locale={ptBR}>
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