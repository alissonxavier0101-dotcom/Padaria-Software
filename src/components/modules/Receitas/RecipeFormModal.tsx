import { useEffect, useMemo, useState, useRef } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Collapse,
  Empty,
  Form,
  Input,
  Row,
  Select,
  Space,
  Statistic,
  Tag,
  Typography,
  message,
} from 'antd';
import { BrazilianInputNumber } from '../../common';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import ModalWrapper from '../../common/ModalWrapper';
import {
  firestoreModules,
  type GrupoReceitaRecord,
  type ReceitaGrupoRef,
  type ReceitaItemRecord,
  type ReceitaRecord,
} from '../../../services/firestoreModules';
import type { InsumoRecord } from '../../../services/firebase';
import {
  criarItemReceitaDeInsumo,
  criarItemReceitaDeReceita,
  getUnitOptionsForInsumo,
  getUnitOptionsForReceita,
  recalcularItem,
} from '../../../utils/adapters';
import {
  calcularLucroEPrecificacao,
  calcularTotaisReceita,
  formatarMoeda,
} from '../../../utils/costCalculator';
import { formatQuantity, round2 } from '../../../utils/format';
import type { CategoriaReceita } from '../../../utils/categoriasReceita';
import { normalizarTextoBusca } from '../../../utils/search';
import { paraNumeroBR } from '../../../utils/validation';
import { regraNumero } from '../../../utils/formRules';

interface RecipeFormValues {
  nome?: string;
  categoria?: string;
  rendimento?: number;
  rendimentoUnidade?: string;
  descricao?: string;
  modoPreparo?: string;
  tempoPreparoMin?: number | null;
  tempoFornoMin?: number | null;
  temperaturaFornoC?: number | null;
  margemLucroDesejada?: number;
  precoVendaPraticado?: number;
  custoEnergia?: number;
  custoAgua?: number;
  valorHoraMaoDeObra?: number;
  unidadesPerdidas?: number;
  _ingredients?: string; // virtual field for validation error display
}

export default function RecipeFormModal({
  open,
  onClose,
  receita,
  receitas,
  insumos,
  categorias,
  gruposCatalogo,
}: {
  open: boolean;
  onClose: () => void;
  receita: ReceitaRecord | null;
  receitas: ReceitaRecord[];
  insumos: InsumoRecord[];
  categorias: CategoriaReceita[];
  gruposCatalogo: GrupoReceitaRecord[];
}) {
  const [form] = Form.useForm<RecipeFormValues>();
  const [itens, setItens] = useState<ReceitaItemRecord[]>([]);
  const [recipeGroups, setRecipeGroups] = useState<ReceitaGrupoRef[]>([]);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [sourceType, setSourceType] = useState<'insumo' | 'receita'>('insumo');
  const [targetId, setTargetId] = useState<string | undefined>(undefined);
  const [itemQty, setItemQty] = useState<number | null>(1);
  const [itemUnit, setItemUnit] = useState<string | undefined>(undefined);
  const [itemGrupoId, setItemGrupoId] = useState<string>('');
  const [newGroupName, setNewGroupName] = useState('');
  const [templateId, setTemplateId] = useState<string | undefined>(undefined);

  const ingredientsCardRef = useRef<HTMLDivElement>(null);

  const isEdit = Boolean(receita);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    setSourceType('insumo');
    setTargetId(undefined);
    setItemQty(1);
    setItemUnit(undefined);
    setItemGrupoId('');
    setNewGroupName('');
    setTemplateId(undefined);
    setSubmitting(false);

    if (receita) {
      form.setFieldsValue({
        nome: receita.nome,
        categoria: receita.categoria || categorias[0]?.id,
        rendimento: Number(receita.rendimento) || 1,
        rendimentoUnidade: receita.rendimentoUnidade || 'unidades',
        descricao: receita.descricao || '',
        modoPreparo: receita.modoPreparo || '',
        tempoPreparoMin: receita.tempoPreparoMin,
        tempoFornoMin: receita.tempoFornoMin,
        temperaturaFornoC: receita.temperaturaFornoC,
        margemLucroDesejada: Number(receita.margemLucroDesejada) || 0,
        precoVendaPraticado: Number(receita.precoVendaPraticado) || 0,
        custoEnergia: Number(receita.custoEnergia) || 0,
        custoAgua: Number(receita.custoAgua) || 0,
        valorHoraMaoDeObra: Number(receita.valorHoraMaoDeObra) || 0,
        unidadesPerdidas: Number(receita.unidadesPerdidas) || 0,
      });
      setItens(receita.itens.map((item) => ({ ...item })));
      setRecipeGroups(receita.gruposIngredientes.map((g) => ({ ...g })));
    } else {
      form.setFieldsValue({
        nome: '',
        categoria: categorias[0]?.id,
        rendimento: 1,
        rendimentoUnidade: 'unidades',
        descricao: '',
        modoPreparo: '',
        tempoPreparoMin: null,
        tempoFornoMin: null,
        temperaturaFornoC: null,
        margemLucroDesejada: 100,
        precoVendaPraticado: 0,
        custoEnergia: 0,
        custoAgua: 0,
        valorHoraMaoDeObra: 0,
        unidadesPerdidas: 0,
      });
      setItens([]);
      setRecipeGroups([]);
    }
  }, [open, receita, categorias, form]);

  const nome = Form.useWatch('nome', form);
  const rendimento = Form.useWatch('rendimento', form);
  const custoEnergia = Form.useWatch('custoEnergia', form);
  const custoAgua = Form.useWatch('custoAgua', form);
  const tempoPreparoMin = Form.useWatch('tempoPreparoMin', form);
  const valorHoraMaoDeObra = Form.useWatch('valorHoraMaoDeObra', form);
  const unidadesPerdidas = Form.useWatch('unidadesPerdidas', form);
  const margemLucroDesejada = Form.useWatch('margemLucroDesejada', form);
  const precoVendaPraticado = Form.useWatch('precoVendaPraticado', form);

  const itensCalculados = useMemo(
    () => itens.map((item) => recalcularItem(item, insumos, receitas)),
    [itens, insumos, receitas]
  );

  const totais = useMemo(() => {
    const rendBruto = paraNumeroBR(rendimento);
    const rend = Number.isFinite(rendBruto) && rendBruto > 0 ? rendBruto : 1;
    const numero = (valor: unknown) => {
      const n = paraNumeroBR(valor);
      return Number.isFinite(n) ? n : 0;
    };
    return calcularTotaisReceita(itensCalculados as any, rend, {
      custoEnergia: numero(custoEnergia),
      custoAgua: numero(custoAgua),
      tempoPreparoMin: numero(tempoPreparoMin),
      valorHoraMaoDeObra: numero(valorHoraMaoDeObra),
      unidadesPerdidas: numero(unidadesPerdidas),
    });
  }, [itensCalculados, rendimento, custoEnergia, custoAgua, tempoPreparoMin, valorHoraMaoDeObra, unidadesPerdidas]);

  const lucroCalc = useMemo(() => {
    const margem = paraNumeroBR(margemLucroDesejada);
    const precoPraticado = paraNumeroBR(precoVendaPraticado);
    return calcularLucroEPrecificacao(
      totais.custoUnitario,
      Number.isFinite(margem) ? margem : 0,
      Number.isFinite(precoPraticado) && precoPraticado > 0 ? precoPraticado : undefined
    );
  }, [totais.custoUnitario, margemLucroDesejada, precoVendaPraticado]);

  const targetOptions = useMemo(() => {
    if (sourceType === 'insumo') {
      return insumos.map((i) => ({
        value: i.id,
        label: `${i.name} — ${formatarMoeda(i.unitCost, i.unitCost < 1 ? 4 : 2)} / ${i.unit}`,
      }));
    }
    return receitas
      .filter((r) => r.id !== receita?.id)
      .map((r) => ({
        value: r.id,
        label: `${r.nome} — ${formatarMoeda(r.custoUnitario)} / ${r.rendimento} ${r.rendimentoUnidade}`,
      }));
  }, [sourceType, insumos, receitas, receita]);

  const unitOptions = useMemo(() => {
    if (!targetId) return [];
    if (sourceType === 'insumo') {
      const insumo = insumos.find((i) => i.id === targetId);
      return insumo ? getUnitOptionsForInsumo(insumo).map((u) => ({ value: u, label: u })) : [];
    }
    const base = receitas.find((r) => r.id === targetId);
    return base ? getUnitOptionsForReceita(base).map((u) => ({ value: u, label: u })) : [];
  }, [sourceType, targetId, insumos, receitas]);

  const handleSourceTypeChange = (value: 'insumo' | 'receita') => {
    setSourceType(value);
    setTargetId(undefined);
    setItemUnit(undefined);
  };

  const handleTargetChange = (id: string) => {
    setTargetId(id);
    if (sourceType === 'insumo') {
      const insumo = insumos.find((i) => i.id === id);
      setItemUnit(insumo ? getUnitOptionsForInsumo(insumo)[0] : undefined);
    } else {
      const base = receitas.find((r) => r.id === id);
      setItemUnit(base ? getUnitOptionsForReceita(base)[0] : undefined);
    }
  };

  const handleAddItem = () => {
    if (!targetId) {
      message.warning(sourceType === 'insumo' ? 'Selecione um insumo.' : 'Selecione uma receita base.');
      return;
    }
    const qty = paraNumeroBR(itemQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      message.warning('Informe uma quantidade maior que zero.');
      return;
    }
    if (!itemUnit) {
      message.warning('Selecione a unidade usada.');
      return;
    }
    if (itens.length >= 100) {
      message.warning('A receita pode ter no máximo 100 itens.');
      return;
    }
    const grupoId = itemGrupoId || null;
    let novoItem: ReceitaItemRecord | null = null;
    if (sourceType === 'insumo') {
      const insumo = insumos.find((i) => i.id === targetId);
      if (!insumo) {
        message.warning('O insumo selecionado não foi encontrado.');
        return;
      }
      novoItem = criarItemReceitaDeInsumo(insumo, qty, itemUnit, grupoId);
    } else {
      const base = receitas.find((r) => r.id === targetId);
      if (!base) {
        message.warning('A receita selecionada não foi encontrada.');
        return;
      }
      if (base.id === receita?.id) {
        message.warning('Uma receita não pode usar ela mesma como ingrediente.');
        return;
      }
      novoItem = criarItemReceitaDeReceita(base, qty, itemUnit, grupoId);
    }
    setItens((prev) => [...prev, novoItem as ReceitaItemRecord]);
    setItemQty(1);
  };

  const handleAddGroup = () => {
    const nomeGrupo = newGroupName.trim();
    if (!nomeGrupo) {
      message.warning('Informe o nome do grupo.');
      return;
    }
    if (nomeGrupo.length > 60) {
      message.warning('O nome do grupo deve ter no máximo 60 caracteres.');
      return;
    }
    if (recipeGroups.some((g) => normalizarTextoBusca(g.nome) === normalizarTextoBusca(nomeGrupo))) {
      message.warning('Já existe um grupo com esse nome nesta receita.');
      return;
    }
    if (recipeGroups.length >= 30) {
      message.warning('A receita pode ter no máximo 30 grupos.');
      return;
    }
    const id = `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    setRecipeGroups((prev) => [...prev, { id, nome: nomeGrupo }]);
    setNewGroupName('');
  };

  const handleRemoveGroup = (grupoId: string) => {
    setRecipeGroups((prev) => prev.filter((g) => g.id !== grupoId));
    setItens((prev) => prev.map((item) => (item.grupoId === grupoId ? { ...item, grupoId: null } : item)));
    if (itemGrupoId === grupoId) setItemGrupoId('');
  };

  const handleApplyTemplate = () => {
    const template = gruposCatalogo.find((g) => g.id === templateId);
    if (!template) {
      message.warning('Selecione um grupo modelo.');
      return;
    }
    if (recipeGroups.length >= 30) {
      message.warning('A receita pode ter no máximo 30 grupos.');
      return;
    }
    if (itens.length + template.itens.length > 100) {
      message.warning('A receita pode ter no máximo 100 itens.');
      return;
    }
    const grupoId = `g-${template.id}-${Date.now().toString(36)}`;
    const grupoNome = template.nome.slice(0, 60) || 'Ingredientes';
    setRecipeGroups((prev) => [...prev, { id: grupoId, nome: grupoNome }]);
    const novosItens = template.itens.map((item) =>
      recalcularItem({ ...item, grupoId }, insumos, receitas)
    );
    setItens((prev) => [...prev, ...novosItens]);
    setTemplateId(undefined);
    message.success(`Grupo "${grupoNome}" aplicado com ${novosItens.length} item(ns).`);
  };

  const handleSubmit = async () => {
    if (submitting) return;
    const semItens = itensCalculados.length === 0;
    const mensagemSemItens = 'Adicione pelo menos um ingrediente ou embalagem à receita.';
    if (semItens) {
      // Mostra o motivo imediatamente, mesmo quando outros campos obrigatórios estão vazios.
      form.setFields([{ name: '_ingredients', errors: [mensagemSemItens] }]);
      message.warning(mensagemSemItens);
      ingredientsCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    let values: RecipeFormValues;
    try {
      values = await form.validateFields();
    } catch (error: any) {
      if (semItens) {
        form.setFields([{ name: '_ingredients', errors: [mensagemSemItens] }]);
      }
      if (error?.errorFields) {
        message.error('Verifique os campos destacados antes de salvar.');
      }
      return;
    }
    if (semItens) return;
    // Clear ingredients error if it was set before
    form.setFields([{ name: '_ingredients', errors: [] }]);
    const rend = paraNumeroBR(values.rendimento);
    const perdidasRaw = paraNumeroBR(values.unidadesPerdidas);
    const perdidas = Number.isFinite(perdidasRaw) ? perdidasRaw : 0;
    if (!Number.isFinite(rend) || rend <= 0) {
      form.setFields([{ name: 'rendimento', errors: ['O rendimento deve ser maior que zero.'] }]);
      return;
    }
    if (perdidas >= rend) {
      form.setFields([
        { name: 'unidadesPerdidas', errors: ['As perdas devem ser menores que o rendimento da fornada.'] },
      ]);
      message.warning('As perdas devem ser menores que o rendimento da fornada.');
      return;
    }
    if (itensCalculados.length > 100) {
      message.warning('A receita pode ter no máximo 100 itens.');
      return;
    }
    if (recipeGroups.length > 30) {
      message.warning('A receita pode ter no máximo 30 grupos de ingredientes.');
      return;
    }

    const numeroOuNulo = (valor: unknown): number | null => {
      if (valor === undefined || valor === null || valor === '') return null;
      const n = paraNumeroBR(valor);
      return Number.isFinite(n) ? n : null;
    };
    const numeroOuZero = (valor: unknown): number => {
      const n = paraNumeroBR(valor);
      return Number.isFinite(n) ? n : 0;
    };

    const payload = {
      nome: (values.nome || '').trim(),
      categoria: values.categoria || categorias[0]?.id || 'outros',
      rendimento: round2(rend) || rend,
      rendimentoUnidade: (values.rendimentoUnidade || 'unidades').trim(),
      descricao: (values.descricao || '').trim(),
      modoPreparo: (values.modoPreparo || '').trim(),
      tempoPreparoMin: numeroOuNulo(values.tempoPreparoMin),
      tempoFornoMin: numeroOuNulo(values.tempoFornoMin),
      temperaturaFornoC: numeroOuNulo(values.temperaturaFornoC),
      fotoDataUrl: receita?.fotoDataUrl ?? null,
      itens: itensCalculados,
      gruposIngredientes: recipeGroups,
      custoIngredientes: totais.custoIngredientes,
      custoEmbalagens: totais.custoEmbalagens,
      custoEnergia: totais.custoEnergia,
      custoAgua: totais.custoAgua,
      custoMaoDeObra: totais.custoMaoDeObra,
      custoIndireto: totais.custoIndireto,
      custoTotal: totais.custoTotal,
      custoUnitario: totais.custoUnitario,
      valorHoraMaoDeObra: numeroOuZero(values.valorHoraMaoDeObra),
      unidadesPerdidas: perdidas,
      unidadesVendaveis: totais.unidadesVendaveis,
      margemLucroDesejada: numeroOuZero(values.margemLucroDesejada),
      precoVendaSugerido: lucroCalc.precoSugerido,
      precoVendaPraticado: lucroCalc.precoFinal,
      lucroPorUnidade: lucroCalc.lucroPorUnidade,
    };

    setSubmitting(true);
    setSaving(true);
    try {
      if (isEdit && receita) {
        await firestoreModules.updateReceita(receita.id, payload);
        message.success(`Receita "${payload.nome}" atualizada com sucesso.`);
      } else {
        await firestoreModules.createReceita(payload);
        message.success(`Receita "${payload.nome}" gravada com sucesso.`);
      }
      onClose();
    } catch (error: any) {
      message.error(error?.message || 'Não foi possível salvar a receita.');
    } finally {
      setSaving(false);
      setSubmitting(false);
    }
  };

  const itemGroupOptions = [
    { value: '', label: 'Sem grupo' },
    ...recipeGroups.map((g) => ({ value: g.id, label: g.nome })),
  ];

  return (
    <ModalWrapper
      open={open}
      onClose={onClose}
      onConfirm={handleSubmit}
      title={isEdit ? `Editar Receita · ${receita?.nome || ''}` : 'Nova Receita'}
      confirmText={isEdit ? 'Salvar receita' : 'Criar receita'}
      loading={saving}
      width={920}
      destroyOnHidden={false}
      forceRender
    >
      <Form form={form} layout="vertical" requiredMark="optional" autoComplete="off">
        {/* Ingredients validation error */}
        <Form.Item name="_ingredients" noStyle shouldUpdate>
          {({ getFieldError }) => {
            const errors = getFieldError('_ingredients');
            return errors?.length ? (
              <Alert type="error" showIcon message={errors.join(', ')} style={{ marginBottom: 16 }} />
            ) : null;
          }}
        </Form.Item>
        <Row gutter={12}>
          <Col xs={24} sm={14}>
            <Form.Item
              name="nome"
              label="Nome da receita"
              rules={[
                { required: true, whitespace: true, message: 'Informe o nome da receita.' },
                { max: 100, message: 'O nome deve ter no máximo 100 caracteres.' },
              ]}
            >
              <Input placeholder="Ex.: Pão francês, Bolo de cenoura..." maxLength={100} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={10}>
            <Form.Item
              name="categoria"
              label="Categoria"
              rules={[{ required: true, message: 'Selecione a categoria.' }]}
            >
              <Select options={categorias.map((c) => ({ value: c.id, label: c.nome }))} />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12}>
          <Col xs={12} sm={8}>
            <Form.Item
              name="rendimento"
              label="Rendimento da fornada"
              rules={[
                { required: true, message: 'Informe o rendimento.' },
                regraNumero('rendimento', { artigo: 'o' }),
              ]}
            >
              <BrazilianInputNumber step={1} style={{ width: '100%' }} inputMode="decimal" />
            </Form.Item>
          </Col>
          <Col xs={12} sm={8}>
            <Form.Item
              name="rendimentoUnidade"
              label="Unidade do rendimento"
              rules={[
                { required: true, whitespace: true, message: 'Informe a unidade.' },
                { max: 50, message: 'Máximo de 50 caracteres.' },
              ]}
            >
              <Input placeholder="unidades, pães, fatias..." maxLength={50} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={4}>
            <Form.Item
              name="margemLucroDesejada"
              label="Margem desejada (%)"
              rules={[
                { required: true, message: 'Informe a margem.' },
                regraNumero('margem', { artigo: 'a', permitirZero: true }),
              ]}
            >
              <BrazilianInputNumber step={1} style={{ width: '100%' }} inputMode="decimal" />
            </Form.Item>
          </Col>
          <Col xs={12} sm={4}>
            <Form.Item
              name="precoVendaPraticado"
              label="Preço praticado (R$)"
              tooltip="Deixe 0 para usar o preço sugerido pela margem desejada."
              rules={[
                { required: true, message: 'Informe o preço.' },
                regraNumero('preço', { artigo: 'o', permitirZero: true }),
              ]}
            >
              <BrazilianInputNumber step={0.01} precision={2} style={{ width: '100%' }} inputMode="decimal" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item name="descricao" label="Descrição">
              <Input.TextArea rows={2} maxLength={500} placeholder="Descrição curta da receita" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="modoPreparo" label="Modo de preparo">
              <Input.TextArea rows={2} maxLength={2000} placeholder="Passo a passo do preparo" />
            </Form.Item>
          </Col>
        </Row>

        <Collapse
          size="small"
          style={{ marginBottom: 16 }}
          items={[
            {
              key: 'indiretos',
              label: 'Custos indiretos, tempos e perdas (opcional)',
              children: (
                <Row gutter={12}>
                  <Col xs={12} sm={8}>
                    <Form.Item
                      name="tempoPreparoMin"
                      label="Tempo de preparo (min)"
                      rules={[regraNumero('tempo de preparo', { artigo: 'o', permitirZero: true })]}
                    >
                      <BrazilianInputNumber step={1} style={{ width: '100%' }} inputMode="decimal" />
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={8}>
                    <Form.Item
                      name="tempoFornoMin"
                      label="Tempo de forno (min)"
                      rules={[regraNumero('tempo de forno', { artigo: 'o', permitirZero: true })]}
                    >
                      <BrazilianInputNumber step={1} style={{ width: '100%' }} inputMode="decimal" />
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={8}>
                    <Form.Item
                      name="temperaturaFornoC"
                      label="Temperatura do forno (°C)"
                      rules={[regraNumero('temperatura do forno', { artigo: 'a', permitirZero: true })]}
                    >
                      <BrazilianInputNumber step={1} style={{ width: '100%' }} inputMode="decimal" />
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Form.Item
                      name="custoEnergia"
                      label="Energia (R$/fornada)"
                      rules={[regraNumero('custo de energia', { artigo: 'o', permitirZero: true })]}
                    >
                      <BrazilianInputNumber step={0.01} precision={2} style={{ width: '100%' }} inputMode="decimal" />
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Form.Item
                      name="custoAgua"
                      label="Água (R$/fornada)"
                      rules={[regraNumero('custo de água', { artigo: 'o', permitirZero: true })]}
                    >
                      <BrazilianInputNumber step={0.01} precision={2} style={{ width: '100%' }} inputMode="decimal" />
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Form.Item
                      name="valorHoraMaoDeObra"
                      label="Mão de obra (R$/hora)"
                      rules={[regraNumero('valor da mão de obra', { artigo: 'o', permitirZero: true })]}
                    >
                      <BrazilianInputNumber step={0.01} precision={2} style={{ width: '100%' }} inputMode="decimal" />
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Form.Item
                      name="unidadesPerdidas"
                      label="Unidades perdidas"
                      rules={[regraNumero('quantidade de unidades perdidas', { artigo: 'a', permitirZero: true })]}
                    >
                      <BrazilianInputNumber step={1} style={{ width: '100%' }} inputMode="decimal" />
                    </Form.Item>
                  </Col>
                </Row>
              ),
            },
          ]}
        />

        {/* Ingredientes */}
        <Card
          ref={ingredientsCardRef}
          size="small"
          title={`Ingredientes e embalagens (${itensCalculados.length})`}
          style={{ marginBottom: 16 }}
        >
          {itensCalculados.length === 0 && (
            <Alert
              type="warning"
              showIcon
              message="Nenhum ingrediente ou embalagem adicionado"
              description="Selecione um insumo ou receita base acima e clique em 'Adicionar item à receita' para começar."
              style={{ marginBottom: 16 }}
            />
          )}
          {recipeGroups.length > 0 && (
            <Space wrap size={6} style={{ marginBottom: 12 }}>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Grupos da receita:
              </Typography.Text>
              {recipeGroups.map((grupo) => (
                <Tag
                  key={grupo.id}
                  color="geekblue"
                  closable
                  onClose={(e) => {
                    e.preventDefault();
                    handleRemoveGroup(grupo.id);
                  }}
                >
                  {grupo.nome}
                </Tag>
              ))}
            </Space>
          )}

          <Row gutter={[8, 8]} align="bottom" style={{ marginBottom: 12 }}>
            <Col xs={12} sm={4}>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Tipo
              </Typography.Text>
              <Select
                style={{ width: '100%' }}
                value={sourceType}
                onChange={handleSourceTypeChange}
                options={[
                  { value: 'insumo', label: 'Insumo' },
                  { value: 'receita', label: 'Receita base' },
                ]}
              />
            </Col>
            <Col xs={24} sm={8}>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {sourceType === 'insumo' ? 'Insumo' : 'Receita base'}
              </Typography.Text>
              <Select
                showSearch
                style={{ width: '100%' }}
                placeholder={sourceType === 'insumo' ? 'Selecione o insumo' : 'Selecione a receita'}
                value={targetId}
                onChange={handleTargetChange}
                optionFilterProp="label"
                options={targetOptions}
                notFoundContent="Nenhuma opção encontrada"
              />
            </Col>
            <Col xs={8} sm={4}>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Quantidade
              </Typography.Text>
              <BrazilianInputNumber
                step={1}
                style={{ width: '100%' }}
                value={itemQty}
                onChange={(v: number | string | null) => setItemQty(typeof v === 'number' ? v : v === null ? null : Number(v))}
                inputMode="decimal"
              />
            </Col>
            <Col xs={8} sm={3}>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Unidade
              </Typography.Text>
              <Select
                style={{ width: '100%' }}
                value={itemUnit}
                onChange={setItemUnit}
                options={unitOptions}
                disabled={!targetId}
                placeholder="un"
              />
            </Col>
            <Col xs={8} sm={5}>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Grupo
              </Typography.Text>
              <Select
                style={{ width: '100%' }}
                value={itemGrupoId}
                onChange={setItemGrupoId}
                options={itemGroupOptions}
              />
            </Col>
          </Row>
          <Button type="dashed" icon={<PlusOutlined />} onClick={handleAddItem} block style={{ marginBottom: 12 }}>
            Adicionar item à receita
          </Button>

          <Collapse
            size="small"
            ghost
            style={{ marginBottom: 12 }}
            items={[
              {
                key: 'grupos',
                label: 'Grupos de ingredientes e modelos',
                children: (
                  <Space direction="vertical" size={10} style={{ width: '100%' }}>
                    <Space.Compact style={{ width: '100%' }}>
                      <Input
                        placeholder="Nome do novo grupo (ex.: Massa, Cobertura)"
                        value={newGroupName}
                        maxLength={60}
                        onChange={(e) => setNewGroupName(e.target.value)}
                        onPressEnter={handleAddGroup}
                      />
                      <Button icon={<PlusOutlined />} onClick={handleAddGroup}>
                        Criar grupo
                      </Button>
                    </Space.Compact>
                    {gruposCatalogo.length > 0 && (
                      <Space.Compact style={{ width: '100%' }}>
                        <Select
                          allowClear
                          style={{ width: '100%' }}
                          placeholder="Aplicar grupo modelo do catálogo..."
                          value={templateId}
                          onChange={setTemplateId}
                          options={gruposCatalogo.map((g) => ({
                            value: g.id,
                            label: `${g.nome} (${g.itens.length} itens)`,
                          }))}
                        />
                        <Button onClick={handleApplyTemplate} disabled={!templateId}>
                          Aplicar grupo
                        </Button>
                      </Space.Compact>
                    )}
                  </Space>
                ),
              },
            ]}
          />

          {itensCalculados.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Nenhum item adicionado. Selecione insumos ou receitas base acima."
            />
          ) : (
            <Space direction="vertical" size={8} style={{ width: '100%' }}>
              {itensCalculados.map((item, index) => {
                const grupo = recipeGroups.find((g) => g.id === item.grupoId);
                return (
                  <div
                    key={`${item.insumoId || item.receitaId || item.insumoNome}-${index}`}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 10px',
                      border: '1px solid var(--ant-border)',
                      borderRadius: 8,
                    }}
                  >
                    <div style={{ minWidth: 0, flex: '1 1 190px' }}>
                      <Space wrap size={4}>
                        <Typography.Text strong>{item.insumoNome}</Typography.Text>
                        <Tag color={item.categoria === 'embalagem' ? 'gold' : 'green'}>{item.categoria}</Tag>
                        {item.sourceType === 'receita' && <Tag color="purple">Receita base</Tag>}
                        {grupo && <Tag color="geekblue">{grupo.nome}</Tag>}
                      </Space>
                      <div>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {formatQuantity(item.quantidadeUsada)} {item.unidadeUsada} ·{' '}
                          {formatarMoeda(item.custoItem)}
                        </Typography.Text>
                      </div>
                    </div>
                    <Space size={4} wrap>
                      <Select
                        size="small"
                        style={{ minWidth: 120 }}
                        value={item.grupoId || ''}
                        options={itemGroupOptions}
                        onChange={(value) =>
                          setItens((prev) =>
                            prev.map((it, i) => (i === index ? { ...it, grupoId: value || null } : it))
                          )
                        }
                        aria-label={`Grupo de ${item.insumoNome}`}
                      />
                      <Button
                        type="text"
                        danger
                        size="small"
                        icon={<DeleteOutlined />}
                        aria-label={`Remover ${item.insumoNome}`}
                        onClick={() => setItens((prev) => prev.filter((_, i) => i !== index))}
                      />
                    </Space>
                  </div>
                );
              })}
            </Space>
          )}
        </Card>

        {/* Resumo de custos */}
        <Card size="small" title="Resumo de custos e precificação">
          <Row gutter={[8, 8]}>
            <Col xs={12} sm={6}>
              <Statistic title="Ingredientes" value={formatarMoeda(totais.custoIngredientes)} valueStyle={{ fontSize: 15 }} />
            </Col>
            <Col xs={12} sm={6}>
              <Statistic title="Embalagens" value={formatarMoeda(totais.custoEmbalagens)} valueStyle={{ fontSize: 15 }} />
            </Col>
            <Col xs={12} sm={6}>
              <Statistic title="Custos indiretos" value={formatarMoeda(totais.custoIndireto)} valueStyle={{ fontSize: 15 }} />
            </Col>
            <Col xs={12} sm={6}>
              <Statistic title="Custo total" value={formatarMoeda(totais.custoTotal)} valueStyle={{ fontSize: 15 }} />
            </Col>
            <Col xs={12} sm={6}>
              <Statistic
                title={`Custo unitário (/ ${formatQuantity(totais.unidadesVendaveis)} un.)`}
                value={formatarMoeda(totais.custoUnitario)}
                valueStyle={{ fontSize: 15 }}
              />
            </Col>
            <Col xs={12} sm={6}>
              <Statistic title="Preço sugerido" value={formatarMoeda(lucroCalc.precoSugerido)} valueStyle={{ fontSize: 15 }} />
            </Col>
            <Col xs={12} sm={6}>
              <Statistic title="Preço final" value={formatarMoeda(lucroCalc.precoFinal)} valueStyle={{ fontSize: 15 }} />
            </Col>
            <Col xs={12} sm={6}>
              <Statistic
                title="Lucro / unidade"
                value={formatarMoeda(lucroCalc.lucroPorUnidade)}
                valueStyle={{ fontSize: 15, color: lucroCalc.lucroPorUnidade >= 0 ? '#389e0d' : '#cf1322' }}
              />
            </Col>
          </Row>
          {lucroCalc.precoAbaixoDoMinimo && (
            <Alert
              type="warning"
              showIcon
              style={{ marginTop: 12 }}
              message={`Preço praticado abaixo do mínimo recomendado de ${formatarMoeda(lucroCalc.precoMinimo)}.`}
            />
          )}
        </Card>
      </Form>
    </ModalWrapper>
  );
}
