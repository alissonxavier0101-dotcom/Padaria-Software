import type { InsumoRecord } from '../services/firebase';
import type { ReceitaItemRecord, ReceitaRecord } from '../services/firestoreModules';
import {
  convertStockQuantity,
  type RecipeStockRecord,
  type StockRecord,
  type StockUnit,
} from './inventory';
import {
  calcularCustoItemReceita,
  type RecipeUnitConversions,
  type UnitType,
} from './costCalculator';

export function insumoConversoes(insumo: InsumoRecord): RecipeUnitConversions | undefined {
  const hasConversions = Boolean(
    insumo.conversionBaseUnit ||
      (insumo.conversionXicara && insumo.conversionXicara > 0) ||
      (insumo.conversionColherSopa && insumo.conversionColherSopa > 0) ||
      (insumo.conversionColherCha && insumo.conversionColherCha > 0) ||
      (insumo.conversionUn && insumo.conversionUn > 0)
  );
  if (!hasConversions) return undefined;
  const conversoes: RecipeUnitConversions = {
    baseUnit: insumo.conversionBaseUnit || (insumo.unit === 'L' ? 'ml' : 'g'),
  };
  if (insumo.conversionXicara && insumo.conversionXicara > 0) conversoes.xicara = insumo.conversionXicara;
  if (insumo.conversionColherSopa && insumo.conversionColherSopa > 0) conversoes.colher_sopa = insumo.conversionColherSopa;
  if (insumo.conversionColherCha && insumo.conversionColherCha > 0) conversoes.colher_cha = insumo.conversionColherCha;
  if (insumo.conversionUn && insumo.conversionUn > 0) conversoes.un = insumo.conversionUn;
  return conversoes;
}

export function insumoToStockRecord(insumo: InsumoRecord): StockRecord {
  return {
    id: insumo.id,
    nome: insumo.name,
    unidade: insumo.unit as StockUnit,
    quantidade: insumo.packageQty,
    preco: insumo.price,
    custoUnitario: insumo.unitCost,
    estoqueAtual: insumo.stock,
    estoqueMinimo: insumo.minStock,
    conversoes: insumoConversoes(insumo),
  };
}

export function normalizeYieldUnit(unit: string): StockUnit {
  const value = String(unit || '').trim().toLocaleLowerCase('pt-BR');
  if (value === 'kg' || value.includes('quilo')) return 'kg';
  if (value === 'g' || value.includes('grama')) return 'g';
  if (value === 'l' || value === 'litro' || value === 'litros') return 'L';
  if (value === 'ml' || value.includes('mililitro')) return 'ml';
  return 'un';
}

export function receitaToStockRecord(receita: ReceitaRecord): RecipeStockRecord {
  return {
    id: receita.id,
    nome: receita.nome,
    rendimento: receita.rendimento,
    unidadesVendaveis: receita.unidadesVendaveis,
    unidadesPerdidas: receita.unidadesPerdidas,
    rendimentoUnidade: receita.rendimentoUnidade,
    itens: receita.itens.map((item) => ({
      insumoId: item.insumoId ?? null,
      sourceType: item.sourceType,
      receitaId: item.receitaId,
      insumoNome: item.insumoNome ?? item.insumoNome, // Nome do insumo para mensagens de erro
      quantidadeUsada: item.quantidadeUsada,
      unidadeUsada: item.unidadeUsada,
      conversoes: (item.conversoes as RecipeUnitConversions | null | undefined) ?? null,
    })),
  };
}

export function getUnitOptionsForInsumo(insumo: InsumoRecord): string[] {
  const options: string[] = [];
  if (insumo.unit === 'kg') options.push('kg', 'g');
  else if (insumo.unit === 'L') options.push('L', 'ml');
  else options.push(insumo.unit);

  const conversoes = insumoConversoes(insumo);
  if (insumo.unit === 'un' && insumo.conversionBaseUnit) {
    options.push(insumo.conversionBaseUnit);
  }
  if (conversoes?.xicara) options.push('xicara');
  if (conversoes?.colher_sopa) options.push('colher_sopa');
  if (conversoes?.colher_cha) options.push('colher_cha');
  return [...new Set(options)];
}

export function getUnitOptionsForReceita(receita: ReceitaRecord): string[] {
  const base = normalizeYieldUnit(receita.rendimentoUnidade);
  if (base === 'kg') return ['kg', 'g'];
  if (base === 'g') return ['g', 'kg'];
  if (base === 'L') return ['L', 'ml'];
  if (base === 'ml') return ['ml', 'L'];
  return ['un'];
}

export function calcularCustoItemInsumo(
  insumo: InsumoRecord,
  quantidade: number,
  unidadeUsada: string
): number {
  return calcularCustoItemReceita(
    insumo.unitCost,
    insumo.unit as UnitType,
    quantidade,
    unidadeUsada as UnitType,
    insumoConversoes(insumo)
  );
}

export function calcularCustoItemReceitaBase(
  receita: ReceitaRecord,
  quantidade: number,
  unidadeUsada: string
): number {
  try {
    const alvo = normalizeYieldUnit(receita.rendimentoUnidade);
    const quantidadeConvertida = convertStockQuantity(quantidade, unidadeUsada, alvo);
    return Math.round(receita.custoUnitario * quantidadeConvertida * 10000) / 10000;
  } catch {
    return 0;
  }
}

export function criarItemReceitaDeInsumo(
  insumo: InsumoRecord,
  quantidade: number,
  unidadeUsada: string,
  grupoId?: string | null
): ReceitaItemRecord {
  const conversoes = insumoConversoes(insumo);
  return {
    insumoId: insumo.id,
    ofertaInsumoId: insumo.id,
    sourceType: 'insumo',
    insumoNome: insumo.name,
    categoria: insumo.category,
    quantidadeUsada: quantidade,
    unidadeUsada,
    custoUnitarioBase: insumo.unitCost,
    unidadeBase: insumo.unit,
    conversoes: conversoes ?? {},
    custoItem: calcularCustoItemInsumo(insumo, quantidade, unidadeUsada),
    grupoId: grupoId ?? null,
  };
}

export function criarItemReceitaDeReceita(
  receita: ReceitaRecord,
  quantidade: number,
  unidadeUsada: string,
  grupoId?: string | null
): ReceitaItemRecord {
  return {
    insumoId: null,
    ofertaInsumoId: null,
    sourceType: 'receita',
    receitaId: receita.id,
    insumoNome: receita.nome,
    categoria: 'ingrediente',
    quantidadeUsada: quantidade,
    unidadeUsada,
    custoUnitarioBase: receita.custoUnitario,
    unidadeBase: normalizeYieldUnit(receita.rendimentoUnidade),
    conversoes: {},
    custoItem: calcularCustoItemReceitaBase(receita, quantidade, unidadeUsada),
    grupoId: grupoId ?? null,
  };
}

export function recalcularItem(
  item: ReceitaItemRecord,
  insumos: InsumoRecord[],
  receitas: ReceitaRecord[]
): ReceitaItemRecord {
  if (item.sourceType === 'receita' || item.receitaId) {
    const base = receitas.find((r) => r.id === item.receitaId);
    if (!base) return item;
    return {
      ...item,
      insumoNome: item.insumoNome || base.nome,
      custoUnitarioBase: base.custoUnitario,
      custoItem: calcularCustoItemReceitaBase(base, item.quantidadeUsada, item.unidadeUsada),
    };
  }
  const insumo = insumos.find((i) => i.id === item.insumoId);
  if (!insumo) return item;
  const conversoes = (item.conversoes && typeof item.conversoes === 'object'
    ? item.conversoes
    : insumoConversoes(insumo)) as RecipeUnitConversions | undefined;
  return {
    ...item,
    insumoNome: insumo.name || item.insumoNome,
    categoria: insumo.category || item.categoria,
    custoUnitarioBase: insumo.unitCost,
    unidadeBase: insumo.unit,
    conversoes: conversoes ?? {},
    custoItem: calcularCustoItemReceita(
      insumo.unitCost,
      insumo.unit as UnitType,
      item.quantidadeUsada,
      item.unidadeUsada as UnitType,
      conversoes
    ),
  };
}

export function obterCustosInsumosProduto(receita?: ReceitaRecord | null) {
  if (!receita) return [];
  const rendimento = Math.max(Number(receita.rendimento) || 1, 1);
  return receita.itens
    .map((item) => ({
      nome: String(item.insumoNome || 'Insumo'),
      custoUnitario: Math.max(Number(item.custoItem || 0) / rendimento, 0),
    }))
    .filter((item) => item.custoUnitario > 0);
}
