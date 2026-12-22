import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Avatar,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  Popconfirm,
  Row,
  Skeleton,
  Space,
  Statistic,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  DeleteOutlined,
  HistoryOutlined,
  PhoneOutlined,
  PlusOutlined,
  SearchOutlined,
  TeamOutlined,
  UserAddOutlined,
  WhatsAppOutlined,
} from '@ant-design/icons';
import PageHeader from '../../common/PageHeader';
import ModalWrapper from '../../common/ModalWrapper';
import { useClientes, useVendas } from '../../../hooks/useModules';
import { firestoreModules, type ClienteRecord, type VendaRecord } from '../../../services/firestoreModules';
import { validarCliente, validarTelefone } from '../../../utils/validation';
import {
  FORMA_PAGAMENTO_LABELS,
  STATUS_VENDA_COLORS,
  STATUS_VENDA_LABELS,
  formatDateBR,
  maskPhone,
  whatsappLink,
} from '../../../utils/format';
import { formatarMoeda } from '../../../utils/costCalculator';
import { correspondeBusca } from '../../../utils/search';
import { vendaEstaPaga } from '../../../utils/finance';

interface ClienteFormValues {
  nome: string;
  telefone: string;
}

function ClienteFormModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const [form] = Form.useForm<ClienteFormValues>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      form.resetFields();
      form.setFieldsValue({ nome: '', telefone: '' });
    }
  }, [open, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const payload = { nome: values.nome.trim(), telefone: (values.telefone || '').trim() };
      const errors = validarCliente(payload);
      if (Object.keys(errors).length > 0) {
        form.setFields(
          Object.entries(errors).map(([name, error]) => ({ name: name as keyof ClienteFormValues, errors: [error] }))
        );
        return;
      }
      setSaving(true);
      const id = await firestoreModules.createCliente(payload);
      message.success('Cliente cadastrado com sucesso.');
      onSaved(id);
      onClose();
    } catch (error: any) {
      if (error?.errorFields) return;
      message.error(error?.message || 'Não foi possível cadastrar o cliente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalWrapper
      open={open}
      onClose={onClose}
      onConfirm={handleSubmit}
      title="Novo Cliente"
      confirmText="Cadastrar cliente"
      loading={saving}
      width={480}
      destroyOnHidden={false}
      forceRender
    >
      <Form form={form} layout="vertical" requiredMark="optional" autoComplete="off">
        <Form.Item
          name="nome"
          label="Nome do cliente"
          rules={[
            { required: true, whitespace: true, message: 'Informe o nome do cliente.' },
            { max: 100, message: 'O nome deve ter no máximo 100 caracteres.' },
          ]}
        >
          <Input placeholder="Ex.: Maria da Silva" maxLength={100} prefix={<UserAddOutlined />} />
        </Form.Item>
        <Form.Item
          name="telefone"
          label="Telefone (WhatsApp)"
          extra="Informe DDD + número. Ex.: (11) 99999-9999"
          rules={[
            { required: true, message: 'Informe o telefone do cliente.' },
            {
              validator: (_, value) => {
                if (!value) return Promise.resolve();
                const error = validarTelefone(value);
                return error ? Promise.reject(new Error(error)) : Promise.resolve();
              },
            },
          ]}
        >
          <Input
            placeholder="(11) 99999-9999"
            inputMode="tel"
            prefix={<PhoneOutlined />}
            maxLength={20}
            onChange={(e) => form.setFieldValue('telefone', maskPhone(e.target.value))}
          />
        </Form.Item>
      </Form>
    </ModalWrapper>
  );
}

export default function ClientesPage() {
  const { data: clientes, loading, error, refresh } = useClientes();
  const { data: vendas } = useVendas();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [historyCliente, setHistoryCliente] = useState<ClienteRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const vendasPorCliente = useMemo(() => {
    const map = new Map<string, VendaRecord[]>();
    vendas
      .filter((v) => v.status !== 'cancelado')
      .forEach((venda) => {
        if (!venda.clienteId) return;
        const list = map.get(venda.clienteId) || [];
        list.push(venda);
        map.set(venda.clienteId, list);
      });
    map.forEach((list) => list.sort((a, b) => String(b.data || '').localeCompare(String(a.data || ''))));
    return map;
  }, [vendas]);

  const filtered = useMemo(
    () =>
      clientes.filter((c) => correspondeBusca(search, [c.nome, c.telefone])),
    [clientes, search]
  );

  const totalComprado = useMemo(() => {
    return clientes.reduce((soma, cliente) => {
      const compras = vendasPorCliente.get(cliente.id) || [];
      return soma + compras.filter(vendaEstaPaga).reduce((acc, v) => acc + Number(v.valorTotal || 0), 0);
    }, 0);
  }, [clientes, vendasPorCliente]);

  const clientesComCompras = useMemo(
    () => clientes.filter((c) => (vendasPorCliente.get(c.id) || []).length > 0).length,
    [clientes, vendasPorCliente]
  );

  const historicoCliente = useMemo(() => {
    if (!historyCliente) return [];
    return vendasPorCliente.get(historyCliente.id) || [];
  }, [historyCliente, vendasPorCliente]);

  const handleDeleteCliente = async (cliente: ClienteRecord) => {
    setDeletingId(cliente.id);
    try {
      await firestoreModules.deleteCliente(cliente.id);
      message.success('Cliente excluído.');
      if (historyCliente?.id === cliente.id) setHistoryCliente(null);
    } catch (error: any) {
      message.error(error?.message || 'Não foi possível excluir o cliente.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Clientes"
        subtitle="Cadastro de clientes, contato via WhatsApp e histórico de compras"
        action={
          <Button type="primary" size="large" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
            Novo Cliente
          </Button>
        }
      />

      {error && (
        <Alert
          type="error"
          showIcon
          message="Erro ao carregar clientes"
          description={error}
          action={<Button size="small" onClick={refresh}>Tentar novamente</Button>}
          style={{ marginBottom: 16 }}
        />
      )}

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={8}>
          <Card size="small" className="kpi-card">
            <Statistic title="Clientes" value={clientes.length} prefix={<TeamOutlined />} loading={loading} />
          </Card>
        </Col>
        <Col xs={12} md={8}>
          <Card size="small" className="kpi-card">
            <Statistic title="Com compras" value={clientesComCompras} loading={loading} />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card size="small" className="kpi-card">
            <Statistic
              title="Total pago pelos clientes"
              value={formatarMoeda(totalComprado)}
              loading={loading}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Buscar por nome ou telefone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ marginBottom: 16 }}
        />

        {loading ? (
          <Row gutter={[12, 12]}>
            {[1, 2, 3].map((i) => (
              <Col xs={24} sm={12} lg={8} key={i}>
                <Card size="small"><Skeleton active paragraph={{ rows: 2 }} /></Card>
              </Col>
            ))}
          </Row>
        ) : filtered.length === 0 ? (
          <Empty description={clientes.length === 0 ? 'Nenhum cliente cadastrado' : 'Nenhum cliente encontrado'}>
            {clientes.length === 0 && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
                Cadastrar cliente
              </Button>
            )}
          </Empty>
        ) : (
          <Row gutter={[12, 12]}>
            {filtered.map((cliente) => {
              const compras = vendasPorCliente.get(cliente.id) || [];
              const totalPago = compras
                .filter(vendaEstaPaga)
                .reduce((soma, v) => soma + Number(v.valorTotal || 0), 0);
              const wa = whatsappLink(cliente.nome, cliente.telefone);
              return (
                <Col xs={24} sm={12} lg={8} key={cliente.id}>
                  <Card size="small">
                    <Space align="start" style={{ width: '100%' }} size={10}>
                      <Avatar icon={<TeamOutlined />} style={{ backgroundColor: 'var(--ant-color-primary)', flexShrink: 0 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <Typography.Text strong ellipsis style={{ display: 'block' }}>
                          {cliente.nome}
                        </Typography.Text>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          <PhoneOutlined /> {cliente.telefone || '—'}
                        </Typography.Text>
                        <div style={{ marginTop: 4 }}>
                          <Tag color="blue">
                            {compras.length} {compras.length === 1 ? 'compra' : 'compras'}
                          </Tag>
                          <Tag color={totalPago > 0 ? 'success' : 'default'}>
                            {formatarMoeda(totalPago)}
                          </Tag>
                        </div>
                      </div>
                    </Space>
                    <Space wrap size={8} style={{ marginTop: 12 }}>
                      {wa ? (
                        <Button
                          size="small"
                          icon={<WhatsAppOutlined />}
                          href={wa}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          WhatsApp
                        </Button>
                      ) : (
                        <Button size="small" icon={<WhatsAppOutlined />} disabled>
                          WhatsApp
                        </Button>
                      )}
                      <Button
                        size="small"
                        icon={<HistoryOutlined />}
                        onClick={() => setHistoryCliente(cliente)}
                        disabled={compras.length === 0}
                      >
                        Histórico
                      </Button>
                      <Popconfirm
                        title="Excluir cliente?"
                        description={
                          compras.length > 0
                            ? 'O cadastro será removido, mas o histórico de vendas será mantido.'
                            : 'Esta ação não pode ser desfeita.'
                        }
                        okText="Excluir"
                        cancelText="Cancelar"
                        okButtonProps={{ danger: true }}
                        onConfirm={() => handleDeleteCliente(cliente)}
                      >
                        <Button
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                          loading={deletingId === cliente.id}
                          aria-label={`Excluir cliente ${cliente.nome}`}
                        >
                          Excluir
                        </Button>
                      </Popconfirm>
                    </Space>
                  </Card>
                </Col>
              );
            })}
          </Row>
        )}
      </Card>

      <ClienteFormModal open={modalOpen} onClose={() => setModalOpen(false)} onSaved={() => undefined} />

      <ModalWrapper
        open={Boolean(historyCliente)}
        onClose={() => setHistoryCliente(null)}
        title={historyCliente ? `Histórico de ${historyCliente.nome}` : 'Histórico'}
        width={620}
        footer={
          <Button onClick={() => setHistoryCliente(null)}>Fechar</Button>
        }
      >
        {historyCliente && (
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Typography.Text type="secondary">
              <PhoneOutlined /> {historyCliente.telefone || 'Telefone não informado'}
            </Typography.Text>
            {historicoCliente.length === 0 ? (
              <Empty description="Nenhuma compra registrada." image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              historicoCliente.map((venda) => (
                <Card size="small" key={venda.id}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <Typography.Text strong>
                        {formatDateBR(venda.data)} · {Number(venda.quantidade || 0)} × {venda.produtoNome || 'Produto'}
                      </Typography.Text>
                      <div>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {FORMA_PAGAMENTO_LABELS[venda.formaPagamento] || venda.formaPagamento || 'Pagamento não informado'}
                          {venda.origem === 'producao' ? ' · Produção' : ''}
                        </Typography.Text>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <Typography.Text strong>{formatarMoeda(Number(venda.valorTotal || 0))}</Typography.Text>
                      <div>
                        <Tag color={STATUS_VENDA_COLORS[venda.status] || 'default'} style={{ marginInlineEnd: 0 }}>
                          {STATUS_VENDA_LABELS[venda.status] || venda.status || 'Pago'}
                        </Tag>
                      </div>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </Space>
        )}
      </ModalWrapper>
    </div>
  );
}
