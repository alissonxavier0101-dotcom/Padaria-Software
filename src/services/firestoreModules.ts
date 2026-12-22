import {
  collection,
  doc,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  setDoc,
  serverTimestamp,
  runTransaction,
  Unsubscribe,
  DocumentData,
} from 'firebase/firestore';
import { getAuthInstance, getFirestoreInstance } from './firebase';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function toNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

function toDate(value: unknown): Date | undefined {
  if (!value) return undefined;
  const maybeTimestamp = value as { toDate?: () => Date };
  if (typeof maybeTimestamp.toDate === 'function') {
    try {
      return maybeTimestamp.toDate();
    } catch {
      return undefined;
    }
  }
  const parsed = new Date(value as string);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function round4(value: number): number {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

function cleanValue(value: any): any {
  if (Array.isArray(value)) return value.map(cleanValue).filter((item) => item !== undefined);
  if (value && typeof value === 'object' && !(value instanceof Date) && typeof value.toDate !== 'function') {
    const out: Record<string, any> = {};
    for (const [key, raw] of Object.entries(value)) {
      if (raw === undefined) continue;
      out[key] = cleanValue(raw);
    }
    return out;
  }
  return value;
}

function authIdentity() {
  const user = getAuthInstance().currentUser;
  return {
    uid: user?.uid || 'anon',
    name: user?.displayName || user?.email?.split('@')[0] || 'Padeiro',
  };
}

function reportSnapshotError(label: string, error: any, onError?: (error: Error) => void) {
  console.error(`[Firebase] Erro no listener de ${label}:`, {
    code: error?.code,
    message: error?.message,
  });
  onError?.(error as Error);
}

function subscribeCollection<T>(
  name: string,
  map: (id: string, data: DocumentData) => T,
  sort: (a: T, b: T) => number,
  callback: (items: T[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const instance = getFirestoreInstance();
  return onSnapshot(
    collection(instance, name),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => map(docSnap.id, docSnap.data()));
      items.sort(sort);
      callback(items);
    },
    (error) => reportSnapshotError(name, error, onError)
  );
}

function byDateDesc(field: string) {
  return (a: any, b: any) => {
    const cmp = String(b[field] || '').localeCompare(String(a[field] || ''));
    if (cmp !== 0) return cmp;
    const da = a.createdAt instanceof Date ? a.createdAt.getTime() : 0;
    const db = b.createdAt instanceof Date ? b.createdAt.getTime() : 0;
    return db - da;
  };
}

// ---------------------------------------------------------------------------
// Tipos e mapeadores
// ---------------------------------------------------------------------------

export interface ReceitaItemRecord {
  insumoId?: string | null;
  ofertaInsumoId?: string | null;
  sourceType?: 'insumo' | 'receita';
  receitaId?: string;
  insumoNome: string;
  categoria: 'ingrediente' | 'embalagem' | 'outro';
  quantidadeUsada: number;
  unidadeUsada: string;
  custoUnitarioBase: number;
  unidadeBase: string;
  conversoes?: Record<string, any> | null;
  custoItem: number;
  grupoId?: string | null;
  [key: string]: any;
}

export interface ReceitaGrupoRef {
  id: string;
  nome: string;
}

export interface ReceitaRecord {
  id: string;
  nome: string;
  categoria: string;
  descricao: string;
  modoPreparo: string;
  tempoPreparoMin: number | null;
  tempoFornoMin: number | null;
  temperaturaFornoC: number | null;
  fotoDataUrl: string | null;
  rendimento: number;
  rendimentoUnidade: string;
  itens: ReceitaItemRecord[];
  gruposIngredientes: ReceitaGrupoRef[];
  custoIngredientes: number;
  custoEmbalagens: number;
  custoTotal: number;
  custoUnitario: number;
  custoEnergia: number;
  custoAgua: number;
  custoMaoDeObra: number;
  custoIndireto: number;
  valorHoraMaoDeObra: number;
  unidadesPerdidas: number;
  unidadesVendaveis: number;
  margemLucroDesejada: number;
  precoVendaSugerido: number;
  precoVendaPraticado: number;
  lucroPorUnidade: number;
  createdBy?: string;
  createdByName?: string;
  createdAt?: Date;
  updatedAt?: Date;
  raw: DocumentData;
}

export function mapReceitaFromFirestore(id: string, data: DocumentData): ReceitaRecord {
  const itensRaw = Array.isArray(data.itens) ? data.itens : [];
  const itens: ReceitaItemRecord[] = itensRaw.map((item: any) => ({
    ...item,
    insumoId: item?.insumoId ?? null,
    ofertaInsumoId: item?.ofertaInsumoId ?? null,
    sourceType: item?.sourceType || (item?.receitaId ? 'receita' : 'insumo'),
    insumoNome: toText(item?.insumoNome ?? item?.nome) || 'Insumo',
    categoria: item?.categoria === 'embalagem' || item?.categoria === 'outro' ? item.categoria : 'ingrediente',
    quantidadeUsada: toNumber(item?.quantidadeUsada, 0),
    unidadeUsada: toText(item?.unidadeUsada) || 'un',
    custoUnitarioBase: toNumber(item?.custoUnitarioBase, 0),
    unidadeBase: toText(item?.unidadeBase) || 'un',
    conversoes: item?.conversoes ?? null,
    custoItem: toNumber(item?.custoItem, 0),
    grupoId: item?.grupoId ?? null,
  }));
  const gruposRaw = Array.isArray(data.gruposIngredientes) ? data.gruposIngredientes : [];
  const gruposIngredientes: ReceitaGrupoRef[] = gruposRaw.map((grupo: any) => ({
    id: toText(grupo?.id) || `grupo-${Math.random().toString(36).slice(2, 8)}`,
    nome: toText(grupo?.nome) || 'Ingredientes',
  }));
  const rendimento = toNumber(data.rendimento, 1) > 0 ? toNumber(data.rendimento, 1) : 1;
  const unidadesPerdidas = Math.max(0, toNumber(data.unidadesPerdidas, 0));
  const unidadesVendaveis =
    data.unidadesVendaveis !== undefined && data.unidadesVendaveis !== null
      ? toNumber(data.unidadesVendaveis, Math.max(0, rendimento - unidadesPerdidas))
      : Math.max(0, rendimento - unidadesPerdidas);

  return {
    id,
    nome: toText(data.nome ?? data.name) || 'Receita',
    categoria: toText(data.categoria) || 'outros',
    descricao: toText(data.descricao),
    modoPreparo: toText(data.modoPreparo),
    tempoPreparoMin: data.tempoPreparoMin === null || data.tempoPreparoMin === undefined ? null : toNumber(data.tempoPreparoMin, 0),
    tempoFornoMin: data.tempoFornoMin === null || data.tempoFornoMin === undefined ? null : toNumber(data.tempoFornoMin, 0),
    temperaturaFornoC:
      data.temperaturaFornoC === null || data.temperaturaFornoC === undefined
        ? null
        : toNumber(data.temperaturaFornoC, 0),
    fotoDataUrl: data.fotoDataUrl ?? null,
    rendimento,
    rendimentoUnidade: toText(data.rendimentoUnidade) || 'unidades',
    itens,
    gruposIngredientes,
    custoIngredientes: Math.max(0, toNumber(data.custoIngredientes, 0)),
    custoEmbalagens: Math.max(0, toNumber(data.custoEmbalagens, 0)),
    custoTotal: Math.max(0, toNumber(data.custoTotal, 0)),
    custoUnitario: Math.max(0, toNumber(data.custoUnitario, 0)),
    custoEnergia: Math.max(0, toNumber(data.custoEnergia, 0)),
    custoAgua: Math.max(0, toNumber(data.custoAgua, 0)),
    custoMaoDeObra: Math.max(0, toNumber(data.custoMaoDeObra, 0)),
    custoIndireto: Math.max(0, toNumber(data.custoIndireto, 0)),
    valorHoraMaoDeObra: Math.max(0, toNumber(data.valorHoraMaoDeObra, 0)),
    unidadesPerdidas,
    unidadesVendaveis,
    margemLucroDesejada: toNumber(data.margemLucroDesejada, 100),
    precoVendaSugerido: Math.max(0, toNumber(data.precoVendaSugerido, 0)),
    precoVendaPraticado: Math.max(0, toNumber(data.precoVendaPraticado, 0)),
    lucroPorUnidade: toNumber(data.lucroPorUnidade, 0),
    createdBy: toText(data.createdBy) || undefined,
    createdByName: toText(data.createdByName) || undefined,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
    raw: data,
  };
}

export function buildReceitaPayload(input: Record<string, any>): Record<string, any> {
  const nome = toText(input.nome).trim();
  if (!nome || nome.length > 100) throw new Error('O nome da receita deve ter entre 1 e 100 caracteres.');
  const rendimento = toNumber(input.rendimento, 0);
  if (rendimento <= 0) throw new Error('O rendimento da receita deve ser maior que zero.');
  const itens = Array.isArray(input.itens) ? input.itens.map(cleanValue) : [];
  if (itens.length > 100) throw new Error('A receita pode ter no máximo 100 itens.');
  const gruposIngredientes = (Array.isArray(input.gruposIngredientes) ? input.gruposIngredientes : [])
    .map((grupo: any) => ({ id: toText(grupo?.id), nome: toText(grupo?.nome).slice(0, 60) || 'Ingredientes' }))
    .filter((grupo: ReceitaGrupoRef) => Boolean(grupo.id));
  if (gruposIngredientes.length > 30) throw new Error('A receita pode ter no máximo 30 grupos de ingredientes.');

  const optionalNumber = (value: unknown): number | null =>
    value === null || value === undefined || value === '' ? null : toNumber(value, 0);

  return cleanValue({
    nome,
    categoria: toText(input.categoria).trim() || 'outros',
    descricao: toText(input.descricao),
    modoPreparo: toText(input.modoPreparo),
    tempoPreparoMin: optionalNumber(input.tempoPreparoMin),
    tempoFornoMin: optionalNumber(input.tempoFornoMin),
    temperaturaFornoC: optionalNumber(input.temperaturaFornoC),
    fotoDataUrl: input.fotoDataUrl ?? null,
    rendimento,
    rendimentoUnidade: (toText(input.rendimentoUnidade).trim() || 'unidades').slice(0, 50),
    itens,
    gruposIngredientes,
    custoIngredientes: Math.max(0, round2(toNumber(input.custoIngredientes, 0))),
    custoEmbalagens: Math.max(0, round2(toNumber(input.custoEmbalagens, 0))),
    custoTotal: Math.max(0, round2(toNumber(input.custoTotal, 0))),
    custoUnitario: Math.max(0, round2(toNumber(input.custoUnitario, 0))),
    custoEnergia: Math.max(0, round2(toNumber(input.custoEnergia, 0))),
    custoAgua: Math.max(0, round2(toNumber(input.custoAgua, 0))),
    custoMaoDeObra: Math.max(0, round2(toNumber(input.custoMaoDeObra, 0))),
    custoIndireto: Math.max(0, round2(toNumber(input.custoIndireto, 0))),
    valorHoraMaoDeObra: Math.max(0, round2(toNumber(input.valorHoraMaoDeObra, 0))),
    unidadesPerdidas: Math.max(0, toNumber(input.unidadesPerdidas, 0)),
    unidadesVendaveis: Math.max(0, toNumber(input.unidadesVendaveis, rendimento)),
    margemLucroDesejada: Math.max(0, toNumber(input.margemLucroDesejada, 100)),
    precoVendaSugerido: Math.max(0, round2(toNumber(input.precoVendaSugerido, 0))),
    precoVendaPraticado: Math.max(0, round2(toNumber(input.precoVendaPraticado, 0))),
    lucroPorUnidade: round2(toNumber(input.lucroPorUnidade, 0)),
  });
}

export interface GrupoReceitaRecord {
  id: string;
  nome: string;
  descricao: string;
  itens: ReceitaItemRecord[];
  createdBy?: string;
  createdByName?: string;
  createdAt?: Date;
  updatedAt?: Date;
  raw: DocumentData;
}

export function mapGrupoReceitaFromFirestore(id: string, data: DocumentData): GrupoReceitaRecord {
  const itens = Array.isArray(data.itens) ? data.itens : [];
  return {
    id,
    nome: toText(data.nome ?? data.name) || 'Grupo',
    descricao: toText(data.descricao),
    itens: itens.map((item: any) => ({
      ...item,
      insumoId: item?.insumoId ?? null,
      ofertaInsumoId: item?.ofertaInsumoId ?? item?.insumoId ?? null,
      sourceType: item?.sourceType || (item?.receitaId ? 'receita' : 'insumo'),
      insumoNome: toText(item?.insumoNome ?? item?.nome) || 'Insumo',
      categoria: item?.categoria === 'embalagem' || item?.categoria === 'outro' ? item.categoria : 'ingrediente',
      quantidadeUsada: toNumber(item?.quantidadeUsada, 0),
      unidadeUsada: toText(item?.unidadeUsada) || 'un',
      custoUnitarioBase: toNumber(item?.custoUnitarioBase, 0),
      unidadeBase: toText(item?.unidadeBase) || 'un',
      conversoes: item?.conversoes ?? {},
      custoItem: toNumber(item?.custoItem, 0),
    })),
    createdBy: toText(data.createdBy) || undefined,
    createdByName: toText(data.createdByName) || undefined,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
    raw: data,
  };
}

function buildGrupoReceitaPayload(input: Record<string, any>) {
  const nome = toText(input.nome).trim();
  if (!nome || nome.length > 60) throw new Error('O nome do grupo deve ter entre 1 e 60 caracteres.');
  const descricao = toText(input.descricao).trim();
  if (descricao.length > 200) throw new Error('A descrição do grupo deve ter no máximo 200 caracteres.');
  const itens = Array.isArray(input.itens) ? input.itens.map(cleanValue) : [];
  if (itens.length === 0) throw new Error('Adicione ao menos um material ao grupo.');
  if (itens.length > 100) throw new Error('O grupo pode ter no máximo 100 itens.');
  return { nome, descricao, itens };
}

export interface CategoriaReceitaRecord {
  id: string;
  nome: string;
  padrao: boolean;
  createdBy?: string;
  createdByName?: string;
  createdAt?: Date;
  updatedAt?: Date;
  raw: DocumentData;
}

export function mapCategoriaReceitaFromFirestore(id: string, data: DocumentData): CategoriaReceitaRecord {
  return {
    id: toText(data.id) || id,
    nome: toText(data.nome) || id,
    padrao: Boolean(data.padrao),
    createdBy: toText(data.createdBy) || undefined,
    createdByName: toText(data.createdByName) || undefined,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
    raw: data,
  };
}

export interface ProducaoInsumoRecord {
  id: string;
  nome: string;
  quantidade: number;
  unidade: string;
  custoUnitario: number;
  custo: number;
}

export interface ProducaoRecord {
  id: string;
  receitaId: string;
  receitaNome: string;
  quantidade: number;
  data: string;
  quantidadeProduzida: number;
  unidadeProduzida: string;
  precoVendaUnitario: number;
  custoInsumos: number;
  custoIndireto: number;
  custoReal: number;
  custoUnitarioReal: number;
  insumos: ProducaoInsumoRecord[];
  clienteId: string;
  clienteNome: string;
  formaPagamento: string;
  status: string;
  vendaId: string;
  createdBy?: string;
  createdByName?: string;
  createdAt?: Date;
  updatedAt?: Date;
  raw: DocumentData;
}

export function mapProducaoFromFirestore(id: string, data: DocumentData): ProducaoRecord {
  const insumosRaw = Array.isArray(data.insumos) ? data.insumos : [];
  return {
    id,
    receitaId: toText(data.receitaId),
    receitaNome: toText(data.receitaNome) || 'Receita',
    quantidade: toNumber(data.quantidade, 1),
    data: toText(data.data),
    quantidadeProduzida: toNumber(data.quantidadeProduzida, 0),
    unidadeProduzida: toText(data.unidadeProduzida) || 'unidades',
    precoVendaUnitario: Math.max(0, toNumber(data.precoVendaUnitario, 0)),
    custoInsumos: Math.max(0, toNumber(data.custoInsumos, 0)),
    custoIndireto: Math.max(0, toNumber(data.custoIndireto, 0)),
    custoReal: Math.max(0, toNumber(data.custoReal, 0)),
    custoUnitarioReal: Math.max(0, toNumber(data.custoUnitarioReal, 0)),
    insumos: insumosRaw.map((item: any) => ({
      id: toText(item?.id),
      nome: toText(item?.nome) || 'Insumo',
      quantidade: toNumber(item?.quantidade, 0),
      unidade: toText(item?.unidade) || 'un',
      custoUnitario: toNumber(item?.custoUnitario, 0),
      custo: toNumber(item?.custo, 0),
    })),
    clienteId: toText(data.clienteId),
    clienteNome: toText(data.clienteNome) || 'Cliente avulso',
    formaPagamento: toText(data.formaPagamento) || 'nao_informado',
    status: toText(data.status) || 'pago',
    vendaId: toText(data.vendaId),
    createdBy: toText(data.createdBy) || undefined,
    createdByName: toText(data.createdByName) || undefined,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
    raw: data,
  };
}

export interface VendaCustoInsumo {
  nome: string;
  custoUnitario: number;
}

export interface VendaRecord {
  id: string;
  produtoId: string;
  produtoNome: string;
  clienteId: string;
  clienteNome: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal: number;
  formaPagamento: string;
  data: string;
  status: string;
  custoUnitario?: number;
  custosInsumos?: VendaCustoInsumo[];
  origem?: string;
  producaoId?: string;
  createdBy?: string;
  createdAt?: Date;
  updatedAt?: Date;
  raw: DocumentData;
}

export function mapVendaFromFirestore(id: string, data: DocumentData): VendaRecord {
  const custos = Array.isArray(data.custosInsumos) ? data.custosInsumos : [];
  return {
    id,
    produtoId: toText(data.produtoId),
    produtoNome: toText(data.produtoNome) || 'Produto',
    clienteId: toText(data.clienteId),
    clienteNome: toText(data.clienteNome) || 'Cliente avulso',
    quantidade: toNumber(data.quantidade, 0),
    valorUnitario: Math.max(0, toNumber(data.valorUnitario, 0)),
    valorTotal: Math.max(0, toNumber(data.valorTotal, 0)),
    formaPagamento: toText(data.formaPagamento) || 'nao_informado',
    data: toText(data.data),
    status: toText(data.status) || 'pago',
    custoUnitario: data.custoUnitario !== undefined ? Math.max(0, toNumber(data.custoUnitario, 0)) : undefined,
    custosInsumos:
      data.custosInsumos !== undefined
        ? custos.map((item: any) => ({
            nome: toText(item?.nome) || 'Insumo',
            custoUnitario: Math.max(0, toNumber(item?.custoUnitario, 0)),
          }))
        : undefined,
    origem: toText(data.origem) || undefined,
    producaoId: toText(data.producaoId) || undefined,
    createdBy: toText(data.createdBy) || undefined,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
    raw: data,
  };
}

export interface PedidoRecord {
  id: string;
  clienteId: string;
  clienteNome: string;
  produtoId: string;
  produtoNome: string;
  quantidade: number;
  dataEntrega: string;
  status: string;
  observacoes: string;
  createdBy?: string;
  createdAt?: Date;
  updatedAt?: Date;
  raw: DocumentData;
}

export function mapPedidoFromFirestore(id: string, data: DocumentData): PedidoRecord {
  return {
    id,
    clienteId: toText(data.clienteId),
    clienteNome: toText(data.clienteNome) || 'Cliente',
    produtoId: toText(data.produtoId),
    produtoNome: toText(data.produtoNome) || 'Produto',
    quantidade: toNumber(data.quantidade, 0),
    dataEntrega: toText(data.dataEntrega),
    status: toText(data.status) || 'pendente',
    observacoes: toText(data.observacoes),
    createdBy: toText(data.createdBy) || undefined,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
    raw: data,
  };
}

export interface ClienteRecord {
  id: string;
  nome: string;
  telefone: string;
  createdBy?: string;
  createdAt?: Date;
  raw: DocumentData;
}

export function mapClienteFromFirestore(id: string, data: DocumentData): ClienteRecord {
  return {
    id,
    nome: toText(data.nome ?? data.name) || 'Cliente',
    telefone: toText(data.telefone ?? data.phone),
    createdBy: toText(data.createdBy) || undefined,
    createdAt: toDate(data.createdAt),
    raw: data,
  };
}

export interface MovimentacaoFinanceiraRecord {
  id: string;
  tipo: 'entrada' | 'saida';
  categoria: string;
  descricao: string;
  valor: number;
  data: string;
  createdBy?: string;
  createdAt?: Date;
  raw: DocumentData;
}

export function mapMovimentacaoFromFirestore(id: string, data: DocumentData): MovimentacaoFinanceiraRecord {
  return {
    id,
    tipo: data.tipo === 'saida' ? 'saida' : 'entrada',
    categoria: toText(data.categoria) || 'outra_entrada',
    descricao: toText(data.descricao) || 'Movimentação',
    valor: Math.max(0, toNumber(data.valor, 0)),
    data: toText(data.data),
    createdBy: toText(data.createdBy) || undefined,
    createdAt: toDate(data.createdAt),
    raw: data,
  };
}

export interface DespesaFixaRecord {
  id: string;
  nome: string;
  valorMensal: number;
  diaVencimento: number;
  createdBy?: string;
  createdAt?: Date;
  raw: DocumentData;
}

export function mapDespesaFixaFromFirestore(id: string, data: DocumentData): DespesaFixaRecord {
  return {
    id,
    nome: toText(data.nome) || 'Despesa',
    valorMensal: Math.max(0, toNumber(data.valorMensal, 0)),
    diaVencimento: toNumber(data.diaVencimento, 1),
    createdBy: toText(data.createdBy) || undefined,
    createdAt: toDate(data.createdAt),
    raw: data,
  };
}

// ---------------------------------------------------------------------------
// Payloads de venda / produção
// ---------------------------------------------------------------------------

function validateDateISO(value: string, label: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`${label} inválida.`);
}

function buildVendaPayload(input: Record<string, any>): Record<string, any> {
  const produtoId = toText(input.produtoId).trim();
  if (!produtoId) throw new Error('Selecione um produto para a venda.');
  const produtoNome = toText(input.produtoNome).trim();
  if (!produtoNome || produtoNome.length > 100) throw new Error('Nome do produto inválido.');
  const clienteId = toText(input.clienteId);
  const clienteNome = toText(input.clienteNome).trim() || 'Cliente avulso';
  if (clienteNome.length > 100) throw new Error('Nome do cliente inválido.');
  const quantidade = toNumber(input.quantidade, 0);
  if (quantidade <= 0) throw new Error('A quantidade da venda deve ser maior que zero.');
  const valorUnitario = Math.max(0, round2(toNumber(input.valorUnitario, 0)));
  const valorTotal = Math.max(0, round2(toNumber(input.valorTotal, quantidade * valorUnitario)));
  const data = toText(input.data);
  validateDateISO(data, 'Data da venda');
  const formaPagamento = toText(input.formaPagamento) || 'nao_informado';
  const status = toText(input.status) || 'pago';
  const custoUnitario = input.custoUnitario !== undefined ? Math.max(0, round4(toNumber(input.custoUnitario, 0))) : undefined;
  const custosInsumos = Array.isArray(input.custosInsumos)
    ? input.custosInsumos.map((item: any) => ({
        nome: toText(item?.nome) || 'Insumo',
        custoUnitario: Math.max(0, round4(toNumber(item?.custoUnitario, 0))),
      }))
    : undefined;
  if (custosInsumos && custosInsumos.length > 100) {
    throw new Error('A venda pode conter no máximo 100 custos de insumos.');
  }

  const payload: Record<string, any> = {
    produtoId,
    produtoNome,
    clienteId,
    clienteNome,
    quantidade,
    valorUnitario,
    valorTotal,
    formaPagamento,
    data,
    status,
  };
  if (custoUnitario !== undefined) payload.custoUnitario = custoUnitario;
  if (custosInsumos !== undefined) payload.custosInsumos = custosInsumos;
  return payload;
}

function buildVendaProducaoPayload(producao: Record<string, any>, producaoId: string, createdBy?: string) {
  const quantidade = toNumber(producao.quantidadeProduzida, 0);
  const preco = Math.max(0, round2(toNumber(producao.precoVendaUnitario, 0)));
  const custoUnitario = quantidade > 0 ? round4(toNumber(producao.custoReal, 0) / quantidade) : 0;
  const payload: Record<string, any> = {
    produtoId: toText(producao.receitaId),
    produtoNome: toText(producao.receitaNome).slice(0, 100) || 'Produto',
    clienteId: toText(producao.clienteId),
    clienteNome: toText(producao.clienteNome).trim().slice(0, 100) || 'Cliente avulso',
    quantidade,
    valorUnitario: preco,
    valorTotal: round2(quantidade * preco),
    formaPagamento: toText(producao.formaPagamento) || 'nao_informado',
    data: toText(producao.data),
    status: toText(producao.status) || 'pago',
    custoUnitario,
    custosInsumos: (Array.isArray(producao.insumos) ? producao.insumos : []).map((insumo: any) => ({
      nome: toText(insumo?.nome) || 'Insumo',
      custoUnitario: quantidade > 0 ? round4(toNumber(insumo?.custo, 0) / quantidade) : 0,
    })),
    origem: 'producao',
    producaoId,
  };
  if (createdBy) payload.createdBy = createdBy;
  return payload;
}

export interface RegistrarProducaoInput {
  receitaId: string;
  receitaNome: string;
  quantidade: number;
  data: string;
  quantidadeProduzida: number;
  unidadeProduzida: string;
  precoVendaUnitario: number;
  custoInsumos: number;
  custoIndireto: number;
  custoReal: number;
  custoUnitarioReal: number;
  insumos: ProducaoInsumoRecord[];
  clienteId?: string;
  clienteNome?: string;
  formaPagamento?: string;
  status?: string;
}

function validateProducaoPayload(payload: Record<string, any>) {
  if (!toText(payload.receitaId)) throw new Error('Selecione a receita da produção.');
  if (!toText(payload.receitaNome) || toText(payload.receitaNome).length > 100) {
    throw new Error('Nome da receita inválido.');
  }
  if (!Number.isInteger(payload.quantidade) || payload.quantidade < 1) {
    throw new Error('Informe um número inteiro de fornadas maior que zero.');
  }
  validateDateISO(toText(payload.data), 'Data da produção');
  if (!(payload.quantidadeProduzida > 0)) throw new Error('A quantidade produzida deve ser maior que zero.');
  if (!Array.isArray(payload.insumos) || payload.insumos.length === 0) {
    throw new Error('A produção precisa consumir ao menos um insumo.');
  }
  if (payload.insumos.length > 100) throw new Error('A produção pode consumir no máximo 100 insumos.');
  if (!toText(payload.createdBy)) throw new Error('Usuário não autenticado.');
}

// ---------------------------------------------------------------------------
// API pública dos módulos
// ---------------------------------------------------------------------------

export const firestoreModules = {
  // Receitas
  subscribeReceitas(callback: (receitas: ReceitaRecord[]) => void, onError?: (error: Error) => void): Unsubscribe {
    return subscribeCollection(
      'receitas',
      mapReceitaFromFirestore,
      (a, b) => {
        const da = a.createdAt ? a.createdAt.getTime() : 0;
        const db = b.createdAt ? b.createdAt.getTime() : 0;
        return db - da || a.nome.localeCompare(b.nome, 'pt-BR');
      },
      callback,
      onError
    );
  },

  async createReceita(data: Record<string, any>): Promise<string> {
    const instance = getFirestoreInstance();
    const identity = authIdentity();
    const payload = buildReceitaPayload(data);
    const docRef = await addDoc(collection(instance, 'receitas'), {
      ...payload,
      createdBy: identity.uid,
      createdByName: identity.name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  },

  async updateReceita(id: string, data: Record<string, any>): Promise<void> {
    const instance = getFirestoreInstance();
    const payload = buildReceitaPayload(data);
    await updateDoc(doc(instance, 'receitas', id), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  },

  async deleteReceita(id: string): Promise<void> {
    const instance = getFirestoreInstance();
    await deleteDoc(doc(instance, 'receitas', id));
  },

  // Grupos de ingredientes (catálogo)
  subscribeGruposReceita(callback: (grupos: GrupoReceitaRecord[]) => void, onError?: (error: Error) => void): Unsubscribe {
    return subscribeCollection(
      'gruposReceita',
      mapGrupoReceitaFromFirestore,
      (a, b) => a.nome.localeCompare(b.nome, 'pt-BR'),
      callback,
      onError
    );
  },

  async createGrupoReceita(data: Record<string, any>): Promise<string> {
    const instance = getFirestoreInstance();
    const identity = authIdentity();
    const payload = buildGrupoReceitaPayload(data);
    const docRef = await addDoc(collection(instance, 'gruposReceita'), {
      ...payload,
      createdBy: identity.uid,
      createdByName: identity.name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  },

  async updateGrupoReceita(id: string, data: Record<string, any>): Promise<void> {
    const instance = getFirestoreInstance();
    const payload = buildGrupoReceitaPayload(data);
    await updateDoc(doc(instance, 'gruposReceita', id), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  },

  async deleteGrupoReceita(id: string): Promise<void> {
    const instance = getFirestoreInstance();
    await deleteDoc(doc(instance, 'gruposReceita', id));
  },

  // Categorias de receita
  subscribeCategoriasReceita(
    callback: (categorias: CategoriaReceitaRecord[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe {
    return subscribeCollection(
      'categoriasReceita',
      mapCategoriaReceitaFromFirestore,
      (a, b) => a.nome.localeCompare(b.nome, 'pt-BR'),
      callback,
      onError
    );
  },

  async createCategoriaReceita(id: string, nome: string): Promise<void> {
    const instance = getFirestoreInstance();
    const identity = authIdentity();
    if (!/^[a-zA-Z0-9_-]+$/.test(id) || id.length > 128) throw new Error('Identificador de categoria inválido.');
    const nomeLimpo = toText(nome).trim();
    if (!nomeLimpo || nomeLimpo.length > 40) throw new Error('O nome da categoria deve ter entre 1 e 40 caracteres.');
    await setDoc(doc(instance, 'categoriasReceita', id), {
      id,
      nome: nomeLimpo,
      createdBy: identity.uid,
      createdByName: identity.name,
      createdAt: serverTimestamp(),
    });
  },

  async updateCategoriaReceita(id: string, nome: string): Promise<void> {
    const instance = getFirestoreInstance();
    const identity = authIdentity();
    const nomeLimpo = toText(nome).trim();
    if (!nomeLimpo || nomeLimpo.length > 40) throw new Error('O nome da categoria deve ter entre 1 e 40 caracteres.');
    const docRef = doc(instance, 'categoriasReceita', id);
    const current = await getDoc(docRef);
    const currentData = current.exists() ? current.data() : {};
    await updateDoc(docRef, {
      nome: nomeLimpo,
      createdBy: toText(currentData.createdBy) || identity.uid,
      createdByName: toText(currentData.createdByName) || identity.name,
      updatedAt: serverTimestamp(),
    });
  },

  async deleteCategoriaReceita(id: string): Promise<void> {
    const instance = getFirestoreInstance();
    await deleteDoc(doc(instance, 'categoriasReceita', id));
  },

  // Produção
  subscribeProducoes(callback: (producoes: ProducaoRecord[]) => void, onError?: (error: Error) => void): Unsubscribe {
    return subscribeCollection('producoes', mapProducaoFromFirestore, byDateDesc('data'), callback, onError);
  },

  async registrarProducao(input: RegistrarProducaoInput): Promise<{ producaoId: string; vendaId: string }> {
    const instance = getFirestoreInstance();
    const identity = authIdentity();
    const insumos = (input.insumos || []).map((item) => ({
      id: toText(item.id),
      nome: toText(item.nome) || 'Insumo',
      quantidade: Math.max(0, toNumber(item.quantidade, 0)),
      unidade: toText(item.unidade) || 'un',
      custoUnitario: Math.max(0, toNumber(item.custoUnitario, 0)),
      custo: Math.max(0, round2(toNumber(item.custo, 0))),
    }));
    const quantidadeProduzida = toNumber(input.quantidadeProduzida, 0);
    const custoReal = Math.max(0, round2(toNumber(input.custoReal, 0)));
    const registroBase: Record<string, any> = {
      receitaId: toText(input.receitaId),
      receitaNome: toText(input.receitaNome).trim().slice(0, 100),
      quantidade: toNumber(input.quantidade, 0),
      data: toText(input.data),
      quantidadeProduzida,
      unidadeProduzida: (toText(input.unidadeProduzida).trim() || 'unidades').slice(0, 50),
      precoVendaUnitario: Math.max(0, round2(toNumber(input.precoVendaUnitario, 0))),
      custoInsumos: Math.max(0, round2(toNumber(input.custoInsumos, 0))),
      custoIndireto: Math.max(0, round2(toNumber(input.custoIndireto, 0))),
      custoReal,
      custoUnitarioReal:
        quantidadeProduzida > 0
          ? Math.max(0, round2(toNumber(input.custoUnitarioReal, custoReal / quantidadeProduzida)))
          : 0,
      insumos,
      clienteId: toText(input.clienteId),
      clienteNome: (toText(input.clienteNome).trim() || 'Cliente avulso').slice(0, 100),
      formaPagamento: toText(input.formaPagamento) || 'nao_informado',
      status: toText(input.status) || 'pago',
      createdBy: identity.uid,
      createdByName: identity.name,
    };
    validateProducaoPayload(registroBase);

    const producaoRef = doc(collection(instance, 'producoes'));
    const vendaRef = doc(collection(instance, 'vendas'));

    await runTransaction(instance, async (transaction) => {
      const preparos: Array<{ ref: any; estoqueAtual: number }> = [];
      for (const insumo of insumos) {
        const ref = doc(instance, 'insumos', insumo.id);
        const snap = await transaction.get(ref);
        if (!snap.exists()) throw new Error(`O insumo "${insumo.nome}" não existe mais no Firestore.`);
        const dados = snap.data();
        const disponivel = Number.isFinite(dados.estoqueAtual)
          ? Number(dados.estoqueAtual)
          : Number(dados.quantidade) || 0;
        if (insumo.quantidade > disponivel + Number.EPSILON * Math.max(1, disponivel)) {
          throw new Error(
            `Estoque insuficiente de ${insumo.nome}: disponível ${disponivel} ${insumo.unidade}, necessário ${insumo.quantidade} ${insumo.unidade}.`
          );
        }
        preparos.push({
          ref,
          estoqueAtual: Math.max(0, disponivel - insumo.quantidade),
        });
      }

      const registro = {
        ...registroBase,
        vendaId: vendaRef.id,
      };
      const venda = buildVendaProducaoPayload(registro, producaoRef.id, identity.uid);

      for (const item of preparos) {
        transaction.update(item.ref, {
          estoqueAtual: item.estoqueAtual,
          updatedAt: serverTimestamp(),
        });
      }
      transaction.set(producaoRef, {
        ...registro,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      transaction.set(vendaRef, {
        ...venda,
        createdBy: identity.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    return { producaoId: producaoRef.id, vendaId: vendaRef.id };
  },

  async updateProducao(
    id: string,
    input: {
      data: string;
      quantidadeProduzida: number;
      precoVendaUnitario: number;
      clienteId?: string;
      clienteNome?: string;
      formaPagamento?: string;
      status?: string;
    }
  ): Promise<void> {
    const instance = getFirestoreInstance();
    validateDateISO(toText(input.data), 'Data da produção');
    const quantidadeProduzida = toNumber(input.quantidadeProduzida, 0);
    if (!(quantidadeProduzida > 0)) throw new Error('A quantidade produzida deve ser maior que zero.');
    const preco = Math.max(0, round2(toNumber(input.precoVendaUnitario, 0)));
    const clienteId = toText(input.clienteId);
    const clienteNome = (toText(input.clienteNome).trim() || 'Cliente avulso').slice(0, 100);
    const formaPagamento = toText(input.formaPagamento) || 'nao_informado';
    const productionRef = doc(instance, 'producoes', id);

    await runTransaction(instance, async (transaction) => {
      const productionSnap = await transaction.get(productionRef);
      if (!productionSnap.exists()) throw new Error('Este registro de produção não existe mais.');
      const productionData = productionSnap.data();
      const vendaId = toText(productionData.vendaId);
      let saleRef: any = null;
      let saleSnap: any = null;
      if (vendaId) {
        saleRef = doc(instance, 'vendas', vendaId);
        saleSnap = await transaction.get(saleRef);
        if (saleSnap.exists()) {
          const saleData = saleSnap.data();
          if (saleData.origem !== 'producao' || saleData.producaoId !== id) {
            throw new Error('A venda vinculada não pertence a esta produção e não pode ser atualizada.');
          }
        }
      }

      const custoReal = Math.max(0, toNumber(productionData.custoReal, 0));
      const custoUnitarioReal = quantidadeProduzida > 0 ? round2(custoReal / quantidadeProduzida) : 0;
      const status = toText(input.status) || toText(saleSnap?.exists() ? saleSnap.data().status : productionData.status) || 'pago';

      const productionUpdate: Record<string, any> = {
        data: toText(input.data),
        quantidadeProduzida,
        precoVendaUnitario: preco,
        custoUnitarioReal,
        clienteId,
        clienteNome,
        formaPagamento,
        status,
        updatedAt: serverTimestamp(),
      };
      if (!vendaId) {
        const newSaleRef = doc(collection(instance, 'vendas'));
        const newSale = buildVendaProducaoPayload(
          { ...productionData, ...productionUpdate, vendaId: newSaleRef.id },
          id,
          authIdentity().uid
        );
        transaction.update(productionRef, { ...productionUpdate, vendaId: newSaleRef.id });
        transaction.set(newSaleRef, {
          ...newSale,
          createdBy: authIdentity().uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return;
      }

      const mergedProduction = { ...productionData, ...productionUpdate, vendaId };
      const saleUpdate = buildVendaProducaoPayload(mergedProduction, id);
      delete saleUpdate.produtoId;
      delete saleUpdate.produtoNome;
      delete saleUpdate.origem;
      delete saleUpdate.producaoId;
      delete saleUpdate.createdBy;
      saleUpdate.updatedAt = serverTimestamp();

      transaction.update(productionRef, productionUpdate);
      if (saleSnap?.exists()) {
        transaction.update(saleRef, saleUpdate);
      } else {
        transaction.set(saleRef, {
          ...buildVendaProducaoPayload(mergedProduction, id, authIdentity().uid),
          createdBy: toText(productionData.createdBy) || authIdentity().uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });
  },

  async deleteProducao(id: string): Promise<void> {
    const instance = getFirestoreInstance();
    const productionRef = doc(instance, 'producoes', id);

    await runTransaction(instance, async (transaction) => {
      const productionSnap = await transaction.get(productionRef);
      if (!productionSnap.exists()) throw new Error('Este registro já foi removido.');
      const productionData = productionSnap.data();
      const consumptions = Array.isArray(productionData.insumos) ? productionData.insumos : [];
      if (consumptions.length === 0) {
        throw new Error('Este registro não contém os insumos consumidos; não é possível restaurar o estoque com segurança.');
      }
      const vendaId = toText(productionData.vendaId);
      let saleRef: any = null;
      let saleSnap: any = null;
      if (vendaId) {
        saleRef = doc(instance, 'vendas', vendaId);
        saleSnap = await transaction.get(saleRef);
      }

      const stockReads = new Map<string, { ref: any; disponivel: number; unidade?: string; nome?: string }>();
      for (const consumption of consumptions) {
        const insumoId = toText(consumption?.id);
        if (!insumoId || !stockReads.has(insumoId)) {
          if (!insumoId) throw new Error('O registro contém um insumo sem identificação; o estoque não foi alterado.');
          const ref = doc(instance, 'insumos', insumoId);
          const snap = await transaction.get(ref);
          if (!snap.exists()) {
            throw new Error(`O insumo "${consumption?.nome || insumoId}" não foi encontrado; o estoque não foi alterado.`);
          }
          const data = snap.data();
          stockReads.set(insumoId, {
            ref,
            disponivel: Number.isFinite(data.estoqueAtual) ? Number(data.estoqueAtual) : Number(data.quantidade) || 0,
            unidade: toText(data.unidade),
            nome: toText(data.nome),
          });
        }
      }

      const restored = new Map<string, number>();
      for (const consumption of consumptions) {
        const insumoId = toText(consumption?.id);
        const stock = stockReads.get(insumoId)!;
        const quantidade = toNumber(consumption?.quantidade, -1);
        if (quantidade < 0) throw new Error('O registro contém uma quantidade de insumo inválida; o estoque não foi alterado.');
        if (consumption?.unidade && stock.unidade && toText(consumption.unidade) !== stock.unidade) {
          throw new Error(`A unidade de "${stock.nome || insumoId}" mudou desde a produção; o estoque não foi alterado.`);
        }
        restored.set(insumoId, (restored.get(insumoId) ?? stock.disponivel) + quantidade);
      }

      restored.forEach((estoqueAtual, insumoId) => {
        const stock = stockReads.get(insumoId)!;
        transaction.update(stock.ref, { estoqueAtual, updatedAt: serverTimestamp() });
      });
      transaction.delete(productionRef);
      if (saleSnap?.exists() && saleSnap.data().producaoId === id) {
        transaction.delete(saleRef);
      }
    });
  },

  // Vendas
  subscribeVendas(callback: (vendas: VendaRecord[]) => void, onError?: (error: Error) => void): Unsubscribe {
    return subscribeCollection('vendas', mapVendaFromFirestore, byDateDesc('data'), callback, onError);
  },

  async createVenda(data: Record<string, any>): Promise<string> {
    const instance = getFirestoreInstance();
    const identity = authIdentity();
    const payload = buildVendaPayload(data);
    const docRef = await addDoc(collection(instance, 'vendas'), {
      ...payload,
      createdBy: identity.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  },

  async updateVenda(
    id: string,
    data: Record<string, any>,
    options: { productionLinked?: boolean; producaoId?: string } = {}
  ): Promise<void> {
    const instance = getFirestoreInstance();
    const saleRef = doc(instance, 'vendas', id);

    const basePayload = buildVendaPayload(data);
    if (!options.productionLinked) {
      await updateDoc(saleRef, {
        ...basePayload,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const producaoId = toText(options.producaoId);
    if (!producaoId) throw new Error('Venda vinculada à produção sem referência de produção.');
    const productionRef = doc(instance, 'producoes', producaoId);

    await runTransaction(instance, async (transaction) => {
      const saleSnap = await transaction.get(saleRef);
      const productionSnap = await transaction.get(productionRef);
      if (!saleSnap.exists()) throw new Error('A venda não existe mais.');
      if (!productionSnap.exists()) throw new Error('A produção vinculada não existe mais.');
      const saleData = saleSnap.data();
      const productionData = productionSnap.data();
      if (saleData.origem !== 'producao' || saleData.producaoId !== producaoId) {
        throw new Error('O vínculo entre a venda e a produção foi alterado. Atualize os dados e tente novamente.');
      }
      if (productionData.vendaId !== id) {
        throw new Error('O vínculo entre a venda e a produção foi alterado. Atualize os dados e tente novamente.');
      }

      const quantidade = toNumber(basePayload.quantidade, 0);
      const valorUnitario = Math.max(0, round2(toNumber(basePayload.valorUnitario, 0)));
      const valorTotal = Math.max(0, round2(quantidade * valorUnitario));
      const custoReal = Math.max(0, toNumber(productionData.custoReal, 0));
      const custoUnitarioReal = quantidade > 0 ? round2(custoReal / quantidade) : 0;
      const custoUnitarioVenda = quantidade > 0 ? round4(custoReal / quantidade) : 0;
      const custosInsumos = (Array.isArray(productionData.insumos) ? productionData.insumos : []).map((insumo: any) => ({
        nome: toText(insumo?.nome) || 'Insumo',
        custoUnitario: quantidade > 0 ? round4(toNumber(insumo?.custo, 0) / quantidade) : 0,
      }));

      const productionUpdate = {
        data: basePayload.data,
        quantidadeProduzida: quantidade,
        precoVendaUnitario: valorUnitario,
        custoUnitarioReal,
        clienteId: basePayload.clienteId,
        clienteNome: basePayload.clienteNome,
        formaPagamento: basePayload.formaPagamento,
        status: basePayload.status,
        updatedAt: serverTimestamp(),
      };
      const saleUpdate = {
        clienteId: basePayload.clienteId,
        clienteNome: basePayload.clienteNome,
        quantidade,
        valorUnitario,
        valorTotal,
        formaPagamento: basePayload.formaPagamento,
        data: basePayload.data,
        custoUnitario: custoUnitarioVenda,
        custosInsumos,
        status: basePayload.status,
        updatedAt: serverTimestamp(),
      };

      transaction.update(productionRef, productionUpdate);
      transaction.update(saleRef, saleUpdate);
    });
  },

  async deleteVenda(id: string): Promise<void> {
    const instance = getFirestoreInstance();
    await deleteDoc(doc(instance, 'vendas', id));
  },

  // Pedidos
  subscribePedidos(callback: (pedidos: PedidoRecord[]) => void, onError?: (error: Error) => void): Unsubscribe {
    return subscribeCollection(
      'pedidos',
      mapPedidoFromFirestore,
      (a, b) => String(a.dataEntrega || '').localeCompare(String(b.dataEntrega || '')),
      callback,
      onError
    );
  },

  async createPedido(data: Record<string, any>): Promise<string> {
    const instance = getFirestoreInstance();
    const identity = authIdentity();
    const clienteId = toText(data.clienteId).trim();
    const clienteNome = toText(data.clienteNome).trim();
    const produtoId = toText(data.produtoId).trim();
    const produtoNome = toText(data.produtoNome).trim();
    if (!clienteId) throw new Error('Selecione um cliente.');
    if (!clienteNome || clienteNome.length > 100) throw new Error('Nome do cliente inválido.');
    if (!produtoId) throw new Error('Selecione um produto.');
    if (!produtoNome || produtoNome.length > 100) throw new Error('Nome do produto inválido.');
    const quantidade = toNumber(data.quantidade, 0);
    if (!Number.isInteger(quantidade) || quantidade < 1) throw new Error('A quantidade deve ser um número inteiro maior que zero.');
    const dataEntrega = toText(data.dataEntrega);
    validateDateISO(dataEntrega, 'Data de entrega');
    const status = toText(data.status) || 'pendente';
    const observacoes = toText(data.observacoes).slice(0, 300);
    const docRef = await addDoc(collection(instance, 'pedidos'), {
      clienteId,
      clienteNome,
      produtoId,
      produtoNome,
      quantidade,
      dataEntrega,
      status,
      observacoes,
      createdBy: identity.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  },

  async updatePedidoStatus(id: string, status: string): Promise<void> {
    const instance = getFirestoreInstance();
    if (!['pendente', 'produzido', 'entregue', 'pago'].includes(status)) {
      throw new Error('Status de pedido inválido.');
    }
    await updateDoc(doc(instance, 'pedidos', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  },

  async deletePedido(id: string): Promise<void> {
    const instance = getFirestoreInstance();
    await deleteDoc(doc(instance, 'pedidos', id));
  },

  // Clientes
  subscribeClientes(callback: (clientes: ClienteRecord[]) => void, onError?: (error: Error) => void): Unsubscribe {
    return subscribeCollection(
      'clientes',
      mapClienteFromFirestore,
      (a, b) => a.nome.localeCompare(b.nome, 'pt-BR'),
      callback,
      onError
    );
  },

  async createCliente(data: Record<string, any>): Promise<string> {
    const instance = getFirestoreInstance();
    const identity = authIdentity();
    const nome = toText(data.nome).trim();
    if (!nome || nome.length > 100) throw new Error('O nome do cliente deve ter entre 1 e 100 caracteres.');
    const telefone = toText(data.telefone).trim();
    if (telefone.length < 8 || telefone.length > 30) {
      throw new Error('O telefone deve ter entre 8 e 30 caracteres.');
    }
    const docRef = await addDoc(collection(instance, 'clientes'), {
      nome,
      telefone,
      createdBy: identity.uid,
      createdByName: identity.name,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  },

  async deleteCliente(id: string): Promise<void> {
    const instance = getFirestoreInstance();
    await deleteDoc(doc(instance, 'clientes', id));
  },

  // Movimentações financeiras
  subscribeMovimentacoes(
    callback: (movimentacoes: MovimentacaoFinanceiraRecord[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe {
    return subscribeCollection(
      'movimentacoesFinanceiras',
      mapMovimentacaoFromFirestore,
      byDateDesc('data'),
      callback,
      onError
    );
  },

  async createMovimentacao(data: Record<string, any>): Promise<string> {
    const instance = getFirestoreInstance();
    const identity = authIdentity();
    const tipo = toText(data.tipo);
    if (tipo !== 'entrada' && tipo !== 'saida') throw new Error('Tipo de movimentação inválido.');
    const categoria = toText(data.categoria);
    const validas = tipo === 'entrada' ? ['outra_entrada'] : ['despesa_variavel', 'despesa_fixa', 'retirada'];
    if (!validas.includes(categoria)) throw new Error('Categoria incompatível com o tipo da movimentação.');
    const descricao = toText(data.descricao).trim();
    if (!descricao || descricao.length > 120) throw new Error('A descrição deve ter entre 1 e 120 caracteres.');
    const valor = round2(toNumber(data.valor, 0));
    if (!(valor > 0)) throw new Error('O valor deve ser maior que zero.');
    const dataMov = toText(data.data);
    validateDateISO(dataMov, 'Data da movimentação');
    const docRef = await addDoc(collection(instance, 'movimentacoesFinanceiras'), {
      tipo,
      categoria,
      descricao,
      valor,
      data: dataMov,
      createdBy: identity.uid,
      createdByName: identity.name,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  },

  async deleteMovimentacao(id: string): Promise<void> {
    const instance = getFirestoreInstance();
    await deleteDoc(doc(instance, 'movimentacoesFinanceiras', id));
  },

  // Despesas fixas
  subscribeDespesasFixas(callback: (despesas: DespesaFixaRecord[]) => void, onError?: (error: Error) => void): Unsubscribe {
    return subscribeCollection(
      'despesasFixas',
      mapDespesaFixaFromFirestore,
      (a, b) => a.nome.localeCompare(b.nome, 'pt-BR'),
      callback,
      onError
    );
  },

  async createDespesaFixa(data: Record<string, any>): Promise<string> {
    const instance = getFirestoreInstance();
    const identity = authIdentity();
    const nome = toText(data.nome).trim();
    if (!nome || nome.length > 100) throw new Error('O nome da despesa deve ter entre 1 e 100 caracteres.');
    const valorMensal = round2(toNumber(data.valorMensal, 0));
    if (!(valorMensal > 0)) throw new Error('O valor mensal deve ser maior que zero.');
    const diaVencimento = toNumber(data.diaVencimento, 1);
    if (!Number.isInteger(diaVencimento) || diaVencimento < 1 || diaVencimento > 31) {
      throw new Error('O dia de vencimento deve ser um inteiro entre 1 e 31.');
    }
    const docRef = await addDoc(collection(instance, 'despesasFixas'), {
      nome,
      valorMensal,
      diaVencimento,
      createdBy: identity.uid,
      createdByName: identity.name,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  },

  async deleteDespesaFixa(id: string): Promise<void> {
    const instance = getFirestoreInstance();
    await deleteDoc(doc(instance, 'despesasFixas', id));
  },
};

export default firestoreModules;
