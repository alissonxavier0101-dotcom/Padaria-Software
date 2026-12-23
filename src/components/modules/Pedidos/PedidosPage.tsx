import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Form,
  Input,
  Pagination,
  Popconfirm,
  Row,
  Select,
  Skeleton,
  Space,
  Statistic,
  Tag,
  Typography,
  message,
} from 'antd';
import { BrazilianInputNumber } from '../../common';
import {
  CalendarOutlined,
  DeleteOutlined,
  FileTextOutlined,
  PlusOutlined,
  SearchOutlined,
  UserOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import PageHeader from '../../common/PageHeader';
import ModalWrapper from '../../common/ModalWrapper';
import { useClientes, usePedidos, useReceitas } from '../../../hooks/useModules';
import {
  firestoreModules,
  type ClienteRecord,
  type PedidoRecord,
  type ReceitaRecord,
} from '../../../services/firestoreModules';
import {
  STATUS_PEDIDO_COLORS,
  STATUS_PEDIDO_LABELS,
  STATUS_PEDIDO_OPTIONS,
  formatDateBR,
  todayISO,
} from '../../../utils/format';
import { validarPedido, validarDataISO, validarDataNaoFutura, paraNumeroBR } from '../../../utils/validation';


import { correspondeBusca } from '../../../utils/search';

interface PedidoFormValues {
  clienteId?: string;
  produtoId?: string;
  quantidade?: number;
  dataEntrega?: Dayjs;
  status?: string;
  observacoes?: string;
}

function PedidoCreateModal({
  open,
  onClose,
  clientes,
  receitas,
}: {
  open: boolean;
  onClose: () => void;
  clientes: ClienteRecord[];
  receitas: ReceitaRecord[];
}) {
  const [form] = Form.useForm<PedidoFormValues>();
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({
      clienteId: undefined,
      produtoId: undefined,
      quantidade: 1,
      dataEntrega: dayjs().add(1, 'day'),
      status: 'pendente',
      observacoes: '',
    });
    setSubmitting(false);
  }, [open, form]);

  const handleSubmit = async () => {
    if (submitting) return;
    let values: PedidoFormValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const cliente = clientes.find((c) => c.id === values.clienteId);
    const receita = receitas.find((r) => r.id === values.produtoId);
    const dataEntrega = values.dataEntrega ? values.dataEntrega.format('YYYY-MM-DD') : '';
    const quantidade = paraNumeroBR(values.quantidade);
    if (!Number.isFinite(quantidade) || quantidade <= 0) {
      form.setFields([{ name: 'quantidade', errors: ['Informe uma quantidade válida.'] }]);
      message.warning('Informe uma quantidade válida.');
      return;
    }
    const erros = validarPedido({
      clienteId: values.clienteId,
      clienteNome: cliente?.nome || '',
      produtoId: values.produtoId,
      produtoNome: receita?.nome || '',
      quantidade,
      dataEntrega,
      status: values.status,
      observacoes: values.observacoes || '',
    });
    if (values.clienteId && !cliente) erros.cliente = 'O cliente selecionado não foi encontrado.';
    if (values.produtoId && !receita) erros.produto = 'O produto selecionado não foi encontrado.';
    if (Object.keys(erros).length > 0) {
      form.setFields(
        Object.entries(erros).map(([name, error]) => ({ name: name as keyof PedidoFormValues, errors: [error] }))
      );
      message.error('Verifique os campos destacados antes de salvar.');
      return;
    }

    setSubmitting(true);
    setSaving(true);
    try {
      await firestoreModules.createPedido({
        clienteId: cliente!.id,
        clienteNome: cliente!.nome,
        produtoId: receita!.id,
        produtoNome: receita!.nome,
        quantidade,
        dataEntrega,
        status: values.status || 'pendente',
        observacoes: (values.observacoes || '').trim(),
      });
      message.success('Encomenda cadastrada com sucesso.');
      onClose();
    } catch (error: any) {
      message.error(error?.message || 'Não foi possível cadastrar a encomenda.');
    } finally {
      setSaving(false);
      setSubmitting(false);
    }
  };

  return (
    <ModalWrapper
      open={open}
      onClose={onClose}
      onConfirm={handleSubmit}
      title="Nova Encomenda"
      confirmText="Cadastrar encomenda"
      loading={saving}
      width={600}
      destroyOnHidden={false}
      forceRender
    >
      <Form form={form} layout="vertical" requiredMark="optional" autoComplete="off">
        {clientes.length === 0 && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message="Cadastre um cliente antes de criar uma encomenda."
          />
        )}
        <Form.Item
          name="clienteId"
          label="Cliente"
          rules={[{ required: true, message: 'Selecione um cliente.' }]}
        >
          <Select
            showSearch
            placeholder="Selecione o cliente"
            options={clientes.map((c) => ({ value: c.id, label: `${c.nome} — ${c.telefone || 'sem telefone'}` }))}
            optionFilterProp="label"
            notFoundContent="Nenhum cliente cadastrado"
          />
        </Form.Item>

        <Form.Item
          name="produtoId"
          label="Produto"
          rules={[{ required: true, message: 'Selecione um produto.' }]}
        >
          <Select
            showSearch
            placeholder="Selecione a receita/produto"
            options={receitas.map((r) => ({ value: r.id, label: r.nome }))}
            optionFilterProp="label"
            notFoundContent="Nenhuma receita cadastrada"
          />
        </Form.Item>

        <Row gutter={12}>
          <Col xs={24} sm={8}>
            <Form.Item
              name="quantidade"
              label="Quantidade"
              rules={[{ required: true, message: 'Informe a quantidade.' }]}
            >
              <BrazilianInputNumber min={1} precision={0} step={1} style={{ width: '100%' }} inputMode="numeric" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item
              name="dataEntrega"
              label="Data de entrega"
              rules={[
                { required: true, message: 'Informe a data de entrega.' },
                ({ getFieldValue }: { getFieldValue: (name: string) => any }) => {
                  const value = getFieldValue('dataEntrega');
                  if (!value) return Promise.resolve();
                  const dateStr = value ? formatDayjs(value, 'YYYY-MM-DD') : '';
                  const err = validarDataNaoFutura(dateStr, todayISO(), 'data de entrega');
                  if (err) {
                    message.warning(err);
                    return Promise.reject(new Error(err));
                  }
                  return Promise.resolve();
                }
              ] as any}
            >
              <DatePicker
                format="DD/MM/YYYY"
                style={{ width: '100%' }}
                allowClear={false}
                disabledDate={(current) => current && current.isBefore(dayjs(), 'day')}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item
              name="status"
              label="Status"
              rules={[{ required: true, message: 'Selecione o status.' }]}
            >
              <Select options={STATUS_PEDIDO_OPTIONS} />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item
          name="observacoes"
          label="Observações"
          rules={[{ max: 300, message: 'As observações devem ter no máximo 300 caracteres.' }]}
        >
          <Input.TextArea
            rows={3}
            maxLength={300}
            showCount
            placeholder="Ex.: recheio, embalagem para presente, horário de retirada..."
          />
        </Form.Item>
      </Form>
    </ModalWrapper>
  );
}

const formatDayjs = (d: any, fmt?: string): string => {
  if (!d) return '';
  if (typeof d.format === 'function') {
    const result = d.format(fmt);
    return typeof result === 'string' ? result : String(result);
  }
  return '';
};

export default function PedidosPage() {
  const { data: pedidos, loading, error, refresh } = usePedidos();
  const { data: clientes } = useClientes();
  const { data: receitas } = useReceitas();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const pageSize = 12;

  const filtered = useMemo(() => {
    return pedidos.filter((pedido) => {
      if (statusFilter && pedido.status !== statusFilter) return false;
      return correspondeBusca(search, [
        pedido.clienteNome,
        pedido.produtoNome,
        pedido.dataEntrega,
        pedido.observacoes,
      ]);
    });
  }, [pedidos, search, statusFilter]);

  useEffect(() => setPage(1), [search, statusFilter]);

  const paged = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page]
  );

  const counts = useMemo(() => {
    const base: Record<string, number> = { pendente: 0, produzido: 0, entregue: 0, pago: 0 };
    pedidos.forEach((p) => {
      base[p.status] = (base[p.status] || 0) + 1;
    });
    return base;
  }, [pedidos]);

  const handleStatusChange = async (pedido: PedidoRecord, status: string) => {
    if (status === pedido.status) return;
    setUpdatingId(pedido.id);
    try {
      await firestoreModules.updatePedidoStatus(pedido.id, status);
      message.success('Status da encomenda atualizado.');
    } catch (e: any) {
      message.error(e?.message || 'Não foi possível atualizar o status do pedido.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeletePedido = async (pedido: PedidoRecord) => {
    setDeletingId(pedido.id);
    try {
      await firestoreModules.deletePedido(pedido.id);
      message.success('Encomenda excluída.');
    } catch (e: any) {
      message.error(e?.message || 'Não foi possível excluir a encomenda.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Encomendas"
        subtitle="Gerencie pedidos sob encomenda, prazos de entrega e status"
        action={
          <Button type="primary" size="large" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
            Nova Encomenda
          </Button>
        }
      />

      {error && (
        <Alert
          type="error"
          showIcon
          message="Erro ao carregar encomendas"
          description={error}
          action={<Button size="small" onClick={refresh}>Tentar novamente</Button>}
          style={{ marginBottom: 16 }}
        />
      )}

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Card size="small" className="kpi-card">
            <Statistic title="Encomendas" value={pedidos.length} prefix={<FileTextOutlined />} loading={loading} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small" className="kpi-card">
            <Statistic title="Pendentes" value={counts.pendente || 0} loading={loading} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small" className="kpi-card">
            <Statistic title="Produzidos" value={counts.produzido || 0} loading={loading} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small" className="kpi-card">
            <Statistic title="Entregues / pagos" value={(counts.entregue || 0) + (counts.pago || 0)} loading={loading} />
          </Card>
        </Col>
      </Row>

      <Card>
        <Row gutter={[8, 8]} style={{ marginBottom: 16 }}>
          <Col xs={24} md={16}>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Buscar por cliente, produto ou observação..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Col>
          <Col xs={24} md={8}>
            <Select
              allowClear
              style={{ width: '100%' }}
              placeholder="Filtrar por status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={STATUS_PEDIDO_OPTIONS}
            />
          </Col>
        </Row>

        {loading ? (
          <Row gutter={[12, 12]}>
            {[1, 2, 3].map((i) => (
              <Col xs={24} sm={12} xl={8} key={i}>
                <Card size="small"><Skeleton active paragraph={{ rows: 3 }} /></Card>
              </Col>
            ))}
          </Row>
        ) : filtered.length === 0 ? (
          <Empty description={pedidos.length === 0 ? 'Nenhuma encomenda cadastrada' : 'Nenhuma encomenda encontrada'}>
            {pedidos.length === 0 && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
                Criar primeira encomenda
              </Button>
            )}
          </Empty>
        ) : (
          <>
            <Row gutter={[12, 12]}>
              {paged.map((pedido) => (
                <Col xs={24} sm={12} xl={8} key={pedido.id}>
                  <Card
                    size="small"
                    title={
                      <Space size={6} wrap>
                        <Typography.Text strong ellipsis style={{ maxWidth: 190 }}>
                          {pedido.produtoNome}
                        </Typography.Text>
                        <Tag color={STATUS_PEDIDO_COLORS[pedido.status] || 'default'} style={{ marginInlineEnd: 0 }}>
                          {STATUS_PEDIDO_LABELS[pedido.status] || pedido.status}
                        </Tag>
                      </Space>
                    }
                    extra={
                      <Popconfirm
                        title="Excluir encomenda?"
                        description="Esta ação não pode ser desfeita."
                        okText="Excluir"
                        cancelText="Cancelar"
                        okButtonProps={{ danger: true }}
                        onConfirm={() => handleDeletePedido(pedido)}
                      >
                        <Button
                          type="text"
                          danger
                          size="small"
                          icon={<DeleteOutlined />}
                          loading={deletingId === pedido.id}
                          aria-label={`Excluir encomenda ${pedido.clienteNome} ${pedido.produtoNome}`}
                        />
                      </Popconfirm>
                    }
                  >
                    <Space direction="vertical" size={6} style={{ width: '100%' }}>
                      <Typography.Text>
                        <UserOutlined /> {pedido.clienteNome}
                      </Typography.Text>
                      <Typography.Text type="secondary">
                        <CalendarOutlined /> Entrega: {formatDateBR(pedido.dataEntrega)} · {Number(pedido.quantidade || 0)} un.
                      </Typography.Text>
                      {pedido.observacoes && (
                        <Typography.Paragraph
                          type="secondary"
                          style={{ marginBottom: 0, fontSize: 13 }}
                          ellipsis={{ rows: 3, expandable: true, symbol: 'mais' }}
                        >
                          {pedido.observacoes}
                        </Typography.Paragraph>
                      )}
                      <div>
                        <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                          Atualizar status
                        </Typography.Text>
                        <Select
                          style={{ width: '100%' }}
                          size="middle"
                          value={pedido.status}
                          loading={updatingId === pedido.id}
                          disabled={updatingId === pedido.id}
                          options={STATUS_PEDIDO_OPTIONS}
                          onChange={(status) => handleStatusChange(pedido, status)}
                        />
                      </div>
                    </Space>
                  </Card>
                </Col>
              ))}
            </Row>
            {filtered.length > pageSize && (
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
                <Pagination
                  current={page}
                  pageSize={pageSize}
                  total={filtered.length}
                  showSizeChanger={false}
                  size="small"
                  onChange={setPage}
                />
              </div>
            )}
          </>
        )}
      </Card>

      <PedidoCreateModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        clientes={clientes}
        receitas={receitas}
      />
    </div>
  );
}
