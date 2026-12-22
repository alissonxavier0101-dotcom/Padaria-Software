import { Form, Input, Button, Alert, Divider, Typography } from 'antd';
import { LockOutlined, UserOutlined, MailOutlined, UnlockOutlined } from '@ant-design/icons';
import { FormInstance } from 'antd/es/form';

interface LoginFormProps {
  form: FormInstance;
  onFinish: (values: { identifier: string; password: string }) => void;
  loading: boolean;
  onForgotPassword?: () => void;
}

export default function LoginForm({ form, onFinish, loading, onForgotPassword }: LoginFormProps) {
  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={onFinish}
      style={{ width: '100%', marginTop: 16 }}
    >
      <Form.Item
        name="identifier"
        label="Usuário ou E-mail"
        rules={[{ required: true, message: 'Informe seu usuário ou e-mail' }]}
      >
        <Input
          prefix={<UserOutlined style={{ color: 'var(--ant-text-tertiary)' }} />}
          placeholder="robakery ou seu e-mail"
          autoComplete="username"
        />
      </Form.Item>

      <Form.Item
        name="password"
        label="Senha"
        rules={[{ required: true, message: 'Informe sua senha' }]}
      >
        <Input
          prefix={<LockOutlined style={{ color: 'var(--ant-text-tertiary)' }} />}
          type="password"
          placeholder="Sua senha"
          autoComplete="current-password"
        />
      </Form.Item>

      <Form.Item>
        <Button
          type="primary"
          htmlType="submit"
          block
          size="large"
          loading={loading}
          style={{ marginBottom: 16 }}
        >
          Entrar
        </Button>
      </Form.Item>

      <Divider dashed>ou</Divider>

      <Typography.Text
        type="secondary"
        style={{ display: 'block', textAlign: 'center', marginBottom: 12, cursor: 'pointer', color: '#1677ff' }}
        onClick={onForgotPassword}
      >
        <UnlockOutlined style={{ marginRight: 6 }} /> Esqueci minha senha
      </Typography.Text>
    </Form>
  );
}