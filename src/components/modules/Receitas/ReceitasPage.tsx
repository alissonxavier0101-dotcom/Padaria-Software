import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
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
import {
  AppstoreOutlined,
  ClockCircleOutlined,
  CoffeeOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  FireOutlined,
  PlusOutlined,
  SearchOutlined,
  TagsOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import PageHeader from '../../common/PageHeader';
import ModalWrapper from '../../common/ModalWrapper';
import { useCategoriasReceita, useGruposReceita, useReceitas } from '../../../hooks/useModules';
import { useInsumos } from '../../../hooks/useInsumos';
import { firestoreModules, type ReceitaRecord } from '../../../services/firestoreModules';
import RecipeFormModal from './RecipeFormModal';
import GroupsModal from './GroupsModal';
import CategoriesModal from './CategoriesModal';
import {
  contarReceitasPorCategoria,
  obterNomeCategoria,
  prepararCategoriasReceita,
  resolverCategoriaReceita,
  type CategoriaReceita,
} from '../../../utils/categoriasReceita';
import { formatarMoeda } from '../../../utils/costCalculator';
import { formatQuantity, round2 } from '../../../utils/format';
import { correspondeBusca } from '../../../utils/search';

function margemPercentual(receita: ReceitaRecord): number {
  const preco = Number(receita.precoVendaPraticado || receita.precoVendaSugerido || 0);
  const custo = Number(receita.custoUnitario || 0);
  if (preco <= 0) return 0;
  return round2(((preco - custo) / preco) * 100);
}

export default function ReceitasPage() {
  const { data: receitas, loading, error, refresh } = useReceitas();
  const { insumos } = useInsumos();
  const { data: categoriasPersistidas } = useCategoriasReceita();
  const { data: gruposCatalogo } = useGruposReceita();

  const [search, setSearch] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState<string>('todos');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ReceitaRecord | null>(null);
  const [details, setDetails] = useState<ReceitaRecord | null>(null);
  const [groupsOpen, setGroupsOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const pageSize = 9;

  const persistedIds = useMemo(
    () => new Set(categoriasPersistidas.map((c) => c.id)),
    [categoriasPersistidas]
  );

  const categorias = useMemo<CategoriaReceita[]>(() => {
    const persistidas: CategoriaReceita[] = categoriasPersistidas.map((c) => ({
      id: c.id,
      nome: c.nome,
      padrao: c.padrao,
    }));
    return prepararCategoriasReceita(persistidas);
  }, [categoriasPersistidas]);

  const contagens = useMemo(
    () => contarReceitasPorCategoria(receitas, categorias),
    [receitas, categorias]
  );

  const filtered = useMemo(() => {
    return receitas.filter((receita) => {
      if (categoriaFiltro !== 'todos') {
        if (resolverCategoriaReceita(receita, categorias) !== categoriaFiltro) return false;
      }
      return correspondeBusca(search, [
        receita.nome,
        receita.categoria,
        obterNomeCategoria(categorias, receita.categoria),
        receita.descricao,
        ...receita.itens.map((i) => i.insumoNome),
      ]);
    });
  }, [receitas, search, categoriaFiltro, categorias]);

  useEffect(() => {
    setPage(1);
  }, [search, categoriaFiltro]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const paged = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page]
  );

  const metricas = useMemo(() => {
    let custoMedio = 0;
    let precoMedio = 0;
    let lucroMedio = 0;
    receitas.forEach((r) => {
      const preco = Number(r.precoVendaPraticado || r.precoVendaSugerido || 0);
      const custo = Number(r.custoUnitario || 0);
      custoMedio += custo;
      precoMedio += preco;
      lucroMedio += preco - custo; // signed profit per unit (consistent with cards)
    });
    const count = receitas.length || 1;
    return {
      custoMedio: custoMedio / count,
      precoMedio: precoMedio / count,
      lucroMedio: lucroMedio / count,
    };
  }, [receitas]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (receita: ReceitaRecord) => {
    setEditing(receita);
    setFormOpen(true);
  };

  const handleDelete = async (receita: ReceitaRecord) => {
    try {
      await firestoreModules.deleteReceita(receita.id);
      message.success(`Receita "${receita.nome}" excluída.`);
    } catch (e: any) {
      message.error(e?.message || 'Não foi possível excluir a receita.');
    }
  };

  const categoriasParaModal = useMemo<CategoriaReceita[]>(() => {
    const base = [...categorias];
    if (!base.some((c) => c.id === 'outros')) {
      base.push({ id: 'outros', nome: 'Outros', padrao: true });
    }
    return prepararCategoriasReceita(base);
  }, [categorias]);

  return (
    <div>
      <PageHeader
        title="Receitas & Lucro"
        subtitle="Crie receitas, calcule custos, simule preços e margens de lucro"
        action={
          <Space wrap>
            <Button size="large" icon={<TagsOutlined />} onClick={() => setCategoriesOpen(true)}>
              Categorias
            </Button>
            <Button size="large" icon={<AppstoreOutlined />} onClick={() => setGroupsOpen(true)}>
              Grupos
            </Button>
            <Button type="primary" size="large" icon={<PlusOutlined />} onClick={openCreate}>
              Nova Receita
            </Button>
          </Space>
        }
      />

      {error && (
        <Alert
          type="error"
          showIcon
          message="Erro ao carregar receitas"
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
        <Col xs={12} lg={6}>
          <Card size="small" className="kpi-card">
            <Statistic title="Receitas cadastradas" value={receitas.length} prefix={<CoffeeOutlined />} loading={loading} />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card size="small" className="kpi-card">
            <Statistic
              title="Custo médio / unidade"
              value={formatarMoeda(receitas.length ? metricas.custoMedio / receitas.length : 0)}
              loading={loading}
            />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card size="small" className="kpi-card">
            <Statistic
              title="Preço médio de venda"
              value={formatarMoeda(receitas.length ? metricas.precoMedio / receitas.length : 0)}
              loading={loading}
            />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card size="small" className="kpi-card">
            <Statistic
              title="Lucro médio / unidade"
              value={formatarMoeda(metricas.lucroMedio)}
              valueStyle={{ color: metricas.lucroMedio >= 0 ? '#389e0d' : '#cf1322' }}
              loading={loading}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        <Row gutter={[8, 8]} style={{ marginBottom: 12 }}>
          <Col xs={24} md={12}>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Buscar por nome, ingrediente ou descrição..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Col>
          <Col xs={24} md={12}>
            <Select
              style={{ width: '100%' }}
              value={categoriaFiltro}
              onChange={setCategoriaFiltro}
              options={[
                { value: 'todos', label: `Todas as categorias (${receitas.length})` },
                ...categorias.map((c) => ({
                  value: c.id,
                  label: `${c.nome} (${contagens[c.id] || 0})`,
                })),
              ]}
            />
          </Col>
        </Row>

        <Space wrap size={6} style={{ marginBottom: 16 }}>
          <Tag
            color={categoriaFiltro === 'todos' ? 'blue' : undefined}
            style={{ cursor: 'pointer', padding: '4px 10px', marginInlineEnd: 0 }}
            onClick={() => setCategoriaFiltro('todos')}
          >
            Todos ({receitas.length})
          </Tag>
          {categorias.map((c) => (
            <Tag
              key={c.id}
              color={categoriaFiltro === c.id ? 'blue' : undefined}
              style={{ cursor: 'pointer', padding: '4px 10px', marginInlineEnd: 0 }}
              onClick={() => setCategoriaFiltro(c.id)}
            >
              {c.nome} ({contagens[c.id] || 0})
            </Tag>
          ))}
        </Space>

        {loading ? (
          <Row gutter={[12, 12]}>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Col xs={24} sm={12} xl={8} key={i}>
                <Card size="small">
                  <Skeleton active paragraph={{ rows: 4 }} />
                </Card>
              </Col>
            ))}
          </Row>
        ) : filtered.length === 0 ? (
          <Empty
            description={
              receitas.length === 0
                ? 'Nenhuma receita cadastrada ainda'
                : 'Nenhuma receita encontrada com os filtros aplicados'
            }
          >
            {receitas.length === 0 && (
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                Criar primeira receita
              </Button>
            )}
          </Empty>
        ) : (
          <>
            <Row gutter={[12, 12]}>
              {paged.map((receita) => {
                const preco = Number(receita.precoVendaPraticado || receita.precoVendaSugerido || 0);
                const custo = Number(receita.custoUnitario || 0);
                const lucro = preco - custo;
                const margem = margemPercentual(receita);
                const categoriaNome = obterNomeCategoria(
                  categorias,
                  resolverCategoriaReceita(receita, categorias)
                );
                return (
                  <Col xs={24} sm={12} xl={8} key={receita.id}>
                    <Card
                      size="small"
                      title={
                        <Typography.Text strong ellipsis style={{ display: 'block', maxWidth: 190 }}>
                          {receita.nome}
                        </Typography.Text>
                      }
                      extra={
                        <Space size={4}>
                          <Button
                            type="text"
                            size="small"
                            icon={<EyeOutlined />}
                            aria-label={`Ver detalhes de ${receita.nome}`}
                            onClick={() => setDetails(receita)}
                          />
                          <Button
                            type="text"
                            size="small"
                            icon={<EditOutlined />}
                            aria-label={`Editar ${receita.nome}`}
                            onClick={() => openEdit(receita)}
                          />
                          <Popconfirm
                            title="Excluir receita?"
                            description={`"${receita.nome}" será removida permanentemente.`}
                            okText="Excluir"
                            cancelText="Cancelar"
                            okButtonProps={{ danger: true }}
                            onConfirm={() => handleDelete(receita)}
                          >
                            <Button
                              type="text"
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                              aria-label={`Excluir ${receita.nome}`}
                            />
                          </Popconfirm>
                        </Space>
                      }
                    >
                      <Space direction="vertical" size={8} style={{ width: '100%' }}>
                        <Space wrap size={4}>
                          <Tag color="blue" style={{ marginInlineEnd: 0 }}>
                            {categoriaNome}
                          </Tag>
                          <Tag icon={<TeamOutlined />} style={{ marginInlineEnd: 0 }}>
                            {formatQuantity(receita.rendimento)} {receita.rendimentoUnidade}
                          </Tag>
                          {receita.itens.length > 0 && (
                            <Tag color="default" style={{ marginInlineEnd: 0 }}>
                              {receita.itens.length} item(ns)
                            </Tag>
                          )}
                        </Space>

                        {receita.descricao && (
                          <Typography.Paragraph
                            type="secondary"
                            ellipsis={{ rows: 2 }}
                            style={{ marginBottom: 0, fontSize: 12 }}
                          >
                            {receita.descricao}
                          </Typography.Paragraph>
                        )}

                        <Row gutter={8}>
                          <Col span={8}>
                            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                              Custo / un.
                            </Typography.Text>
                            <div>
                              <Typography.Text strong>{formatarMoeda(custo)}</Typography.Text>
                            </div>
                          </Col>
                          <Col span={8}>
                            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                              Preço de venda
                            </Typography.Text>
                            <div>
                              <Typography.Text strong style={{ color: '#1677ff' }}>
                                {formatarMoeda(preco)}
                              </Typography.Text>
                            </div>
                          </Col>
                          <Col span={8}>
                            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                              Lucro / un.
                            </Typography.Text>
                            <div>
                              <Typography.Text strong style={{ color: lucro >= 0 ? '#389e0d' : '#cf1322' }}>
                                {formatarMoeda(lucro)}
                              </Typography.Text>
                            </div>
                          </Col>
                        </Row>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                          <Tag color={margem >= 50 ? 'success' : margem >= 25 ? 'gold' : 'error'} style={{ marginInlineEnd: 0 }}>
                            Margem {margem.toFixed(1)}%
                          </Tag>
                          {(receita.tempoPreparoMin || receita.tempoFornoMin) && (
                            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                              <ClockCircleOutlined />{' '}
                              {receita.tempoPreparoMin ? `${receita.tempoPreparoMin}min preparo` : ''}
                              {receita.tempoPreparoMin && receita.tempoFornoMin ? ' · ' : ''}
                              {receita.tempoFornoMin ? `${receita.tempoFornoMin}min forno` : ''}
                            </Typography.Text>
                          )}
                        </div>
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

      <RecipeFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        receita={editing}
        receitas={receitas}
        insumos={insumos}
        categorias={categoriasParaModal}
        gruposCatalogo={gruposCatalogo}
      />

      <GroupsModal
        open={groupsOpen}
        onClose={() => setGroupsOpen(false)}
        grupos={gruposCatalogo}
        insumos={insumos}
      />

      <CategoriesModal
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        categorias={categoriasParaModal}
        persistedIds={persistedIds}
        receitas={receitas}
      />

      <ModalWrapper
        open={Boolean(details)}
        onClose={() => setDetails(null)}
        title={details ? details.nome : 'Detalhes da receita'}
        width={760}
        footer={<Button onClick={() => setDetails(null)}>Fechar</Button>}
      >
        {details && (
          <Space direction="vertical" size={14} style={{ width: '100%' }}>
            <Space wrap size={6}>
              <Tag color="blue">
                {obterNomeCategoria(categorias, resolverCategoriaReceita(details, categorias))}
              </Tag>
              <Tag icon={<TeamOutlined />}>
                Rende {formatQuantity(details.rendimento)} {details.rendimentoUnidade}
              </Tag>
              {details.unidadesPerdidas > 0 && (
                <Tag color="warning">{formatQuantity(details.unidadesPerdidas)} perdida(s)</Tag>
              )}
              {details.unidadesVendaveis > 0 && (
                <Tag color="success">{formatQuantity(details.unidadesVendaveis)} vendável(is)</Tag>
              )}
            </Space>

            {details.descricao && (
              <Typography.Paragraph style={{ marginBottom: 0 }}>{details.descricao}</Typography.Paragraph>
            )}

            <Row gutter={[8, 8]}>
              <Col xs={12} sm={6}>
                <Statistic
                  title="Custo unitário"
                  value={formatarMoeda(Number(details.custoUnitario || 0))}
                  valueStyle={{ fontSize: 16 }}
                />
              </Col>
              <Col xs={12} sm={6}>
                <Statistic
                  title="Preço de venda"
                  value={formatarMoeda(Number(details.precoVendaPraticado || details.precoVendaSugerido || 0))}
                  valueStyle={{ fontSize: 16 }}
                />
              </Col>
              <Col xs={12} sm={6}>
                <Statistic
                  title="Lucro / unidade"
                  value={formatarMoeda(
                    Number(details.precoVendaPraticado || details.precoVendaSugerido || 0) -
                      Number(details.custoUnitario || 0)
                  )}
                  valueStyle={{
                    fontSize: 16,
                    color:
                      Number(details.precoVendaPraticado || details.precoVendaSugerido || 0) -
                        Number(details.custoUnitario || 0) >=
                      0
                        ? '#389e0d'
                        : '#cf1322',
                  }}
                />
              </Col>
              <Col xs={12} sm={6}>
                <Statistic
                  title="Margem"
                  value={margemPercentual(details)}
                  suffix="%"
                  valueStyle={{ fontSize: 16 }}
                />
              </Col>
            </Row>

            {(details.tempoPreparoMin || details.tempoFornoMin || details.temperaturaFornoC) && (
              <Space wrap size={12}>
                {details.tempoPreparoMin ? (
                  <Typography.Text type="secondary">
                    <ClockCircleOutlined /> Preparo: {details.tempoPreparoMin} min
                  </Typography.Text>
                ) : null}
                {details.tempoFornoMin ? (
                  <Typography.Text type="secondary">
                    <FireOutlined /> Forno: {details.tempoFornoMin} min
                  </Typography.Text>
                ) : null}
                {details.temperaturaFornoC ? (
                  <Typography.Text type="secondary">
                    Temperatura: {details.temperaturaFornoC}°C
                  </Typography.Text>
                ) : null}
              </Space>
            )}

            <Card size="small" title={`Ingredientes e embalagens (${details.itens.length})`}>
              {details.itens.length === 0 ? (
                <Typography.Text type="secondary">Nenhum item cadastrado.</Typography.Text>
              ) : (
                <Space direction="vertical" size={6} style={{ width: '100%' }}>
                  {details.itens.map((item, idx) => {
                    const grupo = details.gruposIngredientes.find((g) => g.id === item.grupoId);
                    return (
                      <div
                        key={`${item.insumoId || item.receitaId || item.insumoNome}-${idx}`}
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          gap: 6,
                          paddingBottom: 6,
                          borderBottom: '1px solid var(--ant-border)',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <Space wrap size={4}>
                            <Typography.Text>{item.insumoNome}</Typography.Text>
                            {item.categoria === 'embalagem' && <Tag color="gold">Embalagem</Tag>}
                            {item.sourceType === 'receita' && <Tag color="purple">Receita base</Tag>}
                            {grupo && <Tag color="geekblue">{grupo.nome}</Tag>}
                          </Space>
                          <div>
                            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                              {formatQuantity(item.quantidadeUsada)} {item.unidadeUsada}
                            </Typography.Text>
                          </div>
                        </div>
                        <Typography.Text strong>{formatarMoeda(Number(item.custoItem || 0))}</Typography.Text>
                      </div>
                    );
                  })}
                </Space>
              )}
            </Card>

            <Card size="small" title="Composição do custo">
              <Row gutter={[8, 8]}>
                <Col xs={12} sm={8}>
                  <Statistic title="Ingredientes" value={formatarMoeda(Number(details.custoIngredientes || 0))} valueStyle={{ fontSize: 14 }} />
                </Col>
                <Col xs={12} sm={8}>
                  <Statistic title="Embalagens" value={formatarMoeda(Number(details.custoEmbalagens || 0))} valueStyle={{ fontSize: 14 }} />
                </Col>
                <Col xs={12} sm={8}>
                  <Statistic title="Indiretos" value={formatarMoeda(Number(details.custoIndireto || 0))} valueStyle={{ fontSize: 14 }} />
                </Col>
                <Col xs={12} sm={8}>
                  <Statistic title="Energia" value={formatarMoeda(Number(details.custoEnergia || 0))} valueStyle={{ fontSize: 14 }} />
                </Col>
                <Col xs={12} sm={8}>
                  <Statistic title="Água" value={formatarMoeda(Number(details.custoAgua || 0))} valueStyle={{ fontSize: 14 }} />
                </Col>
                <Col xs={12} sm={8}>
                  <Statistic title="Mão de obra" value={formatarMoeda(Number(details.custoMaoDeObra || 0))} valueStyle={{ fontSize: 14 }} />
                </Col>
              </Row>
            </Card>

            {details.modoPreparo && (
              <Card size="small" title="Modo de preparo">
                <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                  {details.modoPreparo}
                </Typography.Paragraph>
              </Card>
            )}
          </Space>
        )}
      </ModalWrapper>
    </div>
  );
}
