import { useState, useEffect, useCallback, useRef } from 'react';
import {
  firestoreModules,
  type ReceitaRecord,
  type GrupoReceitaRecord,
  type CategoriaReceitaRecord,
  type ProducaoRecord,
  type VendaRecord,
  type PedidoRecord,
  type ClienteRecord,
  type MovimentacaoFinanceiraRecord,
  type DespesaFixaRecord,
} from '../services/firestoreModules';

type SubscribeFn<T> = (
  callback: (items: T[]) => void,
  onError?: (error: Error) => void
) => () => void;

const CONNECT_TIMEOUT_MS = 20000;

function useLiveCollection<T>(label: string, subscribe: SubscribeFn<T>) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const unsubscribeRef = useRef<(() => void) | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const connect = useCallback(() => {
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }
    clearTimer();
    setLoading(true);
    setError(null);

    timeoutRef.current = setTimeout(() => {
      setLoading((current) => {
        if (current) setError(`Não foi possível carregar ${label} em 20s. Verifique a conexão e as regras.`);
        return false;
      });
    }, CONNECT_TIMEOUT_MS);

    unsubscribeRef.current = subscribe(
      (items) => {
        clearTimer();
        setData(items);
        setError(null);
        setLoading(false);
      },
      (err: Error) => {
        clearTimer();
        setError(err?.message || `Erro ao carregar ${label}`);
        setLoading(false);
      }
    );
  }, [label, subscribe, clearTimer]);

  useEffect(() => {
    connect();
    return () => {
      clearTimer();
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
    };
  }, [connect, clearTimer]);

  return { data, loading, error, refresh: connect };
}

export function useReceitas() {
  return useLiveCollection<ReceitaRecord>('as receitas', firestoreModules.subscribeReceitas);
}

export function useGruposReceita() {
  return useLiveCollection<GrupoReceitaRecord>('os grupos de ingredientes', firestoreModules.subscribeGruposReceita);
}

export function useCategoriasReceita() {
  return useLiveCollection<CategoriaReceitaRecord>('as categorias de receita', firestoreModules.subscribeCategoriasReceita);
}

export function useProducoes() {
  return useLiveCollection<ProducaoRecord>('as produções', firestoreModules.subscribeProducoes);
}

export function useVendas() {
  return useLiveCollection<VendaRecord>('as vendas', firestoreModules.subscribeVendas);
}

export function usePedidos() {
  return useLiveCollection<PedidoRecord>('as encomendas', firestoreModules.subscribePedidos);
}

export function useClientes() {
  return useLiveCollection<ClienteRecord>('os clientes', firestoreModules.subscribeClientes);
}

export function useMovimentacoesFinanceiras() {
  return useLiveCollection<MovimentacaoFinanceiraRecord>(
    'as movimentações financeiras',
    firestoreModules.subscribeMovimentacoes
  );
}

export function useDespesasFixas() {
  return useLiveCollection<DespesaFixaRecord>('as despesas fixas', firestoreModules.subscribeDespesasFixas);
}
