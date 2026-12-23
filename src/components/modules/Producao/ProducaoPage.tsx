import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Collapse,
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
  FireOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import PageHeader from '../../common/PageHeader';
import ModalWrapper from '../../common/ModalWrapper';
import { useClientes, useProducoes, useReceitas } from '../../../hooks/useModules';
import { useInsumos } from '../../../hooks/useInsumos';
import {
  firestoreModules,
  type ClienteRecord,
  type ProducaoRecord,
  type ReceitaRecord,
} from '../../../services/firestoreModules';
import type { InsumoRecord } from '../../../services/firebase';
import {
  FORMA_PAGAMENTO_LABELS,
  FORMA_PAGAMENTO_OPTIONS,
  STATUS_VENDA_COLORS,
  STATUS_VENDA_LABELS,
  STATUS_VENDA_OPTIONS,
  formatDateBR,
  formatQuantity,
  round2,
  todayISO,
} from '../../../utils/format';
import { formatarMoeda } from '../../../utils/costCalculator';
import {
  insumoToStockRecord,
  receitaToStockRecord,
} from '../../../utils/adapters';
import { calcularBaixaEstoque } from '../../../utils/inventory';
import {
  calcularCustoRealProducao,
  calcularResultadoFinanceiroProducao,
  type ProductionCost,
} from '../../../utils/production';
import {
  validarEdicaoProducao,
  validarOpcao,
  validarProducao,
  validarTextoTamanho,
  validarDataISO,
  validarDataNaoFutura,
  paraNumeroBR,
  FORMAS_PAGAMENTO,
  STATUS_VENDA,
} from '../../../utils/validation';
import { correspondeBusca } from '../../../utils/search';

interface ProducaoPreview {
  baixas: ReturnType<typeof calcularBaixaEstoque>;
  custos: ProductionCost;
  quantidadeProduzida: number;
  precoVendaUnitario: number;
  faturamento: number;
  lucro: number;
  erro: string | null;
}

function calcularPreviewProducao(
  receita: ReceitaRecord | undefined,
  fornadas: number,
  precoVendaUnitario: number,
  insumos: InsumoRecord[],
  receitas: ReceitaRecord[]
): ProducaoPreview | null {
  if (!receita) return null;
  const quantidadeProduzida = Number(receita.rendimento || 0) * Number(fornadas || 0);
  const preco = Math.max(0, Number(precoVendaUnitario) || 0);
  try {
    if (!Number.isInteger(fornadas) || fornadas < 1) {
      throw new Error('Informe um número inteiro de fornadas maior que zero.');
    }
    const stockItems = insumos.map(insumoToStockRecord);
    const recipesStock = receitas.map(receitaToStockRecord);
    const baixas = calcularBaixaEstoque(receita.id, recipesStock, stockItems, fornadas);
    const custos = calcularCustoRealProducao(
      baixas,
      stockItems,
      { custoIndireto: receita.custoIndireto },
      fornadas,
      quantidadeProduzida
    );
    const resultado = calcularResultadoFinanceiroProducao(
      custos.custoReal,
      quantidadeProduzida,
      preco,
      fornadas
    );
    return {
      baixas,
      custos,
      quantidadeProduzida,
      precoVendaUnitario: preco,
      faturamento: resultado.faturamento,
      lucro: resultado.lucro,
      erro: null,
    };
  } catch (error: any) {
    return {
      baixas: [],
      custos: { custoInsumos: 0, custoIndireto: 0, custoReal: 0, custoUnitarioReal: 0 },
      quantidadeProduzida,
      precoVendaUnitario: preco,
      faturamento: 0,
      lucro: 0,
      erro: error?.message || 'Não foi possível calcular a produção.',
    };
  }
}

interface ProducaoFormValues {
  receitaId?: string;
  quantidade?: number;
  data?: Dayjs;
  clienteId?: string;
  formaPagamento?: string;
  precoVendaUnitario?: number;
}

function ProducaoCreateModal({
  open,
  onClose,
  receitas,
  insumos,
  clientes,
}: {
  open: boolean;
  onClose: () => void;
  receitas: ReceitaRecord[];
  insumos: InsumoRecord[];
  clientes: ClienteRecord[];
}) {
  const [form] = Form.useForm<ProducaoFormValues>();
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({
      receitaId: undefined,
      quantidade: 1,
      data: dayjs(),
      clienteId: '',
      formaPagamento: 'pix',
      precoVendaUnitario: 0,
    });
    setSubmitting(false);
  }, [open, form]);

  const receitaId = Form.useWatch('receitaId', form);
  const fornadasRaw = Form.useWatch('quantidade', form);
  const precoRaw = Form.useWatch('precoVendaUnitario', form);
  const fornadas = Number(fornadasRaw) || 0;
  const preco = Number(precoRaw) || 0;
  const receita = receitas.find((r) => r.id === receitaId);

  const preview = useMemo(
    () => calcularPreviewProducao(receita, fornadas, preco, insumos, receitas),
    [receita, fornadas, preco, insumos, receitas]
  );

  const insumoMap = useMemo(() => new Map(insumos.map((i) => [i.id, i])), [insumos]);

  const handleReceitaChange = (id: string) => {
    const receita = receitas.find((r) => r.id === id);
    if (receita) {
      form.setFieldsValue({
        precoVendaUnitario: Number(receita.precoVendaPraticado || receita.precoVendaSugerido || 0),
      });
    }
  };

  const handleSubmit = async () => {
    if (submitting) return;
    let values: ProducaoFormValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const receitaSel = receitas.find((r) => r.id === values.receitaId);
    const cliente = values.clienteId ? clientes.find((c) => c.id === values.clienteId) : null;
    const dataISO = values.data ? values.data.format('YYYY-MM-DD') : '';
    const qtdFornadas = paraNumeroBR(values.quantidade);
    const precoVenda = paraNumeroBR(values.precoVendaUnitario);
    if (!Number.isFinite(qtdFornadas) || qtdFornadas <= 0) {
      form.setFields([{ name: 'quantidade', errors: ['Informe uma quantidade válida.'] }]);
      message.warning('Informe uma quantidade válida.');
      return;
    }
    if (!Number.isFinite(precoVenda) || precoVenda < 0) {
      form.setFields([{ name: 'precoVendaUnitario', errors: ['Informe um preço de venda válido.'] }]);
      message.warning('Informe um preço de venda válido.');
      return;
    }
    const erros = validarProducao(
      {
        data: dataISO,
        quantidade: qtdFornadas,
        clienteId: values.clienteId || '',
        clienteNome: cliente?.nome || 'Cliente avulso',
        formaPagamento: values.formaPagamento,
      },
      todayISO()
    );
    if (!receitaSel) erros.receita = 'Selecione uma receita válida.';
    if (values.clienteId && !cliente) erros.cliente = 'O cliente selecionado não foi encontrado.';
    if (Object.keys(erros).length > 0) {
      const fieldMap: Record<string, keyof ProducaoFormValues> = {
        data: 'data',
        quantidade: 'quantidade',
        cliente: 'clienteId',
        formaPagamento: 'formaPagamento',
        receita: 'receitaId',
        preco: 'precoVendaUnitario',
      };
      form.setFields(
        Object.entries(erros).map(([key, error]) => ({
          name: fieldMap[key] || ('receitaId' as keyof ProducaoFormValues),
          errors: [error],
        }))
      );
      message.error('Verifique os campos destacados antes de salvar.');
      return;
    }

    const previewAtual = calcularPreviewProducao(receitaSel, qtdFornadas, precoVenda, insumos, receitas);
    if (!previewAtual || previewAtual.erro) {
      message.error(previewAtual?.erro || 'Não foi possível validar a produção.');
      return;
    }

    const insumosPayload = previewAtual.baixas.map((baixa) => {
      const insumo = insumoMap.get(baixa.id);
      const custoUnitario = Number(insumo?.unitCost || 0);
      return {
        id: baixa.id,
        nome: baixa.nome,
        quantidade: baixa.quantidadeNecessaria,
        unidade: baixa.unidade,
        custoUnitario,
        custo: round2(baixa.quantidadeNecessaria * custoUnitario),
      };
    });

    setSubmitting(true);
    setSaving(true);
    try {
      await firestoreModules.registrarProducao({
        receitaId: receitaSel!.id,
        receitaNome: receitaSel!.nome,
        quantidade: qtdFornadas,
        data: dataISO,
        quantidadeProduzida: previewAtual.quantidadeProduzida,
        unidadeProduzida: receitaSel!.rendimentoUnidade || 'unidades',
        precoVendaUnitario: precoVenda,
        custoInsumos: previewAtual.custos.custoInsumos,
        custoIndireto: previewAtual.custos.custoIndireto,
        custoReal: previewAtual.custos.custoReal,
        custoUnitarioReal: previewAtual.custos.custoUnitarioReal,
        insumos: insumosPayload,
        clienteId: cliente?.id || '',
        clienteNome: cliente?.nome || 'Cliente avulso',
        formaPagamento: values.formaPagamento || 'nao_informado',
        status: 'pago',
      });
      message.success(
        `Produção de ${receitaSel!.nome} registrada como venda. Estoque baixado e custo real de ${formatarMoeda(previewAtual.custos.custoReal)} calculado.`
      );
      onClose();
    } catch (error: any) {
      message.error(error?.message || 'Não foi possível registrar a produção.');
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
      title="Registrar Produção"
      confirmText="Confirmar produção"
      loading={saving}
      width={720}
      destroyOnHidden={false}
      forceRender
      okButtonProps={{ disabled: Boolean(preview?.erro) }}
    >
      <Form form={form} layout="vertical" requiredMark="optional" autoComplete="off">
        <Form.Item
          name="receitaId"
          label="Receita"
          rules={[{ required: true, message: 'Selecione a receita.' }]}
        >
          <Select
            showSearch
            placeholder="Selecione a receita para produzir"
            options={receitas.map((r) => ({ value: r.id, label: r.nome }))}
            optionFilterProp="label"
            onChange={handleReceitaChange}
            notFoundContent="Nenhuma receita cadastrada"
          />
        </Form.Item>

        {receita && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message={`Rende ${formatQuantity(receita.rendimento)} ${receita.rendimentoUnidade} por fornada · Custo unitário da receita: ${formatarMoeda(receita.custoUnitario)}`}
          />
        )}

        <Row gutter={12}>
          <Col xs={24} sm={8}>
            <Form.Item
              name="quantidade"
              label="Fornadas"
              rules={[{ required: true, message: 'Informe as fornadas.' }]}
            >
              <BrazilianInputNumber min={1} precision={0} step={1} style={{ width: '100%' }} inputMode="numeric" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item
              name="data"
              label="Data da produção"
              rules={[
                { required: true, message: 'Informe a data.' },
                ({ getFieldValue }: { getFieldValue: (name: string) => any }) => {
                  const value = getFieldValue('data');
                  if (!value) return Promise.resolve();
                  const dateStr = value ? formatDayjs(value, 'YYYY-MM-DD') : '';
                  const err = validarDataNaoFutura(dateStr, todayISO(), 'data da produção');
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
                disabledDate={(current) => Boolean(current && current.isAfter(dayjs(), 'day'))}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item
              name="precoVendaUnitario"
              label="Preço de venda unitário (R$)"
              rules={[{ required: true, message: 'Informe o preço de venda.' }]}
            >
              <BrazilianInputNumber min={0} step={0.01} precision={2} style={{ width: '100%' }} inputMode="decimal" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item name="clienteId" label="Cliente">
              <Select
                showSearch
                placeholder="Cliente avulso"
                options={[
                  { value: '', label: 'Cliente avulso' },
                  ...clientes.map((c) => ({ value: c.id, label: c.nome })),
                ]}
                optionFilterProp="label"
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              name="formaPagamento"
              label="Forma de pagamento"
              rules={[{ required: true, message: 'Selecione a forma de pagamento.' }]}
            >
              <Select options={FORMA_PAGAMENTO_OPTIONS} />
            </Form.Item>
          </Col>
        </Row>

        {receita && preview && (
          <Card size="small" title="Prévia da produção" style={{ marginTop: 4 }}>
            {preview.erro ? (
              <Alert type="error" showIcon message={preview.erro} />
            ) : (
              <Space direction="vertical" size={10} style={{ width: '100%' }}>
                <Typography.Text type="secondary">
                  Quantidade produzida: <strong>{formatQuantity(preview.quantidadeProduzida)}</strong>{' '}
                  {receita.rendimentoUnidade}
                </Typography.Text>
                <div style={{ maxHeight: 190, overflowY: 'auto' }}>
                  {preview.baixas.map((baixa) => (
                    <div
                      key={baixa.id}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        gap: 6,
                        padding: '6px 0',
                        borderBottom: '1px solid var(--ant-border)',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <Typography.Text>{baixa.nome}</Typography.Text>
                        <div>
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            Estoque atual {formatQuantity(baixa.quantidadeAtual)} → restante{' '}
                            {formatQuantity(Math.max(0, baixa.quantidadeAtual - baixa.quantidadeNecessaria))}{' '}
                            {baixa.unidade}
                          </Typography.Text>
                        </div>
                      </div>
                      <Typography.Text strong>
                        − {formatQuantity(baixa.quantidadeNecessaria)} {baixa.unidade}
                      </Typography.Text>
                    </div>
                  ))}
                </div>
                <Row gutter={[8, 8]}>
                  <Col xs={12} sm={6}>
                    <Statistic
                      title="Custo insumos"
                      value={formatarMoeda(preview.custos.custoInsumos)}
                      valueStyle={{ fontSize: 16 }}
                    />
                  </Col>
                  <Col xs={12} sm={6}>
                    <Statistic
                      title="Custo real"
                      value={formatarMoeda(preview.custos.custoReal)}
                      valueStyle={{ fontSize: 16 }}
                    />
                  </Col>
                  <Col xs={12} sm={6}>
                    <Statistic
                      title="Custo / un."
                      value={formatarMoeda(preview.custos.custoUnitarioReal)}
                      valueStyle={{ fontSize: 16 }}
                    />
                  </Col>
                  <Col xs={12} sm={6}>
                    <Statistic
                      title="Lucro est."
                      value={formatarMoeda(preview.lucro)}
                      valueStyle={{ fontSize: 16, color: preview.lucro >= 0 ? '#389e0d' : '#cf1322' }}
                    />
                  </Col>
                </Row>
              </Space>
            )}
          </Card>
        )}
      </Form>
    </ModalWrapper>
  );
}

interface ProducaoEditFormValues {
  data?: Dayjs;
  quantidadeProduzida?: number;
  precoVendaUnitario?: number;
  clienteId?: string;
  formaPagamento?: string;
  status?: string;
}

function ProducaoEditModal({
  open,
  onClose,
  producao,
  clientes,
}: {
  open: boolean;
  onClose: () => void;
  producao: ProducaoRecord | null;
  clientes: ClienteRecord[];
}) {
  const [form] = Form.useForm<ProducaoEditFormValues>();
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || !producao) return;
    form.resetFields();
    form.setFieldsValue({
      data: producao.data ? dayjs(producao.data) : dayjs(),
      quantidadeProduzida: Number(producao.quantidadeProduzida) || 1,
      precoVendaUnitario: Number(producao.precoVendaUnitario) || 0,
      clienteId: producao.clienteId || '',
      formaPagamento: producao.formaPagamento || 'nao_informado',
      status: producao.status || 'pago',
    });
    setSubmitting(false);
  }, [open, producao, form]);

  const handleSubmit = async () => {
    if (!producao || submitting) return;
    let values: ProducaoEditFormValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const dataISO = values.data ? values.data.format('YYYY-MM-DD') : '';
    const qtd = paraNumeroBR(values.quantidadeProduzida);
    const preco = paraNumeroBR(values.precoVendaUnitario);
    if (!Number.isFinite(qtd) || qtd <= 0) {
      form.setFields([{ name: 'quantidadeProduzida', errors: ['Informe uma quantidade válida.'] }]);
      message.warning('Informe uma quantidade válida.');
      return;
    }
    if (!Number.isFinite(preco) || preco < 0) {
      form.setFields([{ name: 'precoVendaUnitario', errors: ['Informe um preço válido.'] }]);
      message.warning('Informe um preço válido.');
      return;
    }
    const cliente = values.clienteId ? clientes.find((c) => c.id === values.clienteId) : null;
    const clienteNome = cliente?.nome || 'Cliente avulso';
    const erros = validarEdicaoProducao(
      { data: dataISO, quantidadeProduzida: qtd, precoVendaUnitario: preco },
      todayISO()
    );
    if (values.clienteId) {
      const erroCliente = validarTextoTamanho(values.clienteId, 'identificador do cliente', 128);
      const erroClienteNome = validarTextoTamanho(clienteNome, 'nome do cliente', 100);
      if (erroCliente || erroClienteNome) {
        erros.cliente = String(erroCliente || erroClienteNome);
      }
      if (!cliente) erros.cliente = 'O cliente selecionado não foi encontrado.';
    }
    const erroForma = validarOpcao(values.formaPagamento, FORMAS_PAGAMENTO, 'uma forma de pagamento');
    if (erroForma) erros.formaPagamento = erroForma;
    const erroStatus = validarOpcao(values.status, STATUS_VENDA, 'um status de venda');
    if (erroStatus) erros.status = erroStatus;
    if (Object.keys(erros).length > 0) {
      const fieldMap: Record<string, keyof ProducaoEditFormValues> = {
        data: 'data',
        quantidade: 'quantidadeProduzida',
        preco: 'precoVendaUnitario',
        cliente: 'clienteId',
        formaPagamento: 'formaPagamento',
        status: 'status',
      };
      form.setFields(
        Object.entries(erros).map(([key, error]) => ({
          name: fieldMap[key] || ('quantidadeProduzida' as keyof ProducaoEditFormValues),
          errors: [error],
        }))
      );
      message.error('Verifique os campos destacados antes de salvar.');
      return;
    }

    setSubmitting(true);
    setSaving(true);
    try {
      await firestoreModules.updateProducao(producao.id, {
        data: dataISO,
        quantidadeProduzida: qtd,
        precoVendaUnitario: preco,
        clienteId: cliente?.id || '',
        clienteNome,
        formaPagamento: values.formaPagamento,
        status: values.status,
      });
      message.success('Produção atualizada e venda vinculada sincronizada.');
      onClose();
    } catch (error: any) {
      message.error(error?.message || 'Não foi possível atualizar a produção.');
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
      title={producao ? `Editar produção · ${producao.receitaNome}` : 'Editar produção'}
      confirmText="Salvar alterações"
      loading={saving}
      width={600}
      destroyOnHidden={false}
      forceRender
    >
      {producao && (
        <Form form={form} layout="vertical" requiredMark="optional" autoComplete="off">
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message="Os dados serão sincronizados com a venda vinculada"
            description="Custo unitário real, valor total e custos de insumos são recalculados automaticamente."
          />
          <Row gutter={12}>
            <Col xs={24} sm={8}>
              <Form.Item name="data" label="Data" rules={[{ required: true, message: 'Informe a data.' }]}>
                <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} allowClear={false} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                name="quantidadeProduzida"
                label="Quantidade produzida"
                rules={[{ required: true, message: 'Informe a quantidade.' }]}
              >
                <BrazilianInputNumber min={0.01} step={0.01} style={{ width: '100%' }} inputMode="decimal" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                name="precoVendaUnitario"
                label="Preço venda unit. (R$)"
                rules={[{ required: true, message: 'Informe o preço.' }]}
              >
                <BrazilianInputNumber min={0} step={0.01} precision={2} style={{ width: '100%' }} inputMode="decimal" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="clienteId" label="Cliente">
                <Select
                  showSearch
                  placeholder="Cliente avulso"
                  options={[
                    { value: '', label: 'Cliente avulso' },
                    ...clientes.map((c) => ({ value: c.id, label: c.nome })),
                  ]}
                  optionFilterProp="label"
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="formaPagamento"
                label="Forma de pagamento"
                rules={[{ required: true, message: 'Selecione a forma de pagamento.' }]}
              >
                <Select options={FORMA_PAGAMENTO_OPTIONS} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="status"
            label="Status"
            rules={[{ required: true, message: 'Selecione o status.' }]}
          >
            <Select options={STATUS_VENDA_OPTIONS} />
          </Form.Item>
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

export default function ProducaoPage() {
  const { data: producoes, loading, error, refresh } = useProducoes();
  const { data: receitas } = useReceitas();
  const { insumos } = useInsumos();
  const { data: clientes } = useClientes();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<ProducaoRecord | null>(null);

  const pageSize = 9;

  const filtered = useMemo(
    () =>
      producoes.filter((p) =>
        correspondeBusca(search, [p.receitaNome, p.clienteNome, p.data, p.unidadeProduzida])
      ),
    [producoes, search]
  );

  useEffect(() => setPage(1), [search]);

  const paged = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page]
  );

  const metricas = useMemo(() => {
    const custoTotal = producoes.reduce((s, p) => s + Number(p.custoReal || 0), 0);
    const faturamento = producoes.reduce(
      (s, p) => s + Number(p.quantidadeProduzida || 0) * Number(p.precoVendaUnitario || 0),
      0
    );
    return { custoTotal, faturamento, lucro: faturamento - custoTotal };
  }, [producoes]);

  const handleDelete = async (producao: ProducaoRecord) => {
    try {
      await firestoreModules.deleteProducao(producao.id);
      message.success('Produção excluída, estoque restaurado e venda vinculada removida.');
    } catch (e: any) {
      message.error(e?.message || 'Não foi possível excluir a produção.');
    }
  };

  return (
    <div>
      <PageHeader
        title="Produção"
        subtitle="Registre fornadas, dê baixa automática no estoque e acompanhe custos reais"
        action={
          <Button type="primary" size="large" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
            Registrar Produção
          </Button>
        }
      />

      {error && (
        <Alert
          type="error"
          showIcon
          message="Erro ao carregar produções"
          description={error}
          action={<Button size="small" onClick={refresh}>Tentar novamente</Button>}
          style={{ marginBottom: 16 }}
        />
      )}

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={12} lg={6}>
          <Card size="small" className="kpi-card">
            <Statistic title="Produções" value={producoes.length} prefix={<FireOutlined />} loading={loading} />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card size="small" className="kpi-card">
            <Statistic title="Custo real acumulado" value={formatarMoeda(metricas.custoTotal)} loading={loading} />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card size="small" className="kpi-card">
            <Statistic title="Faturamento estimado" value={formatarMoeda(metricas.faturamento)} loading={loading} />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card size="small" className="kpi-card">
            <Statistic
              title="Lucro estimado"
              value={formatarMoeda(metricas.lucro)}
              valueStyle={{ color: metricas.lucro >= 0 ? '#389e0d' : '#cf1322' }}
              loading={loading}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Buscar por receita ou cliente..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ marginBottom: 16 }}
        />

        {loading ? (
          <Row gutter={[12, 12]}>
            {[1, 2, 3].map((i) => (
              <Col xs={24} sm={12} xl={8} key={i}>
                <Card size="small"><Skeleton active paragraph={{ rows: 3 }} /></Card>
              </Col>
            ))}
          </Row>
        ) : filtered.length === 0 ? (
          <Empty description={producoes.length === 0 ? 'Nenhuma produção registrada' : 'Nenhuma produção encontrada'}>
            {producoes.length === 0 && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
                Registrar primeira produção
              </Button>
            )}
          </Empty>
        ) : (
          <>
            <Row gutter={[12, 12]}>
              {paged.map((producao) => {
                const faturamento = Number(producao.quantidadeProduzida || 0) * Number(producao.precoVendaUnitario || 0);
                const lucro = faturamento - Number(producao.custoReal || 0);
                return (
                  <Col xs={24} sm={12} xl={8} key={producao.id}>
                    <Card
                      size="small"
                      title={
                        <Space size={6} wrap>
                          <Typography.Text strong ellipsis style={{ maxWidth: 180 }}>
                            {producao.receitaNome}
                          </Typography.Text>
                          <Tag color={STATUS_VENDA_COLORS[producao.status] || 'default'} style={{ marginInlineEnd: 0 }}>
                            {STATUS_VENDA_LABELS[producao.status] || producao.status}
                          </Tag>
                        </Space>
                      }
                      extra={
                        <Space size={4}>
                          <Button
                            type="text"
                            size="small"
                            icon={<EditOutlined />}
                            aria-label={`Editar produção de ${producao.receitaNome}`}
                            onClick={() => setEditing(producao)}
                          />
                          <Popconfirm
                            title="Excluir produção?"
                            description="O estoque dos insumos consumidos será restaurado e a venda vinculada será excluída."
                            okText="Excluir"
                            cancelText="Cancelar"
                            okButtonProps={{ danger: true }}
                            onConfirm={() => handleDelete(producao)}
                          >
                            <Button
                              type="text"
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                              aria-label={`Excluir produção de ${producao.receitaNome}`}
                            />
                          </Popconfirm>
                        </Space>
                      }
                    >
                      <Space direction="vertical" size={4} style={{ width: '100%' }}>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {formatDateBR(producao.data)} · {Number(producao.quantidade || 0)} fornada(s) ·{' '}
                          {formatQuantity(Number(producao.quantidadeProduzida || 0))} {producao.unidadeProduzida}
                        </Typography.Text>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          Cliente: {producao.clienteNome || 'Cliente avulso'} ·{' '}
                          {FORMA_PAGAMENTO_LABELS[producao.formaPagamento] || producao.formaPagamento}
                        </Typography.Text>
                        <Row gutter={8}>
                          <Col span={8}>
                            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                              Custo real
                            </Typography.Text>
                            <div>
                              <Typography.Text strong>{formatarMoeda(Number(producao.custoReal || 0))}</Typography.Text>
                            </div>
                          </Col>
                          <Col span={8}>
                            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                              Custo / un.
                            </Typography.Text>
                            <div>
                              <Typography.Text strong>{formatarMoeda(Number(producao.custoUnitarioReal || 0))}</Typography.Text>
                            </div>
                          </Col>
                          <Col span={8}>
                            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                              Lucro est.
                            </Typography.Text>
                            <div>
                              <Typography.Text strong style={{ color: lucro >= 0 ? '#389e0d' : '#cf1322' }}>
                                {formatarMoeda(lucro)}
                              </Typography.Text>
                            </div>
                          </Col>
                        </Row>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          Venda: {Number(producao.quantidadeProduzida || 0)} ×{' '}
                          {formatarMoeda(Number(producao.precoVendaUnitario || 0))} ={' '}
                          {formatarMoeda(faturamento)}
                        </Typography.Text>
                        {producao.vendaId && (
                          <Tag color="purple" style={{ marginInlineEnd: 0 }}>
                            Venda vinculada
                          </Tag>
                        )}
                        {producao.insumos.length > 0 && (
                          <Collapse
                            size="small"
                            ghost
                            items={[
                              {
                                key: 'insumos',
                                label: `${producao.insumos.length} insumo(s) consumido(s)`,
                                children: (
                                  <Space direction="vertical" size={4} style={{ width: '100%' }}>
                                    {producao.insumos.map((insumo, idx) => (
                                      <div
                                        key={`${producao.id}-${insumo.id}-${idx}`}
                                        style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}
                                      >
                                        <Typography.Text style={{ fontSize: 12 }}>{insumo.nome}</Typography.Text>
                                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                                          {formatQuantity(insumo.quantidade)} {insumo.unidade} ·{' '}
                                          {formatarMoeda(insumo.custo)}
                                        </Typography.Text>
                                      </div>
                                    ))}
                                  </Space>
                                ),
                              },
                            ]}
                          />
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

      <ProducaoCreateModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        receitas={receitas}
        insumos={insumos}
        clientes={clientes}
      />

      <ProducaoEditModal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        producao={editing}
        clientes={clientes}
      />
    </div>
  );
}
