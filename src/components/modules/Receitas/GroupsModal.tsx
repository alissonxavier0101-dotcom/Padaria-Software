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
  Space,
  Tag,
  Typography,
  message,
} from 'antd';
import { BrazilianInputNumber } from '../../common';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import ModalWrapper from '../../common/ModalWrapper';
import { firestoreModules, type GrupoReceitaRecord, type ReceitaItemRecord } from '../../../services/firestoreModules';
import type { InsumoRecord } from '../../../services/firebase';
import {
  criarItemReceitaDeInsumo,
  getUnitOptionsForInsumo,
  recalcularItem,
} from '../../../utils/adapters';
import { formatarMoeda } from '../../../utils/costCalculator';
import { formatQuantity } from '../../../utils/format';
import { paraNumeroBR } from '../../../utils/validation';

function GroupEditorModal({
  open,
  onClose,
  grupo,
  insumos,
}: {
  open: boolean;
  onClose: () => void;
  grupo: GrupoReceitaRecord | null;
  insumos: InsumoRecord[];
}) {
  const [form] = Form.useForm<{ nome: string; descricao?: string }>();
  const [itens, setItens] = useState<ReceitaItemRecord[]>([]);
  const [sourceId, setSourceId] = useState<string | undefined>(undefined);
  const [unidade, setUnidade] = useState<string | undefined>(undefined);
  const [quantidade, setQuantidade] = useState<number | null>(1);
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(grupo);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({
      nome: grupo?.nome || '',
      descricao: grupo?.descricao || '',
    });
    setItens(grupo ? grupo.itens.map((item) => ({ ...item })) : []);
    setSourceId(undefined);
    setUnidade(undefined);
    setQuantidade(1);
  }, [open, grupo, form]);

  const selectedInsumo = insumos.find((i) => i.id === sourceId);
  const unitOptions = useMemo(() => {
    if (!selectedInsumo) return [];
    return getUnitOptionsForInsumo(selectedInsumo).map((u) => ({ value: u, label: u }));
  }, [selectedInsumo]);

  const itensCalculados = useMemo(
    () => itens.map((item) => recalcularItem(item, insumos, [])),
    [itens, insumos]
  );

  const handleInsumoChange = (id: string) => {
    setSourceId(id);
    const insumo = insumos.find((i) => i.id === id);
    if (insumo) {
      const options = getUnitOptionsForInsumo(insumo);
      setUnidade(options[0]);
    } else {
      setUnidade(undefined);
    }
  };

  const handleAddItem = () => {
    if (!selectedInsumo) {
      message.warning('Selecione um insumo.');
      return;
    }
    const qtd = paraNumeroBR(quantidade);
    if (!Number.isFinite(qtd) || qtd <= 0) {
      message.warning('Informe uma quantidade maior que zero.');
      return;
    }
    const un = unidade || getUnitOptionsForInsumo(selectedInsumo)[0];
    if (!un) {
      message.warning('Selecione a unidade usada.');
      return;
    }
    if (itens.length >= 100) {
      message.warning('O grupo pode ter no máximo 100 itens.');
      return;
    }
    const item = criarItemReceitaDeInsumo(selectedInsumo, qtd, un);
    setItens((prev) => [...prev, item]);
    setQuantidade(1);
  };

  const handleSubmit = async () => {
    let values: { nome: string; descricao?: string };
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const nome = (values.nome || '').trim();
    const descricao = (values.descricao || '').trim();
    if (!nome || nome.length > 60) {
      form.setFields([{ name: 'nome', errors: ['O nome do grupo deve ter entre 1 e 60 caracteres.'] }]);
      message.error('Verifique o nome do grupo.');
      return;
    }
    if (descricao.length > 200) {
      form.setFields([{ name: 'descricao', errors: ['A descrição deve ter no máximo 200 caracteres.'] }]);
      return;
    }
    if (itensCalculados.length === 0) {
      message.warning('Adicione ao menos um material ao grupo antes de salvar.');
      return;
    }
    if (itensCalculados.length > 100) {
      message.warning('O grupo pode ter no máximo 100 itens.');
      return;
    }

    setSaving(true);
    try {
      const payload = { nome, descricao, itens: itensCalculados };
      if (isEdit && grupo) {
        await firestoreModules.updateGrupoReceita(grupo.id, payload);
        message.success('Grupo atualizado com sucesso.');
      } else {
        await firestoreModules.createGrupoReceita(payload);
        message.success('Grupo de ingredientes criado com sucesso.');
      }
      onClose();
    } catch (error: any) {
      message.error(error?.message || 'Não foi possível salvar o grupo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalWrapper
      open={open}
      onClose={onClose}
      onConfirm={handleSubmit}
      title={isEdit ? 'Editar Grupo de Ingredientes' : 'Novo Grupo de Ingredientes'}
      confirmText={isEdit ? 'Salvar alterações' : 'Criar grupo'}
      loading={saving}
      width={700}
      destroyOnHidden={false}
      forceRender
    >
      <Form form={form} layout="vertical" requiredMark="optional" autoComplete="off">
        <Form.Item
          name="nome"
          label="Nome do grupo"
          rules={[
            { required: true, whitespace: true, message: 'Informe o nome do grupo.' },
            { max: 60, message: 'O nome deve ter no máximo 60 caracteres.' },
          ]}
        >
          <Input placeholder="Ex.: Massa de pão francês, Cobertura de bolo..." maxLength={60} />
        </Form.Item>
        <Form.Item
          name="descricao"
          label="Descrição"
          rules={[{ max: 200, message: 'A descrição deve ter no máximo 200 caracteres.' }]}
        >
          <Input.TextArea rows={2} maxLength={200} showCount placeholder="Opcional" />
        </Form.Item>
      </Form>

      <Card size="small" title="Materiais do grupo" style={{ marginBottom: 12 }}>
        <Row gutter={[8, 8]} align="bottom">
          <Col xs={24} sm={10}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Insumo
            </Typography.Text>
            <Select
              showSearch
              style={{ width: '100%' }}
              placeholder="Selecione o insumo"
              value={sourceId}
              onChange={handleInsumoChange}
              optionFilterProp="label"
              options={insumos.map((i) => ({
                value: i.id,
                label: `${i.name} — ${formatarMoeda(i.unitCost, i.unitCost < 1 ? 4 : 2)} / ${i.unit}`,
              }))}
              notFoundContent="Nenhum insumo cadastrado"
            />
          </Col>
          <Col xs={8} sm={5}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Quantidade
            </Typography.Text>
            <BrazilianInputNumber
              step={1}
              style={{ width: '100%' }}
              value={quantidade}
              onChange={(v: number | string | null) => setQuantidade(typeof v === 'number' ? v : v === null ? null : Number(v))}
              inputMode="decimal"
            />
          </Col>
          <Col xs={8} sm={4}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Unidade
            </Typography.Text>
            <Select
              style={{ width: '100%' }}
              value={unidade}
              onChange={setUnidade}
              options={unitOptions}
              disabled={!selectedInsumo}
              placeholder="un"
            />
          </Col>
          <Col xs={8} sm={5}>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAddItem} block>
              Adicionar
            </Button>
          </Col>
        </Row>
      </Card>

      {itensCalculados.length === 0 ? (
        <Alert type="info" showIcon message="Nenhum material adicionado ao grupo ainda." />
      ) : (
        <Space direction="vertical" size={8} style={{ width: '100%' }}>
          {itensCalculados.map((item, index) => (
            <div
              key={`${item.insumoId || item.insumoNome}-${index}`}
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
              <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                <Typography.Text strong>{item.insumoNome}</Typography.Text>
                <div>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {formatQuantity(item.quantidadeUsada)} {item.unidadeUsada} · {formatarMoeda(item.custoItem)}
                  </Typography.Text>
                  <Tag style={{ marginLeft: 6 }}>{item.categoria}</Tag>
                </div>
              </div>
              <Button
                type="text"
                danger
                size="small"
                icon={<DeleteOutlined />}
                aria-label={`Remover ${item.insumoNome}`}
                onClick={() => setItens((prev) => prev.filter((_, i) => i !== index))}
              />
            </div>
          ))}
        </Space>
      )}
    </ModalWrapper>
  );
}

export default function GroupsModal({
  open,
  onClose,
  grupos,
  insumos,
}: {
  open: boolean;
  onClose: () => void;
  grupos: GrupoReceitaRecord[];
  insumos: InsumoRecord[];
}) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<GrupoReceitaRecord | null>(null);

  const handleDelete = async (grupo: GrupoReceitaRecord) => {
    try {
      await firestoreModules.deleteGrupoReceita(grupo.id);
      message.success('Grupo excluído.');
    } catch (error: any) {
      message.error(error?.message || 'Não foi possível excluir o grupo.');
    }
  };

  return (
    <>
      <ModalWrapper
        open={open}
        onClose={onClose}
        title="Grupos de Ingredientes (Modelos)"
        width={760}
        footer={<Button onClick={onClose}>Fechar</Button>}
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditing(null);
              setEditorOpen(true);
            }}
          >
            Novo grupo
          </Button>
          <Typography.Text type="secondary" style={{ fontSize: 13 }}>
            Os grupos modelo podem ser aplicados dentro do formulário de receitas para adicionar vários materiais de uma vez.
          </Typography.Text>
          {grupos.length === 0 ? (
            <Empty description="Nenhum grupo modelo cadastrado." />
          ) : (
            <Row gutter={[10, 10]}>
              {grupos.map((grupo) => (
                <Col xs={24} sm={12} key={grupo.id}>
                  <Card
                    size="small"
                    title={<Typography.Text strong>{grupo.nome}</Typography.Text>}
                    extra={
                      <Space size={4}>
                        <Button
                          type="text"
                          size="small"
                          icon={<EditOutlined />}
                          aria-label={`Editar grupo ${grupo.nome}`}
                          onClick={() => {
                            setEditing(grupo);
                            setEditorOpen(true);
                          }}
                        />
                        <Popconfirm
                          title="Excluir grupo?"
                          description={`"${grupo.nome}" será removido do catálogo de modelos.`}
                          okText="Excluir"
                          cancelText="Cancelar"
                          okButtonProps={{ danger: true }}
                          onConfirm={() => handleDelete(grupo)}
                        >
                          <Button
                            type="text"
                            size="small"
                            danger
                            icon={<DeleteOutlined />}
                            aria-label={`Excluir grupo ${grupo.nome}`}
                          />
                        </Popconfirm>
                      </Space>
                    }
                  >
                    {grupo.descricao && (
                      <Typography.Paragraph type="secondary" style={{ marginBottom: 6, fontSize: 12 }}>
                        {grupo.descricao}
                      </Typography.Paragraph>
                    )}
                    <Tag color="blue">{grupo.itens.length} material(is)</Tag>
                    <div style={{ marginTop: 6 }}>
                      {grupo.itens.slice(0, 4).map((item, idx) => (
                        <Typography.Text key={idx} type="secondary" style={{ fontSize: 12, display: 'block' }}>
                          {item.insumoNome} — {formatQuantity(item.quantidadeUsada)} {item.unidadeUsada}
                        </Typography.Text>
                      ))}
                      {grupo.itens.length > 4 && (
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          + {grupo.itens.length - 4} item(ns)
                        </Typography.Text>
                      )}
                    </div>
                  </Card>
                </Col>
              ))}
            </Row>
          )}
        </Space>
      </ModalWrapper>

      <GroupEditorModal
        open={editorOpen}
        onClose={() => {
          setEditorOpen(false);
          setEditing(null);
        }}
        grupo={editing}
        insumos={insumos}
      />
    </>
  );
}
