import { Card, Form, Input, Button, Alert, Divider, Typography, Space, Modal, message } from 'antd';
import { UserOutlined, LockOutlined, MailOutlined, CheckCircleOutlined, UnlockOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import LoginForm from './LoginForm';
import GoogleLoginBtn from './GoogleLoginBtn';

export default function AuthScreen() {
  const { user, loading: authLoading, loginWithGoogle, loginWithEmail, sendPasswordResetEmail } = useAuth();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--ant-bg-layout)',
        }}
      >
        <Typography.Text>Carregando...</Typography.Text>
      </div>
    );
  }

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await loginWithGoogle();
    } catch (e: any) {
      setError(e.message || 'Erro ao fazer login com Google');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (values: { identifier: string; password: string }) => {
    setLoading(true);
    setError(null);
    try {
      await loginWithEmail(values.identifier, values.password);
    } catch (e: any) {
      setError(e.message || 'Erro ao fazer login');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    setResetEmail('');
    setResetModalOpen(true);
  };

  const handleSendResetEmail = async () => {
    if (!resetEmail.trim()) {
      message.warning('Informe seu e-mail para recuperar a senha.');
      return;
    }
    setResetLoading(true);
    try {
      await sendPasswordResetEmail(resetEmail.trim());
      message.success('E-mail de recuperação enviado! Verifique sua caixa de entrada.');
      setResetModalOpen(false);
    } catch (e: any) {
      message.error(e?.message || 'Não foi possível enviar o e-mail de recuperação.');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '24px 16px',
        background: 'var(--ant-bg-layout)',
      }}
    >
      <Card
        style={{
          width: '100%',
          maxWidth: 420,
          borderRadius: 16,
          boxShadow: '0 8px 32px rgba(0,0,0,0.08)',
          border: '1px solid var(--ant-border)',
        }}
        styles={{ body: { padding: 0 } }}
      >
        <div style={{ textAlign: 'center', padding: '28px 20px 12px' }}>
          <div
            style={{
              width: 80,
              height: 80,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #c86d2d, #b05a1f)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
              boxShadow: '0 4px 16px rgba(200, 109, 45, 0.3)',
            }}
          >
            <UserOutlined style={{ fontSize: 36, color: '#fff' }} />
          </div>
          <Typography.Title level={3} style={{ margin: 0, color: 'var(--ant-text)' }}>
            Padaria da Rô
          </Typography.Title>
          <Typography.Text type="secondary" style={{ marginTop: 8, display: 'block' }}>
            Gestão de Custos e Insumos para Padaria Artesanal
          </Typography.Text>
        </div>

        <div style={{ padding: '0 20px 20px' }}>
          {error && (
            <Alert
              message={error}
              type="error"
              showIcon
              style={{ marginBottom: 16 }}
              closable
              onClose={() => setError(null)}
            />
          )}

          <div style={{ marginBottom: 24 }}>
            <GoogleLoginBtn onClick={handleGoogleLogin} loading={loading} />
          </div>

          <Divider dashed>ou entre com usuário e senha</Divider>

          <LoginForm form={form} onFinish={handleEmailLogin} loading={loading} onForgotPassword={handleForgotPassword} />
        </div>

        <div style={{ padding: '8px 20px 20px', borderTop: '1px solid var(--ant-border)', marginTop: 8 }}>
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Button
              type="text"
              icon={<CheckCircleOutlined />}
              block
              onClick={() => {}}
              disabled
            >
              Modo Demonstração (em breve)
            </Button>
          </Space>
        </div>
      </Card>

      <Typography.Text type="secondary" style={{ marginTop: 20, fontSize: 12 }}>
        O painel e os insumos só podem ser acessados após login.
      </Typography.Text>

      {/* Modal de recuperação de senha */}
      <Modal
        open={resetModalOpen}
        onOk={handleSendResetEmail}
        onCancel={() => setResetModalOpen(false)}
        title="Recuperar senha"
        width={400}
        confirmLoading={resetLoading}
        okText="Enviar e-mail"
        cancelText="Cancelar"
        centered
      >
        <Form
          layout="vertical"
          initialValues={{ email: resetEmail }}
          onValuesChange={(_, values) => setResetEmail(values.email || '')}
        >
          <Form.Item
            name="email"
            label="E-mail cadastrado"
            rules={[
              { required: true, message: 'Informe seu e-mail' },
              { type: 'email', message: 'Informe um e-mail válido' },
            ]}
          >
            <Input
              prefix={<MailOutlined style={{ color: 'var(--ant-text-tertiary)' }} />}
              placeholder="seu@email.com"
              autoComplete="email"
            />
          </Form.Item>
          <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 8 }}>
            Enviaremos um link para redefinir sua senha.
          </Typography.Text>
        </Form>
      </Modal>
    </div>
  );
}