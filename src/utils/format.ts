export const FORMA_PAGAMENTO_LABELS: Record<string, string> = {
  nao_informado: 'Não informado',
  pix: 'Pix',
  dinheiro: 'Dinheiro',
  cartao_credito: 'Cartão de crédito',
  cartao_debito: 'Cartão de débito',
  transferencia: 'Transferência',
};

export const FORMA_PAGAMENTO_OPTIONS = Object.entries(FORMA_PAGAMENTO_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export const STATUS_VENDA_LABELS: Record<string, string> = {
  pago: 'Pago',
  aguardando_pagamento: 'Aguardando pagamento',
  em_processo: 'Em processo',
  pronto: 'Pronto',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

export const STATUS_VENDA_OPTIONS = Object.entries(STATUS_VENDA_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export const STATUS_VENDA_COLORS: Record<string, string> = {
  pago: 'success',
  aguardando_pagamento: 'warning',
  em_processo: 'processing',
  pronto: 'cyan',
  entregue: 'blue',
  cancelado: 'default',
};

export const STATUS_PEDIDO_LABELS: Record<string, string> = {
  pendente: 'Pendente',
  produzido: 'Produzido',
  entregue: 'Entregue',
  pago: 'Pago',
};

export const STATUS_PEDIDO_OPTIONS = Object.entries(STATUS_PEDIDO_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export const STATUS_PEDIDO_COLORS: Record<string, string> = {
  pendente: 'warning',
  produzido: 'processing',
  entregue: 'blue',
  pago: 'success',
};

export const CATEGORIA_FINANCEIRA_LABELS: Record<string, string> = {
  venda: 'Venda registrada',
  outra_entrada: 'Outra entrada',
  despesa_variavel: 'Despesa operacional',
  despesa_fixa: 'Pagamento de despesa fixa',
  retirada: 'Retirada',
};

export const CATEGORIAS_ENTRADA_OPTIONS = [{ value: 'outra_entrada', label: 'Outra entrada' }];

export const CATEGORIAS_SAIDA_OPTIONS = [
  { value: 'despesa_variavel', label: 'Despesa operacional' },
  { value: 'despesa_fixa', label: 'Pagamento de despesa fixa' },
  { value: 'retirada', label: 'Retirada' },
];

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function round4(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

export function todayISO(base: Date = new Date()): string {
  return new Date(base.getTime() - base.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

/**
 * Converte um valor Dayjs do DatePicker para YYYY-MM-DD com segurança.
 * Retorna string vazia para valores ausentes ou datas inválidas.
 */
export function dayjsParaISO(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const candidate = value as { isValid?: () => boolean; format?: (fmt: string) => string };
  if (typeof candidate.isValid !== 'function' || !candidate.isValid()) return '';
  if (typeof candidate.format !== 'function') return '';
  const formatted = candidate.format('YYYY-MM-DD');
  return typeof formatted === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(formatted) ? formatted : '';
}

export function formatDateBR(value?: string | Date | null): string {
  if (!value) return '—';
  if (typeof value === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (match) {
      const [, y, m, d] = match;
      return new Date(Number(y), Number(m) - 1, Number(d)).toLocaleDateString('pt-BR');
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString('pt-BR');
  }
  if (Number.isNaN(value.getTime())) return '—';
  return value.toLocaleDateString('pt-BR');
}

export function formatDateTimeBR(value?: Date | null): string {
  if (!value || Number.isNaN(value.getTime())) return '—';
  return value.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatQuantity(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Number.isInteger(value)
    ? value.toLocaleString('pt-BR')
    : value.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
}

export function digitsOnly(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '');
}

export function maskPhone(value: unknown): string {
  const digits = digitsOnly(value).slice(0, 11);
  if (!digits) return '';
  const ddd = digits.slice(0, 2);
  const rest = digits.slice(2);
  if (!ddd) return '';
  if (rest.length <= 5) return `(${ddd}) ${rest}`;
  if (rest.length <= 8) return `(${ddd}) ${rest.slice(0, 4)}-${rest.slice(4)}`;
  return `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`;
}

export function whatsappLink(nome: string, telefone: string): string {
  const digits = digitsOnly(telefone);
  const withCountry = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  if (withCountry.length < 12 || withCountry.length > 13) return '';
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(`Olá, ${nome}! Aqui é da padaria.`)}`;
}

export function toDateSafe(value: unknown): Date | undefined {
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
