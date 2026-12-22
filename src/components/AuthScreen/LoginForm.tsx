import { Form, Input, Button, Checkbox, Alert, Divider } from 'antd';
import { LockOutlined, UserOutlined, MailOutlined } from '@ant-design/icons';
import { useAuth } from '../../hooks/useAuth';
import { FormInstance } from 'antd/es/form';

interface LoginFormProps {
  form: FormInstance;
  onFinish: (values: { identifier: string; password: string }) => void;
  loading: boolean;
}

export default function LoginForm({ form, onFinish, loading }: LoginFormProps) {
  const { loginWithEmail } = useAuth();

  const handleSubmit = async (values: { identifier: string; password: string }) => {
    await loginWithEmail(values.identifier, values.password);
    onFinish(values);
  };

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={handleSubmit}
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

      <Button
        type="default"
        block
        size="large"
        icon={<MailOutlined />}
        onClick={() => {}}
        disabled
      >
        Entrar com Google
      </Button>
    </Form>
  );
}