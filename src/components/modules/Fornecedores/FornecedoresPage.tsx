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
import { normalizarTextoBusca } from '../../../utils/search';
import {
  DeleteOutlined,
  EditOutlined,
  MailOutlined,
  PhoneOutlined,
  PlusOutlined,
  SearchOutlined,
  ShopOutlined,
  SwapOutlined,
  TruckOutlined,
} from '@ant-design/icons';
import PageHeader from '../../common/PageHeader';
import ModalWrapper from '../../common/ModalWrapper';
import { useFornecedores, type Fornecedor } from '../../../hooks/useFornecedores';
import { useInsumos } from '../../../hooks/useInsumos';
import { compareSupplierOffers, type SupplierOffer } from '../../../utils/supplierComparison';
import { correspondeBusca } from '../../../utils/search';
import { formatarMoeda } from '../../../utils/costCalculator';
import { maskPhone } from '../../../utils/format';

interface FornecedorFormValues {
  name: string;
  phone?: string;
  email?: string;
  observation?: string;
}

function FornecedorFormModal({
  open,
  onClose,
  initialData,
  create,
  update,
  fornecedores,
}: {
  open: boolean;
  onClose: () => void;
  initialData: Fornecedor | null;
  create: (data: any) => Promise<void>;
  update: (id: string, data: any) => Promise<void>;
  fornecedores: Array<{ id: string; name: string }>;
}) {
  const [form] = Form.useForm<FornecedorFormValues>();
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(initialData);

  // Check for duplicate supplier name (case-insensitive, normalized)
  const checkDuplicateName = (name: string, excludeId?: string) => {
    const normalized = normalizarTextoBusca(name);
    return fornecedores.some(
      (f) => normalizarTextoBusca(f.name) === normalized && f.id !== excludeId
    );
  };

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (initialData) {
      form.setFieldsValue({
        name: initialData.name,
        phone: initialData.phone || '',
        email: initialData.email || '',
        observation: initialData.observation || '',
      });
    } else {
      form.setFieldsValue({ name: '', phone: '', email: '', observation: '' });
    }
  }, [open, initialData, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      // Check duplicate name before saving
      const duplicate = checkDuplicateName(values.name.trim(), initialData?.id);
      if (duplicate) {
        form.setFields([
          {
            name: 'name',
            errors: ['Já existe um fornecedor com este nome.'],
          },
        ]);
        message.warning('Já existe um fornecedor com este nome.');
        return;
      }
      setSaving(true);
      const payload = {
        name: values.name.trim(),
        phone: (values.phone || '').trim(),
        email: (values.email || '').trim(),
        observation: (values.observation || '').trim(),
      };
      if (isEdit && initialData) {
        await update(initialData.id, payload);
        message.success('Fornecedor atualizado com sucesso.');
      } else {
        await create(payload);
        message.success('Fornecedor cadastrado com sucesso.');
      }
      onClose();
    } catch (error: any) {
      if (error?.errorFields) return;
      message.error(error?.message || 'Não foi possível salvar o fornecedor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalWrapper
      open={open}
      onClose={onClose}
      onConfirm={handleSubmit}
      title={isEdit ? 'Editar Fornecedor' : 'Novo Fornecedor'}
      confirmText={isEdit ? 'Salvar alterações' : 'Cadastrar'}
      loading={saving}
      width={560}
      destroyOnHidden={false}
      forceRender
    >
      <Form form={form} layout="vertical" requiredMark="optional" autoComplete="off">
        <Form.Item
          name="name"
          label="Nome do fornecedor"
          rules={[
            { required: true, whitespace: true, message: 'Informe o nome do fornecedor.' },
            { max: 100, message: 'O nome deve ter no máximo 100 caracteres.' },
          ]}
        >
          <Input placeholder="Ex.: Cia Pack Distribuidora" maxLength={100} />
        </Form.Item>
        <Form.Item
          name="phone"
          label="Telefone"
          rules={[{ max: 40, message: 'O telefone deve ter no máximo 40 caracteres.' }]}
        >
          <Input
            placeholder="(11) 99999-9999"
            inputMode="tel"
            maxLength={40}
            onChange={(e) => form.setFieldValue('phone', maskPhone(e.target.value))}
          />
        </Form.Item>
        <Form.Item
          name="email"
          label="E-mail"
          rules={[
            { type: 'email', message: 'Informe um e-mail válido.' },
            { max: 120, message: 'O e-mail deve ter no máximo 120 caracteres.' },
          ]}
        >
          <Input placeholder="contato@fornecedor.com" inputMode="email" maxLength={120} />
        </Form.Item>
        <Form.Item
          name="observation"
          label="Observações"
          rules={[{ max: 300, message: 'As observações devem ter no máximo 300 caracteres.' }]}
        >
          <Input.TextArea rows={3} placeholder="Condições de pagamento, prazo de entrega..." maxLength={300} showCount />
        </Form.Item>
      </Form>
    </ModalWrapper>
  );
}

interface ComparableInsumoOffer extends SupplierOffer {
  fornecedor: string;
  marca?: string;
}

function formatarPrecoBase(pricePerBaseUnit: number, baseUnit: 'g' | 'ml' | 'un'): string {
  if (baseUnit === 'un') {
    return formatarMoeda(pricePerBaseUnit, pricePerBaseUnit < 1 ? 4 : 2) + ' / un';
  }
  const perBigUnit = pricePerBaseUnit * 1000;
  const label = baseUnit === 'g' ? 'kg' : 'L';
  return formatarMoeda(perBigUnit, perBigUnit < 1 ? 4 : 2) + ` / ${label}`;
}

export default function FornecedoresPage() {
  const { fornecedores, loading, error, create, update, remove, refresh } = useFornecedores();
  const { insumos, loading: loadingInsumos } = useInsumos();
  const [activeTab, setActiveTab] = useState('fornecedores');
  const [search, setSearch] = useState('');
  const [comparisonSearch, setComparisonSearch] = useState('');
  const [supplierFilter, setSupplierFilter] = useState<string | undefined>(undefined);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Fornecedor | null>(null);

  const filteredFornecedores = useMemo(() => {
    return fornecedores.filter((f) =>
      correspondeBusca(search, [f.name, f.phone, f.email, f.observation])
    );
  }, [fornecedores, search]);

  const offers = useMemo<ComparableInsumoOffer[]>(() => {
    return insumos.map((insumo) => ({
      id: insumo.id,
      nome: insumo.name,
      grupoComparacao: insumo.equivalentName || insumo.name,
      unidade: insumo.unit,
      quantidade: insumo.packageQty,
      preco: insumo.price,
      custoUnitario: insumo.unitCost,
      fornecedor: insumo.supplier || 'Não informado',
      marca: insumo.brand,
    }));
  }, [insumos]);

  const comparisonGroups = useMemo(() => {
    const groups = compareSupplierOffers(offers.filter((offer) => {
      if (!supplierFilter) return true;
      return offer.fornecedor === supplierFilter;
    }));
    if (!comparisonSearch.trim()) return groups;
    return groups.filter((group) =>
      correspondeBusca(comparisonSearch, [
        group.nome,
        ...group.offers.map((item) => `${item.offer.nome} ${item.offer.fornecedor}`),
      ])
    );
  }, [offers, supplierFilter, comparisonSearch]);

  const supplierNames = useMemo(
    () => [...new Set(offers.map((o) => o.fornecedor))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [offers]
  );

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (fornecedor: Fornecedor) => {
    setEditing(fornecedor);
    setModalOpen(true);
  };

  const handleDelete = async (fornecedor: Fornecedor) => {
    try {
      await remove(fornecedor.id);
      message.success('Fornecedor excluído.');
    } catch (e: any) {
      message.error(e?.message || 'Não foi possível excluir o fornecedor.');
    }
  };

  return (
    <div>
      <PageHeader
        title="Fornecedores & Preços"
        subtitle="Cadastre fornecedores, compare preços por unidade e negocie melhor"
        action={
          <Button type="primary" size="large" icon={<PlusOutlined />} onClick={openCreate}>
            Novo Fornecedor
          </Button>
        }
      />

      {error && (
        <Alert
          type="error"
          showIcon
          message="Erro ao carregar fornecedores"
          description={error}
          action={
            <Button size="small" onClick={refresh}>
              Tentar novamente
            </Button>
          }
          style={{ marginBottom: 16 }}
        />
      )}

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={8}>
          <Card size="small" className="kpi-card">
            <Statistic
              title="Fornecedores"
              value={fornecedores.length}
              prefix={<TruckOutlined />}
              loading={loading}
            />
          </Card>
        </Col>
        <Col xs={12} md={8}>
          <Card size="small" className="kpi-card">
            <Statistic
              title="Insumos cadastrados"
              value={insumos.length}
              prefix={<ShopOutlined />}
              loading={loadingInsumos}
            />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card size="small" className="kpi-card">
            <Statistic
              title="Grupos comparáveis"
              value={compareSupplierOffers(offers).length}
              prefix={<SwapOutlined />}
              loading={loadingInsumos}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: 'fornecedores',
              label: `Fornecedores (${fornecedores.length})`,
              children: (
                <>
                  <Input
                    allowClear
                    prefix={<SearchOutlined />}
                    placeholder="Buscar fornecedor por nome, telefone, e-mail..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{ marginBottom: 16 }}
                  />
                  {loading ? (
                    <Row gutter={[12, 12]}>
                      {[1, 2, 3].map((i) => (
                        <Col xs={24} sm={12} lg={8} key={i}>
                          <Card size="small">
                            <Skeleton active paragraph={{ rows: 2 }} />
                          </Card>
                        </Col>
                      ))}
                    </Row>
                  ) : filteredFornecedores.length === 0 ? (
                    <Empty description={fornecedores.length === 0 ? 'Nenhum fornecedor cadastrado' : 'Nenhum fornecedor encontrado'}>
                      {fornecedores.length === 0 && (
                        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                          Cadastrar fornecedor
                        </Button>
                      )}
                    </Empty>
                  ) : (
                    <Row gutter={[12, 12]}>
                      {filteredFornecedores.map((fornecedor) => (
                        <Col xs={24} sm={12} lg={8} key={fornecedor.id}>
                          <Card
                            size="small"
                            title={
                              <Typography.Text strong ellipsis style={{ display: 'block' }}>
                                {fornecedor.name}
                              </Typography.Text>
                            }
                            extra={
                              <Space size={4}>
                                <Button
                                  type="text"
                                  size="small"
                                  icon={<EditOutlined />}
                                  aria-label={`Editar ${fornecedor.name}`}
                                  onClick={() => openEdit(fornecedor)}
                                />
                                <Popconfirm
                                  title="Excluir fornecedor?"
                                  description={`"${fornecedor.name}" será removido. Insumos vinculados não serão alterados.`}
                                  okText="Excluir"
                                  cancelText="Cancelar"
                                  okButtonProps={{ danger: true }}
                                  onConfirm={() => handleDelete(fornecedor)}
                                >
                                  <Button
                                    type="text"
                                    size="small"
                                    danger
                                    icon={<DeleteOutlined />}
                                    aria-label={`Excluir ${fornecedor.name}`}
                                  />
                                </Popconfirm>
                              </Space>
                            }
                          >
                            <Space direction="vertical" size={6} style={{ width: '100%' }}>
                              <Typography.Text type="secondary" ellipsis>
                                <PhoneOutlined /> {fornecedor.phone || 'Telefone não informado'}
                              </Typography.Text>
                              <Typography.Text type="secondary" ellipsis>
                                <MailOutlined /> {fornecedor.email || 'E-mail não informado'}
                              </Typography.Text>
                              {fornecedor.observation && (
                                <Typography.Paragraph
                                  type="secondary"
                                  ellipsis={{ rows: 2, expandable: true, symbol: 'mais' }}
                                  style={{ marginBottom: 0 }}
                                >
                                  {fornecedor.observation}
                                </Typography.Paragraph>
                              )}
                            </Space>
                          </Card>
                        </Col>
                      ))}
                    </Row>
                  )}
                </>
              ),
            },
            {
              key: 'comparacao',
              label: `Comparar preços (${comparisonGroups.length})`,
              children: (
                <>
                  <Row gutter={[8, 8]} style={{ marginBottom: 16 }}>
                    <Col xs={24} md={14}>
                      <Input
                        allowClear
                        prefix={<SearchOutlined />}
                        placeholder="Buscar grupo, insumo ou fornecedor..."
                        value={comparisonSearch}
                        onChange={(e) => setComparisonSearch(e.target.value)}
                      />
                    </Col>
                    <Col xs={24} md={10}>
                      <Select
                        allowClear
                        showSearch
                        style={{ width: '100%' }}
                        placeholder="Filtrar por fornecedor"
                        value={supplierFilter}
                        onChange={setSupplierFilter}
                        options={supplierNames.map((name) => ({ value: name, label: name }))}
                        optionFilterProp="label"
                      />
                    </Col>
                  </Row>

                  {loadingInsumos ? (
                    <Skeleton active paragraph={{ rows: 4 }} />
                  ) : comparisonGroups.length === 0 ? (
                    <Empty description="Nenhum grupo de comparação encontrado. Preencha o 'grupo de comparação' dos insumos para agrupá-los." />
                  ) : (
                    <Row gutter={[12, 12]}>
                      {comparisonGroups.map((group) => (
                        <Col xs={24} lg={12} key={group.key}>
                          <Card
                            size="small"
                            title={
                              <Space wrap size={6}>
                                <Typography.Text strong>{group.nome}</Typography.Text>
                                <Tag color="blue">
                                  {group.baseUnit === 'g' ? 'peso' : group.baseUnit === 'ml' ? 'volume' : 'unidade'}
                                </Tag>
                                <Tag>{group.offers.length} oferta(s)</Tag>
                              </Space>
                            }
                          >
                            <Space direction="vertical" size={8} style={{ width: '100%' }}>
                              {group.offers.map((item, index) => (
                                <div
                                  key={item.offer.id}
                                  style={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    justifyContent: 'space-between',
                                    gap: 6,
                                    padding: '8px 10px',
                                    borderRadius: 8,
                                    border: '1px solid var(--ant-border)',
                                    background: index === 0 ? 'rgba(82, 196, 26, 0.08)' : 'var(--ant-bg-container)',
                                  }}
                                >
                                  <div style={{ minWidth: 0, flex: '1 1 160px' }}>
                                    <Space wrap size={4}>
                                      <Typography.Text strong>{item.offer.fornecedor}</Typography.Text>
                                      {index === 0 && group.offers.length > 1 && (
                                        <Tag color="success" style={{ marginInlineEnd: 0 }}>
                                          Melhor preço
                                        </Tag>
                                      )}
                                    </Space>
                                    <div>
                                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                                        {item.offer.nome}
                                        {item.offer.marca ? ` · ${item.offer.marca}` : ''}
                                      </Typography.Text>
                                    </div>
                                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                                      Embalagem: {item.offer.quantidade} {item.offer.unidade} por{' '}
                                      {formatarMoeda(item.offer.preco)}
                                    </Typography.Text>
                                  </div>
                                  <div style={{ textAlign: 'right', alignSelf: 'center' }}>
                                    <Typography.Text strong style={{ color: index === 0 ? '#389e0d' : undefined }}>
                                      {formatarPrecoBase(item.pricePerBaseUnit, group.baseUnit)}
                                    </Typography.Text>
                                  </div>
                                </div>
                              ))}
                            </Space>
                          </Card>
                        </Col>
                      ))}
                    </Row>
                  )}
                </>
              ),
            },
          ]}
        />
      </Card>

      <FornecedorFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialData={editing}
        create={create}
        update={update}
        fornecedores={fornecedores}
      />

    </div>
  );
}
