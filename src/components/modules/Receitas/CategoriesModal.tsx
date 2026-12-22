import { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Empty,
  Input,
  Select,
  Space,
  Tag,
  Typography,
  message,
} from 'antd';
import { CheckOutlined, CloseOutlined, DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import ModalWrapper from '../../common/ModalWrapper';
import { firestoreModules, type ReceitaRecord } from '../../../services/firestoreModules';
import {
  categoriaDuplicada,
  contarReceitasPorCategoria,
  gerarSlugCategoria,
  resolverCategoriaReceita,
  validarNomeCategoria,
  type CategoriaReceita,
} from '../../../utils/categoriasReceita';

export default function CategoriesModal({
  open,
  onClose,
  categorias,
  persistedIds,
  receitas,
}: {
  open: boolean;
  onClose: () => void;
  categorias: CategoriaReceita[];
  persistedIds: Set<string>;
  receitas: ReceitaRecord[];
}) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CategoriaReceita | null>(null);
  const [deleteDest, setDeleteDest] = useState<string | undefined>(undefined);

  const contagens = useMemo(() => contarReceitasPorCategoria(receitas, categorias), [receitas, categorias]);

  const handleCreate = async () => {
    const validacao = validarNomeCategoria(newName);
    if (!validacao.valido) {
      message.warning(validacao.motivo);
      return;
    }
    const nome = newName.trim();
    if (categoriaDuplicada(categorias, nome)) {
      message.warning('Já existe uma categoria com esse nome.');
      return;
    }
    const id = gerarSlugCategoria(nome);
    if (!id) {
      message.warning('Nome de categoria inválido.');
      return;
    }
    setBusy(true);
    try {
      await firestoreModules.createCategoriaReceita(id, nome);
      setNewName('');
      message.success(`Categoria "${nome}" criada.`);
    } catch (error: any) {
      message.error(error?.message || 'Não foi possível criar a categoria.');
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (cat: CategoriaReceita) => {
    setEditingId(cat.id);
    setEditingName(cat.nome);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName('');
  };

  const handleRename = async (cat: CategoriaReceita) => {
    const validacao = validarNomeCategoria(editingName);
    if (!validacao.valido) {
      message.warning(validacao.motivo);
      return;
    }
    const nome = editingName.trim();
    if (categoriaDuplicada(categorias, nome, cat.id)) {
      message.warning('Já existe uma categoria com esse nome.');
      return;
    }
    setBusy(true);
    try {
      if (persistedIds.has(cat.id)) {
        await firestoreModules.updateCategoriaReceita(cat.id, nome);
      } else {
        await firestoreModules.createCategoriaReceita(cat.id, nome);
      }
      message.success(`Categoria renomeada para "${nome}".`);
      cancelEdit();
    } catch (error: any) {
      message.error(error?.message || 'Não foi possível renomear a categoria.');
    } finally {
      setBusy(false);
    }
  };

  const openDelete = (cat: CategoriaReceita) => {
    if (categorias.length <= 1) {
      message.warning('Não é possível excluir a última categoria de receita.');
      return;
    }
    setDeleteTarget(cat);
    const destino = categorias.find((c) => c.id !== cat.id);
    setDeleteDest(destino?.id);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const total = contagens[deleteTarget.id] || 0;
    if (total > 0 && !deleteDest) {
      message.warning('Selecione a categoria de destino.');
      return;
    }
    setBusy(true);
    try {
      const afetadas = receitas.filter(
        (r) => resolverCategoriaReceita(r, categorias) === deleteTarget.id
      );
      for (const receita of afetadas) {
        await firestoreModules.updateReceita(receita.id, {
          ...receita,
          categoria: deleteDest,
        });
      }
      if (persistedIds.has(deleteTarget.id)) {
        await firestoreModules.deleteCategoriaReceita(deleteTarget.id);
      }
      message.success(
        total > 0
          ? `Categoria excluída e ${total} receita(s) movida(s) para "${categorias.find((c) => c.id === deleteDest)?.nome || deleteDest}".`
          : 'Categoria excluída.'
      );
      setDeleteTarget(null);
      setDeleteDest(undefined);
    } catch (error: any) {
      message.error(error?.message || 'Não foi possível excluir a categoria.');
    } finally {
      setBusy(false);
    }
  };

  const deleteTotal = deleteTarget ? contagens[deleteTarget.id] || 0 : 0;
  const destinos = categorias.filter((c) => c.id !== deleteTarget?.id);

  return (
    <>
      <ModalWrapper
        open={open}
        onClose={onClose}
        title="Categorias de Receita"
        width={620}
        footer={<Button onClick={onClose}>Fechar</Button>}
      >
        <Space direction="vertical" size={14} style={{ width: '100%' }}>
          <Space.Compact style={{ width: '100%' }}>
            <Input
              placeholder="Nova categoria (ex.: Tortas, Biscoitos)"
              value={newName}
              maxLength={40}
              onChange={(e) => setNewName(e.target.value)}
              onPressEnter={handleCreate}
              disabled={busy}
            />
            <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate} loading={busy}>
              Adicionar
            </Button>
          </Space.Compact>

          {categorias.length === 0 ? (
            <Empty description="Nenhuma categoria cadastrada." />
          ) : (
            <Space direction="vertical" size={8} style={{ width: '100%' }}>
              {categorias.map((cat) => {
                const total = contagens[cat.id] || 0;
                const isEditing = editingId === cat.id;
                const persisted = persistedIds.has(cat.id);
                return (
                  <div
                    key={cat.id}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '8px 10px',
                      border: '1px solid var(--ant-border)',
                      borderRadius: 8,
                    }}
                  >
                    {isEditing ? (
                      <Space.Compact style={{ flex: '1 1 200px' }}>
                        <Input
                          value={editingName}
                          maxLength={40}
                          onChange={(e) => setEditingName(e.target.value)}
                          onPressEnter={() => handleRename(cat)}
                          disabled={busy}
                          autoFocus
                        />
                        <Button
                          type="primary"
                          icon={<CheckOutlined />}
                          onClick={() => handleRename(cat)}
                          loading={busy}
                          aria-label="Salvar nome da categoria"
                        />
                        <Button icon={<CloseOutlined />} onClick={cancelEdit} aria-label="Cancelar edição" />
                      </Space.Compact>
                    ) : (
                      <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                        <Space wrap size={6}>
                          <Typography.Text strong>{cat.nome}</Typography.Text>
                          <Tag color="blue">
                            {total} {total === 1 ? 'receita' : 'receitas'}
                          </Tag>
                          {!persisted && <Tag>Padrão</Tag>}
                        </Space>
                      </div>
                    )}
                    <Space size={4}>
                      <Button
                        type="text"
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => startEdit(cat)}
                        disabled={busy || isEditing}
                        aria-label={`Renomear ${cat.nome}`}
                      />
                      <Button
                        type="text"
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => openDelete(cat)}
                        disabled={busy || categorias.length <= 1}
                        aria-label={`Excluir ${cat.nome}`}
                      />
                    </Space>
                  </div>
                );
              })}
            </Space>
          )}
        </Space>
      </ModalWrapper>

      <ModalWrapper
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!busy) {
            setDeleteTarget(null);
            setDeleteDest(undefined);
          }
        }}
        onConfirm={confirmDelete}
        title={deleteTarget ? `Excluir categoria "${deleteTarget.nome}"` : 'Excluir categoria'}
        confirmText="Excluir categoria"
        loading={busy}
        width={480}
        okButtonProps={{ danger: true }}
      >
        {deleteTarget && (
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Alert
              type={deleteTotal > 0 ? 'warning' : 'info'}
              showIcon
              message={
                deleteTotal > 0
                  ? `Excluir "${deleteTarget.nome}" moverá ${deleteTotal} receita(s) para outra categoria.`
                  : `Nenhuma receita usa "${deleteTarget.nome}". A categoria pode ser excluída com segurança.`
              }
            />
            {deleteTotal > 0 && (
              <div>
                <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
                  Mover receitas para:
                </Typography.Text>
                <Select
                  style={{ width: '100%' }}
                  value={deleteDest}
                  onChange={setDeleteDest}
                  options={destinos.map((c) => ({ value: c.id, label: c.nome }))}
                  placeholder="Selecione a categoria de destino"
                />
              </div>
            )}
            {!persistedIds.has(deleteTarget.id) && (
              <Typography.Text type="secondary">
                Esta é uma categoria padrão do aplicativo (não personalizada no banco).
              </Typography.Text>
            )}
          </Space>
        )}
      </ModalWrapper>
    </>
  );
}
