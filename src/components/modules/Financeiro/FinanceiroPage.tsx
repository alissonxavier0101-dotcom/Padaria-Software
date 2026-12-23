import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  Popconfirm,
  Progress,
  Row,
  Select,
  Skeleton,
  Space,
  Statistic,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import { BrazilianInputNumber, DateField } from '../../common';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DeleteOutlined,
  DollarCircleOutlined,
  MinusCircleOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import PageHeader from '../../common/PageHeader';
import ModalWrapper from '../../common/ModalWrapper';
import {
  useDespesasFixas,
  useMovimentacoesFinanceiras,
  useReceitas,
  useVendas,
} from '../../../hooks/useModules';
import {
  firestoreModules,
  type DespesaFixaRecord,
  type MovimentacaoFinanceiraRecord,
} from '../../../services/firestoreModules';
import {
  CATEGORIA_FINANCEIRA_LABELS,
  CATEGORIAS_ENTRADA_OPTIONS,
  CATEGORIAS_SAIDA_OPTIONS,
  dayjsParaISO,
  formatDateBR,
  round2,
  todayISO,
} from '../../../utils/format';
import { formatarMoeda } from '../../../utils/costCalculator';
import { calcularResumoFinanceiro } from '../../../utils/finance';
import {
  validarDespesaFixa,
  validarMovimentacaoFinanceira,
  paraNumeroBR,
  paraTexto,
} from '../../../utils/validation';
import { regraInteiroNoIntervalo, regraNumero } from '../../../utils/formRules';
import { correspondeBusca } from '../../../utils/search';

interface TransacaoFormValues {
  tipo?: string;
  categoria?: string;
  descricao?: string;
  valor?: number;
  data?: Dayjs;
}

function TransacaoModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [form] = Form.useForm<TransacaoFormValues>();
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({
      tipo: 'entrada',
      categoria: 'outra_entrada',
      descricao: '',
      valor: undefined,
      data: dayjs(),
    });
    setSubmitting(false);
  }, [open, form]);

  const tipo = Form.useWatch('tipo', form);
  const categoriaOptions = tipo === 'saida' ? CATEGORIAS_SAIDA_OPTIONS : CATEGORIAS_ENTRADA_OPTIONS;

  const handleTipoChange = (novoTipo: string) => {
    const validas = novoTipo === 'saida' ? CATEGORIAS_SAIDA_OPTIONS.map((o) => o.value) : CATEGORIAS_ENTRADA_OPTIONS.map((o) => o.value);
    const atual = form.getFieldValue('categoria');
    if (!validas.includes(atual)) {
      form.setFieldValue('categoria', validas[0]);
    }
  };

  const handleSubmit = async () => {
    if (submitting) return;
    let values: TransacaoFormValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const dataISO = dayjsParaISO(values.data);
    const valor = paraNumeroBR(values.valor);
    const erros = validarMovimentacaoFinanceira({
      tipo: values.tipo,
      categoria: values.categoria,
      descricao: values.descricao,
      valor,
      data: dataISO,
    });
    if (Object.keys(erros).length > 0) {
      form.setFields(
        Object.entries(erros).map(([name, error]) => ({ name: name as keyof TransacaoFormValues, errors: [error] }))
      );
      message.error('Verifique os campos destacados antes de salvar.');
      return;
    }

    setSubmitting(true);
    setSaving(true);
    try {
      await firestoreModules.createMovimentacao({
        tipo: paraTexto(values.tipo),
        categoria: paraTexto(values.categoria),
        descricao: paraTexto(values.descricao),
        valor: round2(valor),
        data: dataISO,
      });
      message.success('Movimentação registrada no fluxo de caixa.');
      onClose();
    } catch (error: any) {
      message.error(error?.message || 'Não foi possível registrar a movimentação.');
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
      title="Novo Lançamento no Fluxo de Caixa"
      confirmText="Registrar movimentação"
      loading={saving}
      width={560}
      destroyOnHidden={false}
      forceRender
    >
      <Form form={form} layout="vertical" requiredMark="optional" autoComplete="off">
        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item
              name="tipo"
              label="Tipo"
              rules={[{ required: true, message: 'Selecione o tipo.' }]}
            >
              <Select
                options={[
                  { value: 'entrada', label: 'Entrada' },
                  { value: 'saida', label: 'Saída' },
                ]}
                onChange={handleTipoChange}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              name="categoria"
              label="Categoria"
              rules={[{ required: true, message: 'Selecione a categoria.' }]}
            >
              <Select options={categoriaOptions} />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item
          name="descricao"
          label="Descrição"
          rules={[
            { required: true, whitespace: true, message: 'Informe uma descrição.' },
            { max: 120, message: 'A descrição deve ter no máximo 120 caracteres.' },
          ]}
        >
          <Input placeholder="Ex.: Compra de farinha, energia elétrica, retirada..." maxLength={120} showCount />
        </Form.Item>

        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item
              name="valor"
              label="Valor (R$)"
              rules={[
                { required: true, message: 'Informe o valor.' },
                regraNumero('valor', { artigo: 'o' }),
              ]}
            >
              <BrazilianInputNumber step={0.01} precision={2} style={{ width: '100%' }} inputMode="decimal" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <DateField
              name="data"
              label="Data"
              campo="data"
              policy="maxAnos"
              resetKey={open}
            />
          </Col>
        </Row>
      </Form>
    </ModalWrapper>
  );
}

interface DespesaFixaFormValues {
  nome?: string;
  valorMensal?: number;
  diaVencimento?: number;
}

function DespesaFixaModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [form] = Form.useForm<DespesaFixaFormValues>();
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ nome: '', valorMensal: undefined, diaVencimento: 10 });
    setSubmitting(false);
  }, [open, form]);

  const handleSubmit = async () => {
    if (submitting) return;
    let values: DespesaFixaFormValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const valorMensal = paraNumeroBR(values.valorMensal);
    const diaVencimento = paraNumeroBR(values.diaVencimento);
    const erros = validarDespesaFixa({
      nome: values.nome,
      valorMensal,
      diaVencimento,
    });
    if (Object.keys(erros).length > 0) {
      form.setFields(
        Object.entries(erros).map(([name, error]) => ({
          name: name as keyof DespesaFixaFormValues,
          errors: [error],
        }))
      );
      message.error('Verifique os campos destacados antes de salvar.');
      return;
    }

    setSubmitting(true);
    setSaving(true);
    try {
      await firestoreModules.createDespesaFixa({
        nome: paraTexto(values.nome),
        valorMensal: round2(valorMensal),
        diaVencimento,
      });
      message.success('Despesa fixa cadastrada.');
      onClose();
    } catch (error: any) {
      message.error(error?.message || 'Não foi possível cadastrar a despesa fixa.');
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
      title="Nova Despesa Fixa"
      confirmText="Cadastrar despesa"
      loading={saving}
      width={480}
      destroyOnHidden={false}
      forceRender
    >
      <Form form={form} layout="vertical" requiredMark="optional" autoComplete="off">
        <Form.Item
          name="nome"
          label="Descrição da despesa"
          rules={[
            { required: true, whitespace: true, message: 'Informe a descrição da despesa.' },
            { max: 100, message: 'A descrição deve ter no máximo 100 caracteres.' },
          ]}
        >
          <Input placeholder="Ex.: Aluguel, internet, energia..." maxLength={100} />
        </Form.Item>
        <Row gutter={12}>
          <Col xs={24} sm={14}>
            <Form.Item
              name="valorMensal"
              label="Valor mensal (R$)"
              rules={[
                { required: true, message: 'Informe o valor mensal.' },
                regraNumero('valor mensal', { artigo: 'o' }),
              ]}
            >
              <BrazilianInputNumber step={0.01} precision={2} style={{ width: '100%' }} inputMode="decimal" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={10}>
            <Form.Item
              name="diaVencimento"
              label="Dia do vencimento"
              rules={[
                { required: true, message: 'Informe o dia do vencimento.' },
                regraInteiroNoIntervalo('dia do vencimento', 1, 31),
              ]}
            >
              <BrazilianInputNumber step={1} style={{ width: '100%' }} inputMode="numeric" />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </ModalWrapper>
  );
}

function RankingBlock({
  title,
  items,
  formatValue,
}: {
  title: string;
  items: Array<{ nome: string; valor: number }>;
  formatValue: (value: number) => string;
}) {
  const maximo = Math.max(...items.map((i) => Math.abs(Number(i.valor) || 0)), 0);
  return (
    <Card size="small" title={title}>
      {items.length === 0 ? (
        <Typography.Text type="secondary">Sem dados para este período.</Typography.Text>
      ) : (
        <Space direction="vertical" size={10} style={{ width: '100%' }}>
          {items.map((item, index) => {
            const percentual = maximo > 0 ? Math.max((Math.max(item.valor, 0) / maximo) * 100, 2) : 0;
            return (
              <div key={`${item.nome}-${index}`}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 }}>
                  <Typography.Text ellipsis style={{ maxWidth: '65%' }}>
                    {item.nome}
                  </Typography.Text>
                  <Typography.Text strong>{formatValue(item.valor)}</Typography.Text>
                </div>
                <Progress
                  percent={Math.min(percentual, 100)}
                  showInfo={false}
                  size="small"
                  strokeColor={item.valor < 0 ? '#cf1322' : undefined}
                />
              </div>
            );
          })}
        </Space>
      )}
    </Card>
  );
}

export default function FinanceiroPage() {
  const { data: vendas, loading: loadingVendas } = useVendas();
  const { data: receitas } = useReceitas();
  const { data: movimentacoes, loading: loadingMov, error: errorMov, refresh: refreshMov } = useMovimentacoesFinanceiras();
  const { data: despesasFixas, loading: loadingFixas, error: errorFixas, refresh: refreshFixas } = useDespesasFixas();

  const [mes, setMes] = useState(() => todayISO().slice(0, 7));
  const [activeTab, setActiveTab] = useState('resumo');
  const [transacaoOpen, setTransacaoOpen] = useState(false);
  const [despesaOpen, setDespesaOpen] = useState(false);
  const [fluxoSearch, setFluxoSearch] = useState('');
  const [fluxoTipo, setFluxoTipo] = useState<string | undefined>(undefined);
  const [fluxoCategoria, setFluxoCategoria] = useState<string | undefined>(undefined);

  const loading = loadingVendas || loadingMov || loadingFixas;
  const mesAtual = todayISO().slice(0, 7);

  const resumo = useMemo(
    () =>
      calcularResumoFinanceiro({
        mes,
        mesAtual,
        vendas,
        movimentacoes,
        receitas,
        despesasFixas,
      }),
    [mes, mesAtual, vendas, movimentacoes, receitas, despesasFixas]
  );

  const fluxoFiltrado = useMemo(() => {
    return resumo.fluxo.filter((mov) => {
      if (fluxoTipo && mov.tipo !== fluxoTipo) return false;
      if (fluxoCategoria && mov.categoria !== fluxoCategoria) return false;
      return correspondeBusca(fluxoSearch, [
        mov.descricao,
        CATEGORIA_FINANCEIRA_LABELS[mov.categoria] || mov.categoria,
        mov.data,
      ]);
    });
  }, [resumo.fluxo, fluxoSearch, fluxoTipo, fluxoCategoria]);

  const handleDeleteMov = async (mov: MovimentacaoFinanceiraRecord) => {
    try {
      await firestoreModules.deleteMovimentacao(mov.id);
      message.success('Registro financeiro excluído.');
    } catch (e: any) {
      message.error(e?.message || 'Não foi possível excluir o registro.');
    }
  };

  const handleDeleteDespesa = async (despesa: DespesaFixaRecord) => {
    try {
      await firestoreModules.deleteDespesaFixa(despesa.id);
      message.success('Despesa fixa excluída.');
    } catch (e: any) {
      message.error(e?.message || 'Não foi possível excluir a despesa fixa.');
    }
  };

  const erro = errorMov || errorFixas;
  const lucroPositivo = resumo.lucro >= 0;
  const saldoPositivo = resumo.saldoFluxo >= 0;

  return (
    <div>
      <PageHeader
        title="Financeiro & Relatórios"
        subtitle="Dashboard financeiro, fluxo de caixa, despesas fixas, lucro real e rankings"
        action={
          <Space wrap>
            <Button size="large" icon={<PlusOutlined />} onClick={() => setDespesaOpen(true)}>
              Despesa fixa
            </Button>
            <Button type="primary" size="large" icon={<PlusOutlined />} onClick={() => setTransacaoOpen(true)}>
              Novo Lançamento
            </Button>
          </Space>
        }
      />

      {erro && (
        <Alert
          type="error"
          showIcon
          message="Erro ao carregar dados financeiros"
          description={erro}
          action={
            <Button
              size="small"
              onClick={() => {
                refreshMov();
                refreshFixas();
              }}
            >
              Tentar novamente
            </Button>
          }
          style={{ marginBottom: 16 }}
        />
      )}

      <Card size="small" style={{ marginBottom: 16 }}>
        <Space wrap align="center" size={12}>
          <Typography.Text strong>Mês de referência</Typography.Text>
          <Input
            type="month"
            value={mes}
            onChange={(e) => setMes(e.target.value || mesAtual)}
            style={{ width: 180 }}
            aria-label="Mês de referência"
          />
          <Button size="small" onClick={() => setMes(mesAtual)}>
            Mês atual
          </Button>
          {mes !== mesAtual && <Tag color="blue">Consultando mês selecionado</Tag>}
        </Space>
      </Card>

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={12} lg={8}>
          <Card size="small" className="kpi-card">
            <Statistic
              title="Receita do mês (vendas pagas)"
              value={formatarMoeda(resumo.receitaTotal)}
              prefix={<ArrowUpOutlined />}
              loading={loading}
            />
          </Card>
        </Col>
        <Col xs={12} lg={8}>
          <Card size="small" className="kpi-card">
            <Statistic
              title="Custo dos produtos vendidos"
              value={formatarMoeda(resumo.custoProdutos)}
              loading={loading}
            />
          </Card>
        </Col>
        <Col xs={12} lg={8}>
          <Card size="small" className="kpi-card">
            <Statistic
              title="Despesas (operacionais + fixas)"
              value={formatarMoeda(resumo.despesasOperacionais + resumo.fixasMensais)}
              prefix={<MinusCircleOutlined />}
              loading={loading}
            />
          </Card>
        </Col>
        <Col xs={12} lg={8}>
          <Card size="small" className="kpi-card">
            <Statistic
              title="Lucro líquido do mês"
              value={formatarMoeda(resumo.lucro)}
              valueStyle={{ color: lucroPositivo ? '#389e0d' : '#cf1322' }}
              loading={loading}
            />
          </Card>
        </Col>
        <Col xs={12} lg={8}>
          <Card size="small" className="kpi-card">
            <Statistic
              title="Saldo do fluxo de caixa"
              value={formatarMoeda(resumo.saldoFluxo)}
              prefix={saldoPositivo ? <ArrowUpOutlined /> : <ArrowDownOutlined />}
              valueStyle={{ color: saldoPositivo ? '#389e0d' : '#cf1322' }}
              loading={loading}
            />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card size="small" className="kpi-card">
            <Statistic
              title="Ponto de equilíbrio"
              value={resumo.pontoEquilibrio === null ? '—' : formatarMoeda(resumo.pontoEquilibrio)}
              prefix={<DollarCircleOutlined />}
              loading={loading}
            />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {resumo.pontoEquilibrio === null
                ? 'Cadastre produtos com preço e custo para estimar a margem de contribuição.'
                : resumo.receitaTotal === 0
                  ? 'Estimativa baseada nos preços e custos dos produtos cadastrados.'
                  : resumo.receitaTotal >= resumo.pontoEquilibrio
                    ? 'Ponto de equilíbrio atingido neste mês.'
                    : `Faltam ${formatarMoeda(resumo.pontoEquilibrio - resumo.receitaTotal)} em vendas para atingir o ponto de equilíbrio.`}
            </Typography.Text>
          </Card>
        </Col>
      </Row>

      <Card>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: 'resumo',
              label: 'Resumo e rankings',
              children: loading ? (
                <Skeleton active paragraph={{ rows: 5 }} />
              ) : (
                <Row gutter={[12, 12]}>
                  <Col xs={24} lg={8}>
                    <RankingBlock
                      title="Top 5 mais lucrativos (vendas pagas)"
                      items={resumo.topLucrativos}
                      formatValue={(v) => formatarMoeda(v)}
                    />
                  </Col>
                  <Col xs={24} lg={8}>
                    <RankingBlock
                      title="Top 5 mais vendidos (volume)"
                      items={resumo.topVendidos}
                      formatValue={(v) => `${v.toLocaleString('pt-BR')} un.`}
                    />
                  </Col>
                  <Col xs={24} lg={8}>
                    <RankingBlock
                      title="Top 5 insumos por custo nas vendas"
                      items={resumo.topInsumos}
                      formatValue={(v) => formatarMoeda(v)}
                    />
                  </Col>
                </Row>
              ),
            },
            {
              key: 'fluxo',
              label: `Fluxo de caixa (${resumo.fluxo.length})`,
              children: (
                <>
                  <Row gutter={[8, 8]} style={{ marginBottom: 16 }}>
                    <Col xs={24} md={12}>
                      <Input
                        allowClear
                        prefix={<SearchOutlined />}
                        placeholder="Buscar por descrição ou categoria..."
                        value={fluxoSearch}
                        onChange={(e) => setFluxoSearch(e.target.value)}
                      />
                    </Col>
                    <Col xs={12} md={6}>
                      <Select
                        allowClear
                        style={{ width: '100%' }}
                        placeholder="Tipo"
                        value={fluxoTipo}
                        onChange={setFluxoTipo}
                        options={[
                          { value: 'entrada', label: 'Entrada' },
                          { value: 'saida', label: 'Saída' },
                        ]}
                      />
                    </Col>
                    <Col xs={12} md={6}>
                      <Select
                        allowClear
                        style={{ width: '100%' }}
                        placeholder="Categoria"
                        value={fluxoCategoria}
                        onChange={setFluxoCategoria}
                        options={Object.entries(CATEGORIA_FINANCEIRA_LABELS).map(([value, label]) => ({
                          value,
                          label,
                        }))}
                      />
                    </Col>
                  </Row>

                  {fluxoFiltrado.length === 0 ? (
                    <Empty
                      description={
                        resumo.fluxo.length === 0
                          ? `Nenhuma movimentação em ${mes}.`
                          : 'Nenhum registro encontrado com os filtros.'
                      }
                    >
                      {resumo.fluxo.length === 0 && (
                        <Button type="primary" icon={<PlusOutlined />} onClick={() => setTransacaoOpen(true)}>
                          Novo lançamento
                        </Button>
                      )}
                    </Empty>
                  ) : (
                    <Row gutter={[12, 12]}>
                      {fluxoFiltrado.map((mov) => (
                        <Col xs={24} md={12} xl={8} key={`${mov.origem}-${mov.id}`}>
                          <Card size="small">
                            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                              <div style={{ minWidth: 0, flex: '1 1 160px' }}>
                                <Typography.Text strong>{mov.descricao}</Typography.Text>
                                <div>
                                  <Tag color={mov.tipo === 'entrada' ? 'success' : 'error'} style={{ marginTop: 4 }}>
                                    {CATEGORIA_FINANCEIRA_LABELS[mov.categoria] || mov.categoria}
                                  </Tag>
                                  {mov.origem === 'venda' && <Tag color="blue">Venda</Tag>}
                                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                                    {formatDateBR(mov.data)}
                                  </Typography.Text>
                                </div>
                              </div>
                              <div style={{ textAlign: 'right' }}>
                                <Typography.Text
                                  strong
                                  style={{ color: mov.tipo === 'entrada' ? '#389e0d' : '#cf1322', whiteSpace: 'nowrap' }}
                                >
                                  {mov.tipo === 'entrada' ? '+' : '−'} {formatarMoeda(mov.valor)}
                                </Typography.Text>
                                {mov.origem === 'manual' && (
                                  <div>
                                    <Popconfirm
                                      title="Excluir movimentação?"
                                      description={`"${mov.descricao}" será removida do fluxo de caixa.`}
                                      okText="Excluir"
                                      cancelText="Cancelar"
                                      okButtonProps={{ danger: true }}
                                      onConfirm={() => {
                                        const original = movimentacoes.find((m) => m.id === mov.id);
                                        if (original) return handleDeleteMov(original);
                                        return undefined;
                                      }}
                                    >
                                      <Button
                                        type="text"
                                        size="small"
                                        danger
                                        icon={<DeleteOutlined />}
                                        aria-label={`Excluir ${mov.descricao}`}
                                      >
                                        Excluir
                                      </Button>
                                    </Popconfirm>
                                  </div>
                                )}
                              </div>
                            </div>
                          </Card>
                        </Col>
                      ))}
                    </Row>
                  )}
                </>
              ),
            },
            {
              key: 'despesas',
              label: `Despesas fixas (${despesasFixas.length})`,
              children: (
                <>
                  <div style={{ marginBottom: 12 }}>
                    <Button icon={<PlusOutlined />} onClick={() => setDespesaOpen(true)}>
                      Nova despesa fixa
                    </Button>
                  </div>
                  {despesasFixas.length === 0 ? (
                    <Empty description="Nenhuma despesa fixa cadastrada." />
                  ) : (
                    <Row gutter={[12, 12]}>
                      {despesasFixas.map((despesa) => {
                        const ativa = resumo.despesasFixasMes.some((d) => d.id === despesa.id);
                        return (
                          <Col xs={24} sm={12} lg={8} key={despesa.id}>
                            <Card size="small">
                              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                                <div style={{ minWidth: 0, flex: '1 1 140px' }}>
                                  <Typography.Text strong>{despesa.nome}</Typography.Text>
                                  <div>
                                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                                      Vencimento: dia {Number(despesa.diaVencimento || 1)}
                                    </Typography.Text>
                                  </div>
                                  <Tag color={ativa ? 'success' : 'default'} style={{ marginTop: 4 }}>
                                    {ativa ? 'Ativa neste mês' : 'Fora do mês selecionado'}
                                  </Tag>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                  <Typography.Text strong>{formatarMoeda(Number(despesa.valorMensal || 0))} / mês</Typography.Text>
                                  <div>
                                    <Popconfirm
                                      title="Excluir despesa fixa?"
                                      description={`"${despesa.nome}" deixará de ser considerada nos próximos meses.`}
                                      okText="Excluir"
                                      cancelText="Cancelar"
                                      okButtonProps={{ danger: true }}
                                      onConfirm={() => handleDeleteDespesa(despesa)}
                                    >
                                      <Button
                                        type="text"
                                        size="small"
                                        danger
                                        icon={<DeleteOutlined />}
                                        aria-label={`Excluir despesa ${despesa.nome}`}
                                      >
                                        Excluir
                                      </Button>
                                    </Popconfirm>
                                  </div>
                                </div>
                              </div>
                            </Card>
                          </Col>
                        );
                      })}
                    </Row>
                  )}
                </>
              ),
            },
          ]}
        />
      </Card>

      <TransacaoModal open={transacaoOpen} onClose={() => setTransacaoOpen(false)} />
      <DespesaFixaModal open={despesaOpen} onClose={() => setDespesaOpen(false)} />
    </div>
  );
}
