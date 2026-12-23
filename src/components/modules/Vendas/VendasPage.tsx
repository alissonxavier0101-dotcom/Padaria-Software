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
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SearchOutlined,
  ShoppingOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import PageHeader from '../../common/PageHeader';
import ModalWrapper from '../../common/ModalWrapper';
import { useClientes, useProducoes, useReceitas, useVendas } from '../../../hooks/useModules';
import {
  firestoreModules,
  type ClienteRecord,
  type ProducaoRecord,
  type ReceitaRecord,
  type VendaRecord,
} from '../../../services/firestoreModules';
import {
  FORMA_PAGAMENTO_LABELS,
  FORMA_PAGAMENTO_OPTIONS,
  STATUS_VENDA_COLORS,
  STATUS_VENDA_LABELS,
  STATUS_VENDA_OPTIONS,
  formatDateBR,
  round2,
  todayISO,
} from '../../../utils/format';
import { validarDataISO, validarDataNaoFutura, paraNumeroBR } from '../../../utils/validation';
import { formatarMoeda } from '../../../utils/costCalculator';


import { obterCustosInsumosProduto } from '../../../utils/adapters';
import { validarEdicaoVenda, validarVenda } from '../../../utils/validation';
import { correspondeBusca } from '../../../utils/search';
import { vendaEstaPaga } from '../../../utils/finance';

interface VendaFormValues {
  produtoId?: string;
  clienteId?: string;
  quantidade?: number;
  valorUnitario?: number;
  data?: Dayjs;
  formaPagamento?: string;
  status?: string;
}

function produtoOptions(receitas: ReceitaRecord[]) {
  return receitas.map((r) => ({
    value: r.id,
    label: `${r.nome} — ${formatarMoeda(Number(r.precoVendaPraticado || r.precoVendaSugerido || 0))}`,
  }));
}

function clienteOptions(clientes: ClienteRecord[]) {
  return [
    { value: '', label: 'Cliente avulso' },
    ...clientes.map((c) => ({ value: c.id, label: c.nome })),
  ];
}

function VendaCreateModal({
  open,
  onClose,
  receitas,
  clientes,
}: {
  open: boolean;
  onClose: () => void;
  receitas: ReceitaRecord[];
  clientes: ClienteRecord[];
}) {
  const [form] = Form.useForm<VendaFormValues>();
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({
      produtoId: undefined,
      clienteId: '',
      quantidade: 1,
      valorUnitario: undefined,
      data: dayjs(),
      formaPagamento: 'pix',
      status: 'pago',
    });
    setSubmitting(false);
  }, [open, form]);

  const selectedProductId = Form.useWatch('produtoId', form);
  const quantidade = Form.useWatch('quantidade', form);
  const valorUnitario = Form.useWatch('valorUnitario', form);
  const receitaSelecionada = receitas.find((r) => r.id === selectedProductId);

  const handleProductChange = (id: string) => {
    const receita = receitas.find((r) => r.id === id);
    if (receita) {
      form.setFieldsValue({
        valorUnitario: Number(receita.precoVendaPraticado || receita.precoVendaSugerido || 0),
      });
    }
  };

  const handleSubmit = async () => {
    if (submitting) return;
    let values: VendaFormValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const receita = receitas.find((r) => r.id === values.produtoId);
    const cliente = values.clienteId ? clientes.find((c) => c.id === values.clienteId) : null;
    const dataISO = values.data ? values.data.format('YYYY-MM-DD') : '';
    const qtd = paraNumeroBR(values.quantidade);
    const preco = paraNumeroBR(values.valorUnitario);
    if (!Number.isFinite(qtd) || qtd <= 0) {
      form.setFields([{ name: 'quantidade', errors: ['Informe uma quantidade válida.'] }]);
      message.warning('Informe uma quantidade válida.');
      return;
    }
    if (!Number.isFinite(preco) || preco < 0) {
      form.setFields([{ name: 'valorUnitario', errors: ['Informe um valor unitário válido.'] }]);
      message.warning('Informe um valor unitário válido.');
      return;
    }
    const erros = validarVenda({
      produtoId: values.produtoId,
      produtoNome: receita?.nome || '',
      clienteId: values.clienteId || '',
      clienteNome: cliente?.nome || 'Cliente avulso',
      quantidade: qtd,
      valorUnitario: preco,
      data: dataISO,
      formaPagamento: values.formaPagamento,
      status: values.status,
    });
    if (!receita) erros.produto = 'Selecione um produto válido.';
    if (values.clienteId && !cliente) erros.cliente = 'O cliente selecionado não foi encontrado.';
    if (Object.keys(erros).length > 0) {
      form.setFields(
        Object.entries(erros).map(([name, error]) => ({ name: name as keyof VendaFormValues, errors: [error] }))
      );
      message.error('Verifique os campos destacados antes de salvar.');
      return;
    }

    setSubmitting(true);
    setSaving(true);
    try {
      await firestoreModules.createVenda({
        produtoId: receita!.id,
        produtoNome: receita!.nome,
        clienteId: cliente?.id || '',
        clienteNome: cliente?.nome || 'Cliente avulso',
        quantidade: qtd,
        valorUnitario: preco,
        valorTotal: round2(qtd * preco),
        custoUnitario: Number(receita!.custoUnitario || 0),
        custosInsumos: obterCustosInsumosProduto(receita!),
        data: dataISO,
        formaPagamento: values.formaPagamento,
        status: values.status,
      });
      message.success('Venda registrada com sucesso.');
      onClose();
    } catch (error: any) {
      message.error(error?.message || 'Não foi possível registrar a venda.');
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
      title="Nova Venda"
      confirmText="Registrar venda"
      loading={saving}
      width={600}
      destroyOnHidden={false}
      forceRender
    >
      <Form form={form} layout="vertical" requiredMark="optional" autoComplete="off">
        <Form.Item
          name="produtoId"
          label="Produto"
          rules={[{ required: true, message: 'Selecione um produto.' }]}
        >
          <Select
            showSearch
            placeholder="Selecione uma receita/produto"
            options={produtoOptions(receitas)}
            optionFilterProp="label"
            onChange={handleProductChange}
            notFoundContent="Nenhuma receita cadastrada"
          />
        </Form.Item>

        {receitaSelecionada && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message={`Custo unitário: ${formatarMoeda(Number(receitaSelecionada.custoUnitario || 0))} · Rendimento: ${receitaSelecionada.rendimento} ${receitaSelecionada.rendimentoUnidade}`}
            description={`Preço sugerido: ${formatarMoeda(Number(receitaSelecionada.precoVendaSugerido || 0))}`}
          />
        )}

        <Form.Item name="clienteId" label="Cliente">
          <Select
            showSearch
            placeholder="Cliente avulso"
            options={clienteOptions(clientes)}
            optionFilterProp="label"
          />
        </Form.Item>

        <Row gutter={12}>
          <Col xs={24} sm={8}>
            <Form.Item
              name="quantidade"
              label="Quantidade"
              rules={[{ required: true, message: 'Informe a quantidade.' }]}
            >
              <BrazilianInputNumber min={0.01} step={1} style={{ width: '100%' }} inputMode="decimal" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item
              name="valorUnitario"
              label="Valor unitário (R$)"
              rules={[{ required: true, message: 'Informe o valor unitário.' }]}
            >
              <BrazilianInputNumber min={0} step={0.01} precision={2} style={{ width: '100%' }} inputMode="decimal" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item
              name="data"
              label="Data"
              rules={[
                { required: true, message: 'Informe a data.' },
                ({ getFieldValue }: { getFieldValue: (name: string) => any }) => {
                  const value = getFieldValue('data');
                  if (!value) return Promise.resolve();
                  const dateStr = value ? formatDayjs(value, 'YYYY-MM-DD') : '';
                  const err = validarDataNaoFutura(dateStr, todayISO(), 'data da venda');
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
                disabledDate={(current) => current && current.isAfter(dayjs(), 'day')}
              />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item
              name="formaPagamento"
              label="Forma de pagamento"
              rules={[{ required: true, message: 'Selecione a forma de pagamento.' }]}
            >
              <Select options={FORMA_PAGAMENTO_OPTIONS} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              name="status"
              label="Status"
              rules={[{ required: true, message: 'Selecione o status.' }]}
            >
              <Select options={STATUS_VENDA_OPTIONS} />
            </Form.Item>
          </Col>
        </Row>

        {Number(quantidade) > 0 && Number(valorUnitario) >= 0 && (
          <Typography.Text type="secondary">
            Total da venda:{' '}
            <Typography.Text strong>
              {formatarMoeda(round2(Number(quantidade || 0) * Number(valorUnitario || 0)))}
            </Typography.Text>
          </Typography.Text>
        )}
      </Form>
    </ModalWrapper>
  );
}

function VendaEditModal({
  open,
  onClose,
  venda,
  receitas,
  clientes,
  producoes,
}: {
  open: boolean;
  onClose: () => void;
  venda: VendaRecord | null;
  receitas: ReceitaRecord[];
  clientes: ClienteRecord[];
  producoes: ProducaoRecord[];
}) {
  const [form] = Form.useForm<VendaFormValues>();
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const isProduction = venda?.origem === 'producao';

  useEffect(() => {
    if (!open || !venda) return;
    form.resetFields();
    form.setFieldsValue({
      produtoId: venda.produtoId,
      clienteId: venda.clienteId || '',
      quantidade: Number(venda.quantidade) || 1,
      valorUnitario: Number(venda.valorUnitario) || 0,
      data: venda.data ? dayjs(venda.data) : dayjs(),
      formaPagamento: venda.formaPagamento || 'nao_informado',
      status: venda.status || 'pago',
    });
    setSubmitting(false);
  }, [open, venda, form]);

  const selectedProductId = Form.useWatch('produtoId', form);
  const quantidade = Form.useWatch('quantidade', form);
  const valorUnitario = Form.useWatch('valorUnitario', form);

  const handleSubmit = async () => {
    if (!venda || submitting) return;
    let values: VendaFormValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const selectedProductIdValue = isProduction ? venda.produtoId : values.produtoId;
    const produtoAlterado = !isProduction && selectedProductIdValue !== venda.produtoId;
    const receita = receitas.find((item) => item.id === selectedProductIdValue);
    const produtoFallback = !produtoAlterado
      ? { id: venda.produtoId, nome: venda.produtoNome, custoUnitario: venda.custoUnitario }
      : null;
    const produto = receita || produtoFallback;
    const cliente = values.clienteId ? clientes.find((c) => c.id === values.clienteId) : null;
    const dataISO = values.data ? values.data.format('YYYY-MM-DD') : '';
    const qtd = paraNumeroBR(values.quantidade);
    const preco = paraNumeroBR(values.valorUnitario);
    if (!Number.isFinite(qtd) || qtd <= 0) {
      form.setFields([{ name: 'quantidade', errors: ['Informe uma quantidade válida.'] }]);
      message.warning('Informe uma quantidade válida.');
      return;
    }
    if (!Number.isFinite(preco) || preco < 0) {
      form.setFields([{ name: 'valorUnitario', errors: ['Informe um valor unitário válido.'] }]);
      message.warning('Informe um valor unitário válido.');
      return;
    }

    const erros = validarEdicaoVenda(
      {
        quantidade: qtd,
        valorUnitario: preco,
        data: dataISO,
        formaPagamento: values.formaPagamento,
        status: values.status,
      },
      { producao: isProduction }
    );
    if (!produto || !produto.id) {
      erros.produto = isProduction
        ? 'A receita vinculada a esta produção não está disponível.'
        : 'Selecione um produto válido para a venda.';
    }
    if (isProduction && venda.producaoId && !producoes.some((p) => p.id === venda.producaoId)) {
      // A produção pode ainda estar carregando; o Firestore valida o vínculo no transaction.
    }
    if (values.clienteId && !cliente) {
      erros.cliente = 'O cliente selecionado não foi encontrado.';
    }
    if (Object.keys(erros).length > 0) {
      form.setFields(
        Object.entries(erros).map(([name, error]) => ({ name: name as keyof VendaFormValues, errors: [error] }))
      );
      message.error('Verifique os campos destacados antes de salvar.');
      return;
    }

    const custoUnitario = isProduction
      ? Number(venda.custoUnitario || 0)
      : Number(receita?.custoUnitario ?? venda.custoUnitario ?? 0);
    const custosInsumos = isProduction
      ? venda.custosInsumos
      : receita
        ? obterCustosInsumosProduto(receita)
        : venda.custosInsumos;

    setSubmitting(true);
    setSaving(true);
    try {
      await firestoreModules.updateVenda(
        venda.id,
        {
          produtoId: produto!.id,
          produtoNome: produto!.nome || 'Produto',
          clienteId: cliente?.id || '',
          clienteNome: cliente?.nome || 'Cliente avulso',
          quantidade: qtd,
          valorUnitario: preco,
          valorTotal: round2(qtd * preco),
          formaPagamento: values.formaPagamento,
          data: dataISO,
          status: values.status,
          custoUnitario,
          custosInsumos,
        },
        { productionLinked: Boolean(isProduction), producaoId: venda.producaoId }
      );
      message.success(
        isProduction
          ? 'Venda atualizada e sincronizada com a produção.'
          : 'Venda atualizada com sucesso.'
      );
      onClose();
    } catch (error: any) {
      message.error(error?.message || 'Não foi possível atualizar a venda.');
    } finally {
      setSaving(false);
      setSubmitting(false);
    }
  };

  const receitaAtual = receitas.find((r) => r.id === (isProduction ? venda?.produtoId : selectedProductId));

  return (
    <ModalWrapper
      open={open}
      onClose={onClose}
      onConfirm={handleSubmit}
      title="Editar Venda"
      confirmText="Salvar alterações"
      loading={saving}
      width={600}
      destroyOnHidden={false}
      forceRender
    >
      {venda && (
        <Form form={form} layout="vertical" requiredMark="optional" autoComplete="off">
          {isProduction && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 16 }}
              message="Venda vinculada a uma produção"
              description="O produto não pode ser alterado. Quantidade, preço, cliente, pagamento, data e status serão sincronizados com a produção."
            />
          )}
          <Form.Item
            name="produtoId"
            label="Produto"
            rules={[{ required: true, message: 'Selecione um produto.' }]}
          >
            <Select
              showSearch
              disabled={isProduction}
              placeholder="Selecione uma receita/produto"
              options={produtoOptions(receitas)}
              optionFilterProp="label"
              onChange={(id) => {
                const receita = receitas.find((r) => r.id === id);
                if (receita) {
                  form.setFieldsValue({
                    valorUnitario: Number(receita.precoVendaPraticado || receita.precoVendaSugerido || 0),
                  });
                }
              }}
            />
          </Form.Item>

          {receitaAtual && (
            <Typography.Paragraph type="secondary" style={{ marginTop: -8 }}>
              Custo unitário atual: {formatarMoeda(Number(receitaAtual.custoUnitario || 0))}
            </Typography.Paragraph>
          )}

          <Form.Item name="clienteId" label="Cliente">
            <Select showSearch placeholder="Cliente avulso" options={clienteOptions(clientes)} optionFilterProp="label" />
          </Form.Item>

          <Row gutter={12}>
            <Col xs={24} sm={8}>
              <Form.Item
                name="quantidade"
                label="Quantidade"
                rules={[{ required: true, message: 'Informe a quantidade.' }]}
              >
                <BrazilianInputNumber
                  min={0.01}
                  step={isProduction ? 0.01 : 1}
                  style={{ width: '100%' }}
                  inputMode="decimal"
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                name="valorUnitario"
                label="Valor unitário (R$)"
                rules={[{ required: true, message: 'Informe o valor unitário.' }]}
              >
                <BrazilianInputNumber min={0} step={0.01} precision={2} style={{ width: '100%' }} inputMode="decimal" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                name="data"
                label="Data"
                rules={[
                  { required: true, message: 'Informe a data.' },
                  ({ getFieldValue }: { getFieldValue: (name: string) => any }) => {
                    const value = getFieldValue('data');
                    if (!value) return Promise.resolve();
                    const dateStr = value ? formatDayjs(value, 'YYYY-MM-DD') : '';
                    const err = validarDataNaoFutura(dateStr, todayISO(), 'data da venda');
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
                  disabledDate={(current) => current && current.isAfter(dayjs(), 'day')}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="formaPagamento"
                label="Forma de pagamento"
                rules={[{ required: true, message: 'Selecione a forma de pagamento.' }]}
              >
                <Select options={FORMA_PAGAMENTO_OPTIONS} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="status"
                label="Status"
                rules={[{ required: true, message: 'Selecione o status.' }]}
              >
                <Select options={STATUS_VENDA_OPTIONS} />
              </Form.Item>
            </Col>
          </Row>

          {Number(quantidade) > 0 && Number(valorUnitario) >= 0 && (
            <Typography.Text type="secondary">
              Novo total:{' '}
              <Typography.Text strong>
                {formatarMoeda(round2(Number(quantidade || 0) * Number(valorUnitario || 0)))}
              </Typography.Text>
            </Typography.Text>
          )}
        </Form>
      )}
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

export default function VendasPage() {
  const { data: vendas, loading, error, refresh } = useVendas();
  const { data: receitas } = useReceitas();
  const { data: clientes } = useClientes();
  const { data: producoes } = useProducoes();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [paymentFilter, setPaymentFilter] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<VendaRecord | null>(null);

  const pageSize = 9;

  const filtered = useMemo(() => {
    return vendas.filter((venda) => {
      if (statusFilter && venda.status !== statusFilter) return false;
      if (paymentFilter && venda.formaPagamento !== paymentFilter) return false;
      return correspondeBusca(search, [venda.produtoNome, venda.clienteNome, venda.data, venda.formaPagamento]);
    });
  }, [vendas, search, statusFilter, paymentFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, paymentFilter]);

  const paged = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page]
  );

  const metricas = useMemo(() => {
    const pagas = vendas.filter(vendaEstaPaga);
    const faturamento = pagas.reduce((soma, v) => soma + Number(v.valorTotal || 0), 0);
    const aReceber = vendas
      .filter((v) => !vendaEstaPaga(v) && v.status !== 'cancelado')
      .reduce((soma, v) => soma + Number(v.valorTotal || 0), 0);
    const ticket = pagas.length > 0 ? faturamento / pagas.length : 0;
    return { faturamento, aReceber, ticket };
  }, [vendas]);

  const handleDelete = async (venda: VendaRecord) => {
    try {
      await firestoreModules.deleteVenda(venda.id);
      message.success('Venda excluída.');
    } catch (e: any) {
      message.error(e?.message || 'Não foi possível excluir a venda.');
    }
  };

  return (
    <div>
      <PageHeader
        title="Vendas"
        subtitle="Registre vendas diretas, acompanhe o faturamento e o status dos pagamentos"
        action={
          <Button type="primary" size="large" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
            Nova Venda
          </Button>
        }
      />

      {error && (
        <Alert
          type="error"
          showIcon
          message="Erro ao carregar vendas"
          description={error}
          action={<Button size="small" onClick={refresh}>Tentar novamente</Button>}
          style={{ marginBottom: 16 }}
        />
      )}

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={12} lg={6}>
          <Card size="small" className="kpi-card">
            <Statistic title="Vendas" value={vendas.length} prefix={<ShoppingOutlined />} loading={loading} />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card size="small" className="kpi-card">
            <Statistic title="Faturamento pago" value={formatarMoeda(metricas.faturamento)} loading={loading} />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card size="small" className="kpi-card">
            <Statistic title="Ticket médio" value={formatarMoeda(metricas.ticket)} loading={loading} />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card size="small" className="kpi-card">
            <Statistic
              title="A receber"
              value={formatarMoeda(metricas.aReceber)}
              valueStyle={{ color: metricas.aReceber > 0 ? '#d48806' : undefined }}
              loading={loading}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        <Row gutter={[8, 8]} style={{ marginBottom: 16 }}>
          <Col xs={24} md={10}>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Buscar por produto, cliente ou data..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Col>
          <Col xs={12} md={7}>
            <Select
              allowClear
              style={{ width: '100%' }}
              placeholder="Status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={STATUS_VENDA_OPTIONS}
            />
          </Col>
          <Col xs={12} md={7}>
            <Select
              allowClear
              style={{ width: '100%' }}
              placeholder="Forma de pagamento"
              value={paymentFilter}
              onChange={setPaymentFilter}
              options={FORMA_PAGAMENTO_OPTIONS}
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
          <Empty description={vendas.length === 0 ? 'Nenhuma venda registrada' : 'Nenhuma venda encontrada'}>
            {vendas.length === 0 && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
                Registrar primeira venda
              </Button>
            )}
          </Empty>
        ) : (
          <>
            <Row gutter={[12, 12]}>
              {paged.map((venda) => {
                const lucro = Number(venda.valorTotal || 0) - Number(venda.custoUnitario || 0) * Number(venda.quantidade || 0);
                return (
                  <Col xs={24} sm={12} xl={8} key={venda.id}>
                    <Card
                      size="small"
                      title={
                        <Space size={6} wrap>
                          <Typography.Text strong ellipsis style={{ maxWidth: 190 }}>
                            {venda.produtoNome}
                          </Typography.Text>
                          <Tag color={STATUS_VENDA_COLORS[venda.status] || 'default'} style={{ marginInlineEnd: 0 }}>
                            {STATUS_VENDA_LABELS[venda.status] || venda.status}
                          </Tag>
                          {venda.origem === 'producao' && (
                            <Tag color="purple" style={{ marginInlineEnd: 0 }}>
                              Produção
                            </Tag>
                          )}
                        </Space>
                      }
                      extra={
                        <Space size={4}>
                          <Button
                            type="text"
                            size="small"
                            icon={<EditOutlined />}
                            aria-label={`Editar venda de ${venda.produtoNome}`}
                            onClick={() => setEditing(venda)}
                          />
                          <Popconfirm
                            title="Excluir venda?"
                            description={
                              venda.origem === 'producao'
                                ? 'Esta venda está vinculada a uma produção. A produção não será removida.'
                                : `"${venda.produtoNome}" será removida do histórico.`
                            }
                            okText="Excluir"
                            cancelText="Cancelar"
                            okButtonProps={{ danger: true }}
                            onConfirm={() => handleDelete(venda)}
                          >
                            <Button
                              type="text"
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                              aria-label={`Excluir venda de ${venda.produtoNome}`}
                            />
                          </Popconfirm>
                        </Space>
                      }
                    >
                      <Space direction="vertical" size={4} style={{ width: '100%' }}>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {formatDateBR(venda.data)} · {venda.clienteNome || 'Cliente avulso'}
                        </Typography.Text>
                        <Typography.Text>
                          {Number(venda.quantidade || 0)} × {formatarMoeda(Number(venda.valorUnitario || 0))} ={' '}
                          <Typography.Text strong>{formatarMoeda(Number(venda.valorTotal || 0))}</Typography.Text>
                        </Typography.Text>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {FORMA_PAGAMENTO_LABELS[venda.formaPagamento] || venda.formaPagamento || 'Não informado'}
                        </Typography.Text>
                        {venda.status === 'pago' && (
                          <Typography.Text style={{ fontSize: 12, color: lucro >= 0 ? '#389e0d' : '#cf1322' }}>
                            Lucro estimado: {formatarMoeda(lucro)}
                          </Typography.Text>
                        )}
                      </Space>
                    </Card>
                  </Col>
                );
              })}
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

      <VendaCreateModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        receitas={receitas}
        clientes={clientes}
      />

      <VendaEditModal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        venda={editing}
        receitas={receitas}
        clientes={clientes}
        producoes={producoes}
      />
    </div>
  );
}
