import { useState, useEffect, useCallback, type ReactNode } from 'react';
import {
  Card,
  Tag,
  Button,
  Space,
  Badge,
  Tooltip,
  Dropdown,
  Menu,
  Avatar,
  Typography,
  Divider,
  Row,
  Col,
  Input,
  Select,
  Empty,
  Alert,
  Skeleton,
  Popconfirm,
  Modal,
  Form,
  Switch,
  Radio,
  Pagination,
  message,
} from 'antd';
import { BrazilianInputNumber } from '../../common';
import { normalizarTextoBusca, correspondeBusca } from '../../../utils/search';
import { validarValorNaoNegativo, validarValorPositivo, paraNumeroBR } from '../../../utils/validation';
import {
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  FilterOutlined,
  SearchOutlined,
  PlusOutlined,
  DownloadOutlined,
  WarningOutlined,
  ExclamationCircleOutlined,
  SyncOutlined,
  LoadingOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  SwapOutlined,
  FieldNumberOutlined,
  DollarOutlined,
  InboxOutlined,
  ShoppingOutlined,
  GiftOutlined,
  TableOutlined,
  BarsOutlined,
  TruckOutlined,
  ExpandAltOutlined,
  CompressOutlined,
  UserOutlined,
  ExperimentOutlined,
  AppstoreOutlined,
} from '@ant-design/icons';
import { theme as antdTheme } from 'antd';
import { useInsumos } from '../../../hooks/useInsumos';
import { useFornecedores } from '../../../hooks/useFornecedores';
import PageHeader from '../../common/PageHeader';
import KPICard from '../../common/KPICard';
import DataTable from '../../common/DataTable';
import StatusTag from '../../common/StatusTag';
import ModalWrapper from '../../common/ModalWrapper';
import FormLayout from '../../common/FormLayout';
import { useResponsive } from '../../../hooks/useResponsive';

const { Text, Title } = Typography;
const { Option } = Select;
const { TextArea } = Input;

type SortKey = 'name' | 'category' | 'supplier' | 'unit' | 'stock' | 'unitCost' | 'price';

interface Insumo {
  id: string;
  name: string;
  category: 'ingrediente' | 'embalagem' | 'outro';
  supplier: string;
  supplierId: string;
  unit: string;
  packageQty: number;
  stock: number;
  minStock: number;
  price: number;
  unitCost: number;
  brand?: string;
  equivalentName: string;
  conversionBaseUnit?: 'g' | 'ml';
  conversionXicara?: number;
  conversionColherSopa?: number;
  conversionColherCha?: number;
  conversionUn?: number;
  createdAt?: Date;
  updatedAt?: Date;
  createdByName?: string;
  [key: string]: any;
}

interface InsumoFormModalProps {
  open: boolean;
  onClose: () => void;
  initialData: Insumo | null;
  fornecedores: Array<{ id: string; name: string }>;
  insumos: Insumo[];
  onSuccess: () => void;
  create: (data: any) => Promise<void>;
  update: (id: string, data: any) => Promise<void>;
  createFornecedor: (data: { name: string }) => Promise<string>;
  destroyOnHidden?: boolean;
  forceRender?: boolean;
}

function InsumoFormModal({ open, onClose, initialData, fornecedores, insumos, onSuccess, create, update, createFornecedor, destroyOnHidden = false, forceRender = false }: InsumoFormModalProps) {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const isEdit = !!initialData;
  const [formReady, setFormReady] = useState(false);
  const [showCreateSupplier, setShowCreateSupplier] = useState(false);
  const [creatingSupplier, setCreatingSupplier] = useState(false);

  // Check for duplicate insumo name (case-insensitive, normalized)
  const checkDuplicateName = (name: string, excludeId?: string) => {
    const normalized = normalizarTextoBusca(name);
    return insumos.some(
      (i) => normalizarTextoBusca(i.name) === normalized && i.id !== excludeId
    );
  };

  useEffect(() => {
    setFormReady(true);
  }, []);

  useEffect(() => {
    if (!formReady) return;
    if (open) {
      form.setFieldsValue(initialData || {
        category: 'ingrediente',
        unit: 'kg',
        stock: 0,
        minStock: 1,
        packageQty: 1,
      });
    } else {
      form.resetFields();
    }
  }, [open, initialData, form, formReady]);

  const onFinish = async (values: any) => {
    // Check duplicate name before saving
    const duplicate = checkDuplicateName(values.name.trim(), initialData?.id);
    if (duplicate) {
      form.setFields([
        {
          name: 'name',
          errors: ['Já existe um insumo com este nome.'],
        },
      ]);
      message.warning('Já existe um insumo com este nome.');
      return;
    }

    setLoading(true);
    try {
      const packageQty = paraNumeroBR(values.packageQty);
      const price = paraNumeroBR(values.price);
      const stock = paraNumeroBR(values.stock);
      const minStock = paraNumeroBR(values.minStock);
      const conversionXicara = paraNumeroBR(values.conversionXicara);
      const conversionColherSopa = paraNumeroBR(values.conversionColherSopa);
      const conversionColherCha = paraNumeroBR(values.conversionColherCha);
      const conversionUn = paraNumeroBR(values.conversionUn);

      if (!Number.isFinite(packageQty) || packageQty <= 0) {
        form.setFields([{ name: 'packageQty', errors: ['Informe uma quantidade de embalagem válida.'] }]);
        message.warning('Informe uma quantidade de embalagem válida.');
        return;
      }
      if (!Number.isFinite(price) || price < 0) {
        form.setFields([{ name: 'price', errors: ['Informe um preço válido.'] }]);
        message.warning('Informe um preço válido.');
        return;
      }

      const unitCost = price / packageQty;
      const selectedSupplier = fornecedores.find((f) => f.id === values.supplierId);
      const supplier = selectedSupplier?.name || initialData?.supplier || values.supplier || 'Não informado';
      const payload = {
        ...values,
        packageQty,
        stock: Number.isFinite(stock) ? stock : 0,
        minStock: Number.isFinite(minStock) ? minStock : 0,
        price,
        supplier,
        unitCost,
        conversionXicara: Number.isFinite(conversionXicara) ? conversionXicara : undefined,
        conversionColherSopa: Number.isFinite(conversionColherSopa) ? conversionColherSopa : undefined,
        conversionColherCha: Number.isFinite(conversionColherCha) ? conversionColherCha : undefined,
        conversionUn: Number.isFinite(conversionUn) ? conversionUn : undefined,
      };

      if (isEdit) {
        await update(initialData!.id, payload);
      } else {
        await create(payload);
      }
      message.success(isEdit ? 'Insumo atualizado com sucesso.' : 'Insumo cadastrado com sucesso.');
      onSuccess();
    } catch (e: any) {
      console.error('Erro ao salvar insumo:', e);
      message.error(e?.message || 'Não foi possível salvar o insumo.');
    } finally {
      setLoading(false);
    }
  };

  const formKey = open ? 'open' : 'closed';

  return (
    <ModalWrapper
      open={open}
      onClose={onClose}
      onConfirm={() => form.validateFields().then(onFinish).catch(() => {})}
      title={isEdit ? 'Editar Insumo' : 'Novo Insumo ou Embalagem'}
      confirmText="Salvar"
      loading={loading}
      width={560}
      destroyOnHidden={destroyOnHidden}
      forceRender={forceRender}
    >
      <FormLayout key={formKey} form={form} columns={2}>
        <Form.Item name="category" label="Grupo / Categoria" rules={[{ required: true, message: 'Selecione o grupo.' }]}>
          <Select
            options={[
              { value: 'ingrediente', label: 'Ingrediente (Farinhas, Fermentos, Manteiga, Sal, etc.)' },
              { value: 'embalagem', label: 'Embalagem Descartável (Sacolas, Formas, etc.)' },
              { value: 'outro', label: 'Outros Insumos (Gás, Papel Manteiga, Etiquetas)' },
            ]}
            showSearch
            placeholder="Selecione o grupo"
          />
        </Form.Item>

        <Form.Item name="name" label="Nome do Material" rules={[{ required: true, whitespace: true, message: 'Informe o nome do material.' }]}>
          <Input placeholder="Ex: Farinha de Trigo Especial Tipo 1 ou Sacola Kraft" />
        </Form.Item>

        <Form.Item name="equivalentName" label="Ingrediente Equivalente" rules={[{ required: true, whitespace: true, message: 'Informe o ingrediente equivalente.' }]}>
          <Input placeholder="Ex: Farinha de trigo" />
        </Form.Item>

        <Form.Item name="brand" label="Marca (opcional)">
          <Input placeholder="Marca da embalagem" />
        </Form.Item>

        <Form.Item name="supplierId" label="Fornecedor" rules={[{ required: true, message: 'Selecione o fornecedor.' }]}>
          <Select
            options={fornecedores.map(f => ({ value: f.id, label: f.name }))}
            showSearch
            placeholder="Selecione ou cadastre um fornecedor..."
            allowClear
            filterOption={(input, option) => !!option && normalizarTextoBusca(input).split(' ').every(term => normalizarTextoBusca(option.label).includes(term))}
            notFoundContent={<span style={{ color: 'var(--ant-text-tertiary)' }}>Nenhum fornecedor encontrado — use o botão abaixo para cadastrar</span>}
            dropdownRender={(menu) => (
              <>
                {menu}
                <div style={{ borderTop: '1px solid var(--ant-border)', padding: 8, marginTop: 4 }}>
                  <Button
                    type="dashed"
                    block
                    icon={<PlusOutlined />}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      setShowCreateSupplier(true);
                    }}
                  >
                    + Cadastrar novo fornecedor
                  </Button>
                </div>
              </>
            )}
          />
        </Form.Item>

        <Form.Item name="packageQty" label="Qtd. da Embalagem" rules={[
          { required: true, message: 'Informe uma quantidade de embalagem válida.' },
          ({ getFieldValue }: { getFieldValue: (name: string) => unknown }) => {
            const value = getFieldValue('packageQty');
            if (value === undefined || value === null || value === '' || Number.isNaN(value)) return Promise.resolve();
            const err = validarValorPositivo(value, 'quantidade da embalagem');
            return err ? Promise.reject(new Error(err)) : Promise.resolve();
          }
        ] as any}>
          <BrazilianInputNumber min={0.001} step={0.001} style={{ width: '100%' }} inputMode="decimal" placeholder="Ex: 5, 500 ou 100" />
        </Form.Item>

        <Form.Item name="unit" label="Unidade de Compra" rules={[{ required: true, message: 'Selecione a unidade.' }]}>
          <Select
            options={['kg', 'g', 'L', 'ml', 'un'].map(u => ({ value: u, label: u }))}
            placeholder="Selecione"
          />
        </Form.Item>

        <Form.Item name="stock" label="Quantidade Atual em Estoque" rules={[
          { required: true, message: 'Informe um estoque válido.' },
          ({ getFieldValue }: { getFieldValue: (name: string) => unknown }) => {
            const value = getFieldValue('stock');
            if (value === undefined || value === null || value === '' || Number.isNaN(value)) return Promise.resolve();
            const err = validarValorNaoNegativo(value, 'estoque atual');
            return err ? Promise.reject(new Error(err)) : Promise.resolve();
          }
        ] as any}>
          <BrazilianInputNumber min={0} step={0.001} style={{ width: '100%' }} inputMode="decimal" placeholder="Ex: 5" />
        </Form.Item>

        <Form.Item name="minStock" label="Estoque Mínimo para Alerta" rules={[
          { required: true, message: 'Informe um estoque mínimo válido.' },
          ({ getFieldValue }: { getFieldValue: (name: string) => unknown }) => {
            const value = getFieldValue('minStock');
            if (value === undefined || value === null || value === '' || Number.isNaN(value)) return Promise.resolve();
            const err = validarValorNaoNegativo(value, 'estoque mínimo');
            return err ? Promise.reject(new Error(err)) : Promise.resolve();
          }
        ] as any}>
          <BrazilianInputNumber min={0} step={0.001} style={{ width: '100%' }} inputMode="decimal" placeholder="Ex: 1" />
        </Form.Item>

        <Form.Item name="price" label="Preço Pago Total (R$)" rules={[
          { required: true, message: 'Informe um preço maior que zero.' },
          ({ getFieldValue }: { getFieldValue: (name: string) => unknown }) => {
            const value = getFieldValue('price');
            if (value === undefined || value === null || value === '' || Number.isNaN(value)) return Promise.resolve();
            const err = validarValorPositivo(value, 'preço');
            return err ? Promise.reject(new Error(err)) : Promise.resolve();
          }
        ] as any}>
          <BrazilianInputNumber min={0.01} step={0.01} precision={2} prefix="R$" style={{ width: '100%' }} inputMode="decimal" placeholder="0,00" />
        </Form.Item>

        <div>
          <Space direction="vertical" size={8} style={{ width: '100%' }}>
            <Typography.Text strong>Conversões Culinárias</Typography.Text>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Informe o peso/volume de cada medida (ex: 1 ovo = 50g). Base:
            </Typography.Text>
            <Row gutter={[16, 16]}>
              <Col xs={24} sm={12}>
                <Form.Item name="conversionBaseUnit" label="Base" noStyle>
                  <Select options={[{ value: 'g', label: 'Gramas (g)' }, { value: 'ml', label: 'Mililitros (ml)' }]} placeholder="g" style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="conversionXicara" label="1 xícara equivale a" noStyle>
                  <BrazilianInputNumber min={0.001} step={0.001} inputMode="decimal" placeholder="Ex: 120" style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="conversionColherSopa" label="1 colher de sopa equivale a" noStyle>
                  <BrazilianInputNumber min={0.001} step={0.001} inputMode="decimal" placeholder="Ex: 15" style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="conversionColherCha" label="1 colher de chá equivale a" noStyle>
                  <BrazilianInputNumber min={0.001} step={0.001} inputMode="decimal" placeholder="Ex: 5" style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="conversionUn" label="1 unidade equivale a" noStyle>
                  <BrazilianInputNumber min={0.001} step={0.001} inputMode="decimal" placeholder="Ex: 50 (ovo)" style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
          </Space>
        </div>
      </FormLayout>

      {/* Modal para criar novo fornecedor */}
      <Modal
        open={showCreateSupplier}
        onOk={async () => {
          try {
            const values = await form.validateFields();
            const supplierName = values.newSupplierName?.trim();
            if (!supplierName) {
              message.warning('Informe o nome do fornecedor.');
              return;
            }
            // Check duplicate
            const duplicate = fornecedores.some(
              (f) => normalizarTextoBusca(f.name) === normalizarTextoBusca(supplierName)
            );
            if (duplicate) {
              message.warning('Já existe um fornecedor com este nome.');
              return;
            }
            setCreatingSupplier(true);
            try {
              const newId = await createFornecedor({ name: supplierName });
              form.setFieldsValue({ supplierId: newId });
              setShowCreateSupplier(false);
              form.setFieldValue('newSupplierName', '');
              message.success('Fornecedor cadastrado com sucesso!');
            } catch (e: any) {
              message.error(e?.message || 'Não foi possível cadastrar o fornecedor.');
            } finally {
              setCreatingSupplier(false);
            }
          } catch (err) {
            // Validation failed, errors will be shown by the form
          }
        }}
        onCancel={() => {
          setShowCreateSupplier(false);
          form.setFieldValue('newSupplierName', '');
        }}
        confirmLoading={creatingSupplier}
        title="Novo Fornecedor"
        width={400}
        destroyOnClose
      >
        <Form.Item name="newSupplierName" label="Nome do fornecedor" rules={[{ required: true, whitespace: true, message: 'Informe o nome do fornecedor.' }]}>
          <Input placeholder="Ex.: Cia Pack Distribuidora" maxLength={100} autoFocus />
        </Form.Item>
      </Modal>
    </ModalWrapper>
  );
}

function InsumoDetailsModal({
  insumo,
  onClose,
  onEdit,
}: {
  insumo: Insumo | null;
  onClose: () => void;
  onEdit: (item: Insumo) => void;
}) {
  const { token } = antdTheme.useToken();
  if (!insumo) return null;

  const stockStatus =
    insumo.stock === 0
      ? { status: 'error' as const, label: 'Esgotado' }
      : insumo.stock <= insumo.minStock
        ? { status: 'warning' as const, label: 'Baixo' }
        : { status: 'success' as const, label: 'OK' };

  const categoryColor =
    insumo.category === 'ingrediente' ? 'green' : insumo.category === 'embalagem' ? 'blue' : 'purple';
  const categoryLabel =
    insumo.category === 'ingrediente' ? 'Ingrediente' : insumo.category === 'embalagem' ? 'Embalagem' : 'Outro';
  const categoryIcon =
    insumo.category === 'ingrediente' ? (
      <ExperimentOutlined />
    ) : insumo.category === 'embalagem' ? (
      <ShoppingOutlined />
    ) : (
      <AppstoreOutlined />
    );

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  const formatDate = (date?: Date) => {
    if (!date) return '—';
    try {
      return new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(date);
    } catch {
      return '—';
    }
  };

  const conversions: string[] = [];
  const base = insumo.conversionBaseUnit || 'g';
  if (insumo.conversionXicara) conversions.push(`1 xícara = ${insumo.conversionXicara} ${base}`);
  if (insumo.conversionColherSopa) conversions.push(`1 colher (sopa) = ${insumo.conversionColherSopa} ${base}`);
  if (insumo.conversionColherCha) conversions.push(`1 colher (chá) = ${insumo.conversionColherCha} ${base}`);
  if (insumo.conversionUn) conversions.push(`1 un = ${insumo.conversionUn} ${base}`);

  const infoItems: Array<{ label: string; value: ReactNode }> = [
    { label: 'Qtd. embalagem', value: `${insumo.packageQty} ${insumo.unit}` },
    { label: 'Preço fornecedor', value: formatCurrency(insumo.price) },
    { label: 'Estoque mínimo', value: `${insumo.minStock} ${insumo.unit}` },
    { label: 'Valor em estoque', value: formatCurrency(insumo.stock * insumo.unitCost) },
    { label: 'Marca', value: insumo.brand || '—' },
    { label: 'Equivalente na receita', value: insumo.equivalentName || '—' },
    { label: 'Unidade de compra', value: insumo.unit },
    { label: 'Preço por unidade', value: `${formatCurrency(insumo.unitCost)} / ${insumo.unit}` },
  ];

  return (
    <Modal
      open={!!insumo}
      onCancel={onClose}
      centered
      width={620}
      title="Detalhes do Insumo"
      rootClassName="insumo-details-modal"
      destroyOnHidden
      footer={[
        <Button key="edit" icon={<EditOutlined />} onClick={() => onEdit(insumo)}>
          Editar
        </Button>,
        <Button key="close" type="primary" onClick={onClose}>
          Fechar
        </Button>,
      ]}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Cabeçalho do insumo */}
        <div>
          <Tag
            color={categoryColor}
            bordered={false}
            icon={categoryIcon}
            style={{ borderRadius: 999, padding: '2px 10px', fontSize: 11, fontWeight: 600, marginBottom: 6 }}
          >
            {categoryLabel}
          </Tag>
          <Title level={4} style={{ margin: 0, lineHeight: 1.3 }}>
            {insumo.name}
          </Title>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              marginTop: 4,
              color: token.colorTextSecondary,
              fontSize: 13,
            }}
          >
            <TruckOutlined style={{ color: token.colorPrimary }} />
            {insumo.supplier || 'Fornecedor não informado'}
          </div>
        </div>

        {/* Custo unitário + estoque */}
        <div className="insumo-detail-highlights" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div
            style={{
              borderRadius: 10,
              padding: '10px 14px',
              background: `linear-gradient(135deg, ${token.colorPrimaryBg}, ${token.colorBgContainer})`,
              border: `1px solid ${token.colorPrimaryBorder}`,
            }}
          >
            <Text type="secondary" style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.4px', fontWeight: 600, display: 'block' }}>
              Custo Unitário
            </Text>
            <div style={{ fontFamily: 'Fraunces, serif', fontSize: 24, fontWeight: 700, color: token.colorPrimary, lineHeight: 1.2 }}>
              {formatCurrency(insumo.unitCost)}
            </div>
            <Text type="secondary" style={{ fontSize: 11 }}>por {insumo.unit}</Text>
          </div>
          <div
            style={{
              borderRadius: 10,
              padding: '10px 14px',
              background: token.colorFillAlter,
              border: `1px solid ${token.colorBorderSecondary}`,
            }}
          >
            <Text type="secondary" style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.4px', fontWeight: 600, display: 'block' }}>
              Em Estoque
            </Text>
            <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.3 }}>
              {insumo.stock}
              <span style={{ fontSize: 13, fontWeight: 500, color: token.colorTextSecondary, marginLeft: 4 }}>{insumo.unit}</span>
            </div>
            <StatusTag status={stockStatus.status} size="small">{stockStatus.label}</StatusTag>
          </div>
        </div>

        {/* Informações detalhadas */}
        <div
          className="insumo-detail-info"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '12px 20px',
            padding: '14px 16px',
            borderRadius: 10,
            border: `1px solid ${token.colorBorderSecondary}`,
          }}
        >
          {infoItems.map((item) => (
            <div key={item.label} style={{ minWidth: 0 }}>
              <Text type="secondary" style={{ fontSize: 11, display: 'block', lineHeight: 1.4 }}>{item.label}</Text>
              <Text strong style={{ fontSize: 13 }}>{item.value}</Text>
            </div>
          ))}
        </div>

        {conversions.length > 0 && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 10,
              background: token.colorFillAlter,
              border: `1px solid ${token.colorBorderSecondary}`,
            }}
          >
            <Text type="secondary" style={{ fontSize: 11, display: 'block', marginBottom: 2 }}>Conversões culinárias</Text>
            <Text style={{ fontSize: 13 }}>{conversions.join(' · ')}</Text>
          </div>
        )}

        {/* Rodapé com auditoria */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 20px', color: token.colorTextTertiary, fontSize: 12 }}>
          <span>
            <UserOutlined style={{ marginRight: 6 }} />
            Cadastrado por <strong style={{ color: token.colorTextSecondary }}>{insumo.createdByName || 'usuário não informado'}</strong>
            {insumo.createdAt ? ` em ${formatDate(insumo.createdAt)}` : ''}
          </span>
          {insumo.updatedAt && (
            <span>Última atualização: {formatDate(insumo.updatedAt)}</span>
          )}
        </div>
      </div>
    </Modal>
  );
}

export default function InsumosList() {
  const { token } = antdTheme.useToken();
  const {
    insumos,
    loading,
    error,
    create,
    update,
    remove,
    toggleForm,
    formVisible,
    refresh,
  } = useInsumos();
  const { fornecedores, createFornecedor } = useFornecedores();
  const { xs, sm } = useResponsive();
  const isCompactList = xs || sm;

  const [filterGroup, setFilterGroup] = useState<'todos' | 'ingrediente' | 'embalagem' | 'outro'>('todos');
  const [searchText, setSearchText] = useState('');
  const [editingInsumo, setEditingInsumo] = useState<Insumo | null>(null);
  const [viewingInsumo, setViewingInsumo] = useState<Insumo | null>(null);
  const [viewMode, setViewMode] = useState<'card' | 'table'>('card');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: 'asc' | 'desc' }>({ key: 'name', direction: 'asc' });
  const CARD_PAGE_SIZE = 24;
  const [visibleCount, setVisibleCount] = useState(CARD_PAGE_SIZE);
  const LIST_PAGE_SIZE = 20;
  const [listPage, setListPage] = useState(1);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // KPIs
  const totalInsumos = insumos.length;
  const avgUnitCost = totalInsumos > 0
    ? insumos.reduce((sum, i) => sum + (i.unitCost || 0), 0) / totalInsumos
    : 0;
  const lowStockCount = insumos.filter(i => i.stock <= i.minStock && i.stock > 0).length;
  const outOfStockCount = insumos.filter(i => i.stock === 0).length;
  const totalInvested = insumos.reduce((s, i) => s + (i.stock * i.unitCost), 0);

  // Filtros
  const filteredInsumos = insumos
    .filter(i => filterGroup === 'todos' || i.category === filterGroup)
    .filter(i => !searchText || correspondeBusca(searchText, [i.name, i.brand, i.supplier, i.equivalentName]));

  // Ordenação
  const sortedInsumos = [...filteredInsumos].sort((a, b) => {
    const aVal = a[sortConfig.key];
    const bVal = b[sortConfig.key];
    if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
    if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
    return 0;
  });

  const handleSort = (key: SortKey) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  // Resetar paginação ao mudar filtros/ordenação
  useEffect(() => {
    setVisibleCount(CARD_PAGE_SIZE);
    setListPage(1);
  }, [filterGroup, searchText, sortConfig, viewMode]);

  const visibleInsumos = sortedInsumos.slice(0, visibleCount);
  const remainingInsumos = sortedInsumos.length - visibleInsumos.length;
  const listTotalPages = Math.max(1, Math.ceil(sortedInsumos.length / LIST_PAGE_SIZE));
  const safeListPage = Math.min(listPage, listTotalPages);
  const pagedListInsumos = sortedInsumos.slice(
    (safeListPage - 1) * LIST_PAGE_SIZE,
    safeListPage * LIST_PAGE_SIZE,
  );

  // Filtros rápidos
  const groupOptions = [
    { value: 'todos', label: 'Todos', count: insumos.length },
    { value: 'ingrediente', label: 'Ingredientes', count: insumos.filter(i => i.category === 'ingrediente').length },
    { value: 'embalagem', label: 'Embalagens', count: insumos.filter(i => i.category === 'embalagem').length },
    { value: 'outro', label: 'Outros', count: insumos.filter(i => i.category === 'outro').length },
  ];

  const handleEdit = (record: Insumo) => setEditingInsumo(record);
  const handleDelete = async (record: Insumo, skipConfirm = false) => {
    if (!skipConfirm) {
      const confirmed = window.confirm(`Excluir "${record.name}"?`);
      if (!confirmed) return;
    }
    try {
      await remove(record.id);
      message.success('Insumo excluído.');
    } catch (e: any) {
      message.error(e?.message || 'Não foi possível excluir o insumo.');
    }
  };
  const handleView = (record: Insumo) => setViewingInsumo(record);

  const getCategoryColor = (cat: string) => {
    switch (cat) {
      case 'ingrediente': return 'green';
      case 'embalagem': return 'blue';
      case 'outro': return 'purple';
      default: return 'default';
    }
  };

  const getCategoryLabel = (cat: string) => {
    switch (cat) {
      case 'ingrediente': return 'Ingrediente';
      case 'embalagem': return 'Embalagem';
      case 'outro': return 'Outro';
      default: return cat;
    }
  };

  const getStockStatus = (item: Insumo) => {
    if (item.stock === 0) return { status: 'error' as const, label: 'Esgotado' };
    if (item.stock <= item.minStock) return { status: 'warning' as const, label: 'Baixo' };
    return { status: 'success' as const, label: 'OK' };
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  };

  // Colunas para modo tabela
  const tableColumns = [
    {
      title: 'Nome',
      dataIndex: 'name',
      key: 'name',
      width: 200,
      ellipsis: true,
      render: (value: string, record: Insumo) => (
        <div>
          <div style={{ fontWeight: 500 }}>{value}</div>
          {record.brand && <div style={{ fontSize: 11, color: 'var(--ant-text-tertiary)' }}>{record.brand}</div>}
        </div>
      ),
    },
    {
      title: 'Grupo',
      dataIndex: 'category',
      key: 'category',
      width: 110,
      align: 'center' as const,
      sorter: true,
      render: (value: string) => (
        <Tag color={{
          ingrediente: 'green',
          embalagem: 'blue',
          outro: 'purple',
        }[value] || 'default'}>
          {getCategoryLabel(value)}
        </Tag>
      ),
    },
    {
      title: 'Fornecedor',
      dataIndex: 'supplier',
      key: 'supplier',
      width: 150,
      ellipsis: true,
    },
    {
      title: 'Unid.',
      dataIndex: 'unit',
      key: 'unit',
      width: 70,
      align: 'center' as const,
    },
    {
      title: 'Estoque',
      dataIndex: 'stock',
      key: 'stock',
      width: 110,
      align: 'right' as const,
      sorter: true,
      render: (value: number, record: Insumo) => {
        const status = getStockStatus(record);
        return (
          <Space direction="vertical" size={0} style={{ textAlign: 'right' }}>
            <strong>{value} {record.unit}</strong>
            <StatusTag status={status.status} size="small">{status.label}</StatusTag>
          </Space>
        );
      },
    },
    {
      title: 'Custo Unit.',
      dataIndex: 'unitCost',
      key: 'unitCost',
      width: 120,
      align: 'right' as const,
      sorter: true,
      render: (value: number) => formatCurrency(value),
    },
    {
      title: 'Preço Embalagem',
      dataIndex: 'price',
      key: 'price',
      width: 130,
      align: 'right' as const,
      sorter: true,
      render: (value: number) => formatCurrency(value),
    },
  ];

  // Ícone do balão de categoria
  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'ingrediente': return <ExperimentOutlined />;
      case 'embalagem': return <ShoppingOutlined />;
      default: return <AppstoreOutlined />;
    }
  };

  const formatDate = (date?: Date) => {
    if (!date) return null;
    try {
      return new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(date);
    } catch {
      return null;
    }
  };

  // Card visual para modo card
  const renderCard = (item: Insumo) => {
    const stockStatus = getStockStatus(item);
    const categoryColor = getCategoryColor(item.category);
    const categoryLabel = getCategoryLabel(item.category);
    const isExpanded = expandedIds.has(item.id);
    const createdDate = formatDate(item.createdAt);
    const updatedDate = formatDate(item.updatedAt);

    const conversions: string[] = [];
    if (item.conversionBaseUnit || item.conversionXicara || item.conversionColherSopa || item.conversionColherCha || item.conversionUn) {
      const base = item.conversionBaseUnit || 'g';
      if (item.conversionXicara) conversions.push(`1 xícara = ${item.conversionXicara} ${base}`);
      if (item.conversionColherSopa) conversions.push(`1 colher (sopa) = ${item.conversionColherSopa} ${base}`);
      if (item.conversionColherCha) conversions.push(`1 colher (chá) = ${item.conversionColherCha} ${base}`);
      if (item.conversionUn) conversions.push(`1 un = ${item.conversionUn} ${base}`);
    }

    return (
      <Card
        hoverable
        className="insumo-card"
        style={{
          height: '100%',
          borderRadius: 16,
          border: `1px solid ${isExpanded ? token.colorPrimaryBorder : token.colorBorderSecondary}`,
          boxShadow: isExpanded ? token.boxShadowSecondary : token.boxShadowTertiary,
          transition: 'box-shadow 0.2s, border-color 0.2s, transform 0.2s',
          overflow: 'hidden',
        }}
        styles={{
          body: {
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
          },
        }}
      >
        {/* Topo: balão de categoria + ações */}
        <div
          className="insumo-card-top"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 6,
            marginBottom: 6,
          }}
        >
          <Tag
            color={categoryColor}
            bordered={false}
            icon={getCategoryIcon(item.category)}
            style={{
              borderRadius: 999,
              padding: '2px 10px',
              fontSize: 11,
              fontWeight: 600,
              marginBottom: 0,
              marginInlineEnd: 0,
              lineHeight: 1.6,
            }}
          >
            {categoryLabel}
          </Tag>

          <Space size={0} className="insumo-card-actions" style={{ marginLeft: 'auto' }}>
            <Tooltip title={isExpanded ? 'Minimizar detalhes' : 'Maximizar detalhes'}>
              <Button
                type="text"
                size="small"
                aria-label={isExpanded ? 'Minimizar detalhes' : 'Maximizar detalhes'}
                icon={isExpanded ? <CompressOutlined /> : <ExpandAltOutlined />}
                onClick={() => toggleExpanded(item.id)}
              />
            </Tooltip>
            <Tooltip title="Editar">
              <Button
                type="text"
                size="small"
                aria-label="Editar"
                icon={<EditOutlined />}
                onClick={() => handleEdit(item)}
              />
            </Tooltip>
            <Popconfirm title="Excluir este insumo?" onConfirm={() => handleDelete(item, true)} okText="Sim" cancelText="Não">
              <Tooltip title="Excluir">
                <Button type="text" danger size="small" aria-label="Excluir" icon={<DeleteOutlined />} />
              </Tooltip>
            </Popconfirm>
          </Space>
        </div>

        <Title
          level={5}
          title={item.name}
          style={{
            margin: 0,
            fontSize: 16,
            lineHeight: 1.3,
            fontWeight: 700,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            overflowWrap: 'break-word',
          }}
        >
          {item.name}
        </Title>

        {/* Fornecedor com ícone */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            marginTop: 4,
            color: token.colorTextSecondary,
            fontSize: 12,
            minWidth: 0,
          }}
        >
          <TruckOutlined style={{ color: token.colorPrimary, flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {item.supplier || 'Fornecedor não informado'}
          </span>
        </div>

        {/* Sub-card: custo unitário em destaque + estoque */}
        <div
          style={{
            marginTop: 14,
            borderRadius: 12,
            border: `1px solid ${token.colorBorderSecondary}`,
            background: token.colorFillAlter,
            padding: 10,
          }}
        >
          <div className="insumo-card-metrics" style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 8 }}>
            {/* Card chamativo do custo unitário */}
            <div
              style={{
                borderRadius: 10,
                padding: '10px 12px',
                background: `linear-gradient(135deg, ${token.colorPrimaryBg}, ${token.colorBgContainer})`,
                border: `1px solid ${token.colorPrimaryBorder}`,
                minWidth: 0,
              }}
            >
              <Text
                type="secondary"
                style={{
                  fontSize: 10,
                  textTransform: 'uppercase',
                  letterSpacing: '0.4px',
                  fontWeight: 600,
                  display: 'block',
                }}
              >
                Custo Unitário
              </Text>
              <div
                className="insumo-card-cost-value"
                style={{
                  fontFamily: 'Fraunces, serif',
                  fontSize: 22,
                  fontWeight: 700,
                  color: token.colorPrimary,
                  lineHeight: 1.15,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={formatCurrency(item.unitCost)}
              >
                {formatCurrency(item.unitCost)}
              </div>
              <Text type="secondary" style={{ fontSize: 10 }}>
                por {item.unit}
              </Text>
            </div>

            {/* Quantidade em estoque */}
            <div
              style={{
                borderRadius: 10,
                padding: '10px 12px',
                background: token.colorBgContainer,
                border: `1px solid ${token.colorBorderSecondary}`,
                minWidth: 0,
              }}
            >
              <Text
                type="secondary"
                style={{
                  fontSize: 10,
                  textTransform: 'uppercase',
                  letterSpacing: '0.4px',
                  fontWeight: 600,
                  display: 'block',
                }}
              >
                Em Estoque
              </Text>
              <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.25, whiteSpace: 'nowrap' }}>
                {item.stock}
                <span style={{ fontSize: 12, fontWeight: 500, color: token.colorTextSecondary, marginLeft: 4 }}>
                  {item.unit}
                </span>
              </div>
              <StatusTag status={stockStatus.status} size="small">{stockStatus.label}</StatusTag>
            </div>
          </div>

          {/* Informações abaixo do custo */}
          <div
            className="insumo-card-info"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: 8,
              marginTop: 10,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <Text type="secondary" style={{ fontSize: 10, display: 'block', lineHeight: 1.3 }}>
                Qtd. embalagem
              </Text>
              <Text strong style={{ fontSize: 12, display: 'block', whiteSpace: 'nowrap' }}>
                {item.packageQty} {item.unit}
              </Text>
            </div>
            <div style={{ minWidth: 0 }}>
              <Text type="secondary" style={{ fontSize: 10, display: 'block', lineHeight: 1.3 }}>
                Preço fornecedor
              </Text>
              <Text strong style={{ fontSize: 12, display: 'block', whiteSpace: 'nowrap' }}>
                {formatCurrency(item.price)}
              </Text>
            </div>
            <div style={{ minWidth: 0 }}>
              <Text type="secondary" style={{ fontSize: 10, display: 'block', lineHeight: 1.3 }}>
                Estoque mínimo
              </Text>
              <Text strong style={{ fontSize: 12, display: 'block', whiteSpace: 'nowrap' }}>
                {item.minStock} {item.unit}
              </Text>
            </div>
          </div>
        </div>

        {/* Detalhes maximizados */}
        {isExpanded && (
          <div
            className="insumo-card-details"
            style={{
              marginTop: 12,
              paddingTop: 12,
              borderTop: `1px dashed ${token.colorBorderSecondary}`,
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '8px 12px',
            }}
          >
            <div style={{ minWidth: 0 }}>
              <Text type="secondary" style={{ fontSize: 10, display: 'block' }}>Marca</Text>
              <Text style={{ fontSize: 12 }}>{item.brand || '—'}</Text>
            </div>
            <div style={{ minWidth: 0 }}>
              <Text type="secondary" style={{ fontSize: 10, display: 'block' }}>Equivalente na receita</Text>
              <Text style={{ fontSize: 12 }}>{item.equivalentName || '—'}</Text>
            </div>
            <div style={{ minWidth: 0 }}>
              <Text type="secondary" style={{ fontSize: 10, display: 'block' }}>Unidade de compra</Text>
              <Text style={{ fontSize: 12 }}>{item.unit}</Text>
            </div>
            <div style={{ minWidth: 0 }}>
              <Text type="secondary" style={{ fontSize: 10, display: 'block' }}>Preço por unidade</Text>
              <Text style={{ fontSize: 12 }}>
                {formatCurrency(item.unitCost)} / {item.unit}
              </Text>
            </div>
            {conversions.length > 0 && (
              <div style={{ gridColumn: '1 / -1' }}>
                <Text type="secondary" style={{ fontSize: 10, display: 'block' }}>Conversões culinárias</Text>
                <Text style={{ fontSize: 12 }}>{conversions.join(' · ')}</Text>
              </div>
            )}
            {updatedDate && (
              <div style={{ gridColumn: '1 / -1' }}>
                <Text type="secondary" style={{ fontSize: 10, display: 'block' }}>Última atualização</Text>
                <Text style={{ fontSize: 12 }}>{updatedDate}</Text>
              </div>
            )}
          </div>
        )}

        {/* Rodapé: quem cadastrou e quando */}
        <div
          style={{
            marginTop: 'auto',
            paddingTop: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            color: token.colorTextTertiary,
            fontSize: 11,
            lineHeight: 1.4,
          }}
        >
          <UserOutlined style={{ flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            Cadastrado por{' '}
            <strong style={{ color: token.colorTextSecondary }}>
              {item.createdByName || 'usuário não informado'}
            </strong>
            {createdDate ? ` em ${createdDate}` : ''}
          </span>
        </div>
      </Card>
    );
  };

  // Item compacto para a visualização em lista no mobile
  const renderListItem = (item: Insumo) => {
    const stockStatus = getStockStatus(item);
    const categoryColor = getCategoryColor(item.category);
    const categoryLabel = getCategoryLabel(item.category);

    return (
      <div key={item.id} className="insumo-list-row">
        <div className="insumo-list-head">
          <div className="insumo-list-tags">
            <Tag
              color={categoryColor}
              bordered={false}
              icon={getCategoryIcon(item.category)}
              style={{
                borderRadius: 999,
                padding: '1px 9px',
                fontSize: 11,
                fontWeight: 600,
                marginInlineEnd: 0,
                lineHeight: 1.6,
              }}
            >
              {categoryLabel}
            </Tag>
            <StatusTag status={stockStatus.status} size="small">{stockStatus.label}</StatusTag>
          </div>

          <div className="insumo-list-actions">
            <Tooltip title="Visualizar">
              <Button
                type="text"
                aria-label={`Visualizar ${item.name}`}
                icon={<EyeOutlined />}
                onClick={() => handleView(item)}
              />
            </Tooltip>
            <Tooltip title="Editar">
              <Button
                type="text"
                aria-label={`Editar ${item.name}`}
                icon={<EditOutlined />}
                onClick={() => handleEdit(item)}
              />
            </Tooltip>
            <Popconfirm title="Excluir este insumo?" onConfirm={() => handleDelete(item, true)} okText="Sim" cancelText="Não">
              <Tooltip title="Excluir">
                <Button
                  type="text"
                  danger
                  aria-label={`Excluir ${item.name}`}
                  icon={<DeleteOutlined />}
                />
              </Tooltip>
            </Popconfirm>
          </div>
        </div>

        <div className="insumo-list-name">{item.name}</div>

        <div className="insumo-list-supplier">
          <TruckOutlined style={{ color: token.colorPrimary, flexShrink: 0 }} />
          <span>{item.supplier || 'Fornecedor não informado'}</span>
        </div>

        <div className="insumo-list-metrics">
          <div>
            <Text type="secondary" className="insumo-list-metric-label">Estoque</Text>
            <Text strong>{item.stock} {item.unit}</Text>
          </div>
          <div>
            <Text type="secondary" className="insumo-list-metric-label">Custo unitário</Text>
            <Text strong style={{ color: token.colorPrimary }}>
              {formatCurrency(item.unitCost)} / {item.unit}
            </Text>
          </div>
          <div>
            <Text type="secondary" className="insumo-list-metric-label">Embalagem</Text>
            <Text strong>{item.packageQty} {item.unit} · {formatCurrency(item.price)}</Text>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      <PageHeader
        title="Estoque & Insumos"
        subtitle="Gerencie matérias-primas, embalagens e insumos da padaria"
        action={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => toggleForm(true)} size="large">
            Novo Insumo
          </Button>
        }
        filters={
          <div className="insumos-toolbar">
            <Select
              className="insumos-filter-select"
              value={filterGroup}
              onChange={setFilterGroup}
              style={{ width: 160 }}
              options={groupOptions.map(g => ({ value: g.value, label: `${g.label} (${g.count})` }))}
              showSearch
              placeholder="Filtrar grupo"
            />
            <Input.Search
              className="insumos-search"
              placeholder="Buscar insumo ou fornecedor..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onSearch={(v) => setSearchText(v)}
              style={{ width: 280 }}
              enterButton
            />
            <div className="insumos-toolbar-actions">
              <Tooltip title={viewMode === 'card' ? 'Visualizar como tabela' : 'Visualizar como cards'}>
                <Button
                  type="text"
                  aria-label={viewMode === 'card' ? 'Visualizar como tabela' : 'Visualizar como cards'}
                  icon={viewMode === 'card' ? <TableOutlined /> : <BarsOutlined />}
                  onClick={() => setViewMode(viewMode === 'card' ? 'table' : 'card')}
                />
              </Tooltip>
              <Dropdown
                menu={{
                  items: [
                    { label: 'Nome A-Z', key: 'name_asc', onClick: () => setSortConfig({ key: 'name', direction: 'asc' }) },
                    { label: 'Nome Z-A', key: 'name_desc', onClick: () => setSortConfig({ key: 'name', direction: 'desc' }) },
                    { label: 'Custo menor', key: 'unitCost_asc', onClick: () => setSortConfig({ key: 'unitCost', direction: 'asc' }) },
                    { label: 'Custo maior', key: 'unitCost_desc', onClick: () => setSortConfig({ key: 'unitCost', direction: 'desc' }) },
                    { label: 'Estoque menor', key: 'stock_asc', onClick: () => setSortConfig({ key: 'stock', direction: 'asc' }) },
                    { label: 'Estoque maior', key: 'stock_desc', onClick: () => setSortConfig({ key: 'stock', direction: 'desc' }) },
                  ],
                }}
                trigger={['click']}
                placement="bottomRight"
              >
                <Tooltip title="Ordenar">
                  <Button type="text" aria-label="Ordenar" icon={<SwapOutlined />} />
                </Tooltip>
              </Dropdown>
              <Tooltip title="Atualizar">
                <Button type="text" aria-label="Atualizar" icon={<SyncOutlined />} onClick={refresh} loading={loading} />
              </Tooltip>
            </div>
          </div>
        }
      />

      {/* KPIs */}
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={12} lg={6}>
          <KPICard label="Insumos Cadastrados" value={totalInsumos} subLabel="matérias-primas e embalagens" />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <KPICard label="Custo Médio Unitário" value={new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(avgUnitCost)} subLabel="base ponderada" />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <KPICard
            label="Em Alerta"
            value={lowStockCount + outOfStockCount}
            subLabel={
              lowStockCount + outOfStockCount > 0
                ? [lowStockCount > 0 ? `${lowStockCount} baixo` : '', outOfStockCount > 0 ? `${outOfStockCount} esgotado` : '']
                    .filter(Boolean)
                    .join(', ')
                : 'todos ok'
            }
            status={lowStockCount + outOfStockCount > 0 ? 'warning' : 'success'}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <KPICard label="Total Investido" value={new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalInvested)} subLabel="valor em estoque" />
        </Col>
      </Row>

      {/* Erro de conexão / permissão */}
      {error && (
        <Alert
          message="Erro ao carregar insumos do Firestore"
          description={error}
          type="error"
          showIcon
          action={
            <Button size="small" onClick={refresh} loading={loading}>
              Tentar novamente
            </Button>
          }
          style={{ marginBottom: 16 }}
        />
      )}

      {/* Alertas de estoque */}
      {(lowStockCount > 0 || outOfStockCount > 0) && (
        <Alert
          message={`${outOfStockCount} item(ns) esgotado(s) e ${lowStockCount} com estoque baixo`}
          type="warning"
          showIcon
          closable
          style={{ marginBottom: 16 }}
        />
      )}

      {/* Lista */}
      {viewMode === 'table' ? (
        <Card className="table-card" variant="borderless" style={{ boxShadow: 'var(--ant-shadow-card)', borderRadius: 10, border: '1px solid var(--ant-border)' }}>
          {sortedInsumos.length === 0 && !loading ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={searchText || filterGroup !== 'todos' ? 'Nenhum insumo encontrado com esses filtros' : 'Nenhum insumo cadastrado'}
              imageStyle={{ height: 120 }}
            >
              <Button type="primary" icon={<PlusOutlined />} onClick={() => toggleForm(true)}>
                {searchText || filterGroup !== 'todos' ? 'Limpar filtros' : 'Cadastrar Primeiro Insumo'}
              </Button>
            </Empty>
          ) : isCompactList ? (
            <div className="insumos-mobile-list">
              {loading && sortedInsumos.length === 0 ? (
                <div style={{ padding: 16 }}>
                  <Skeleton active paragraph={{ rows: 6 }} />
                </div>
              ) : (
                <>
                  {pagedListInsumos.map(renderListItem)}
                  <div className="insumos-mobile-pagination">
                    <Pagination
                      simple
                      current={safeListPage}
                      pageSize={LIST_PAGE_SIZE}
                      total={sortedInsumos.length}
                      onChange={setListPage}
                    />
                  </div>
                </>
              )}
            </div>
          ) : (
            <DataTable
              data={sortedInsumos}
              columns={tableColumns}
              loading={loading}
              rowKey="id"
              onEdit={handleEdit}
              onDelete={handleDelete}
              onView={handleView}
              pagination={{ pageSize: 20, showSizeChanger: true, showTotal: (total) => `Total: ${total}` }}
              scroll={{ x: 1000 }}
            />
          )}
        </Card>
      ) : (
        <div>
          {sortedInsumos.length === 0 && !loading ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={searchText || filterGroup !== 'todos' ? 'Nenhum insumo encontrado com esses filtros' : 'Nenhum insumo cadastrado'}
              imageStyle={{ height: 120 }}
            >
              <Button type="primary" icon={<PlusOutlined />} onClick={() => toggleForm(true)}>
                {searchText || filterGroup !== 'todos' ? 'Limpar filtros' : 'Cadastrar Primeiro Insumo'}
              </Button>
            </Empty>
          ) : (
            <>
              <Row gutter={[16, 16]}>
                {visibleInsumos.map(item => (
                  <Col key={item.id} xs={24} sm={12} lg={8} xl={8} xxl={6}>
                    {renderCard(item)}
                  </Col>
                ))}
              </Row>
              {remainingInsumos > 0 && (
                <div className="load-more-wrap">
                  <Button
                    size="large"
                    onClick={() => setVisibleCount((c) => c + CARD_PAGE_SIZE)}
                  >
                    Mostrar mais ({remainingInsumos} restantes)
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Modal de detalhes (Visualizar na tabela) */}
      <InsumoDetailsModal
        insumo={
          viewingInsumo
            ? insumos.find((i) => i.id === viewingInsumo.id) || viewingInsumo
            : null
        }
        onClose={() => setViewingInsumo(null)}
        onEdit={(item) => {
          setViewingInsumo(null);
          handleEdit(item);
        }}
      />

      {/* Modal Form */}
      <InsumoFormModal
        open={!!editingInsumo || formVisible}
        onClose={() => { setEditingInsumo(null); toggleForm(false); }}
        initialData={editingInsumo}
        fornecedores={fornecedores}
        insumos={insumos}
        onSuccess={() => { setEditingInsumo(null); toggleForm(false); }}
        create={create}
        update={update}
        createFornecedor={createFornecedor}
        destroyOnHidden={false}
        forceRender={true}
      />
    </div>
  );
}