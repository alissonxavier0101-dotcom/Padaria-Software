import { useState, useEffect, useCallback, useRef } from 'react';
import { firestore, InsumoRecord } from '../services/firebase';

// Tipo baseado no schema normalizado do Firestore (português -> inglês)
export type Insumo = InsumoRecord;

type InsumoInput = Partial<Omit<Insumo, 'id' | 'createdAt' | 'updatedAt' | 'raw'>>;

interface UseInsumosReturn {
  insumos: Insumo[];
  loading: boolean;
  error: string | null;
  create: (data: InsumoInput) => Promise<void>;
  update: (id: string, data: InsumoInput) => Promise<void>;
  remove: (id: string) => Promise<void>;
  toggleForm: (visible?: boolean) => void;
  formVisible: boolean;
  refresh: () => Promise<void>;
}

const CONNECT_TIMEOUT_MS = 20000;

export function useInsumos(): UseInsumosReturn {
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formVisible, setFormVisible] = useState(false);

  const unsubscribeRef = useRef<(() => void) | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  // Carregar insumos do Firestore em tempo real
  const subscribe = useCallback(() => {
    // Limpar listener anterior, se existir
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }
    clearTimers();

    setLoading(true);
    setError(null);

    timeoutRef.current = setTimeout(() => {
      setLoading((current) => {
        if (current) {
          setError(
            'Não foi possível conectar ao Firestore em 20s. Verifique a internet, as regras de segurança e o banco configurado (veja o console).'
          );
        }
        return false;
      });
    }, CONNECT_TIMEOUT_MS);

    unsubscribeRef.current = firestore.subscribeInsumos(
      (data) => {
        clearTimers();
        setInsumos(data);
        setError(null);
        setLoading(false);
      },
      (err: Error) => {
        clearTimers();
        setError(err.message || 'Erro ao carregar insumos');
        setLoading(false);
      }
    );
  }, [clearTimers]);

  useEffect(() => {
    subscribe();

    return () => {
      clearTimers();
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
    };
  }, [subscribe, clearTimers]);

  const create = async (data: InsumoInput) => {
    try {
      setError(null);
      await firestore.createInsumo(data);
      // O listener em tempo real atualizará automaticamente
    } catch (e: any) {
      setError(e.message || 'Erro ao criar insumo');
      throw e;
    }
  };

  const update = async (id: string, data: InsumoInput) => {
    try {
      setError(null);
      await firestore.updateInsumo(id, data);
      // O listener em tempo real atualizará automaticamente
    } catch (e: any) {
      setError(e.message || 'Erro ao atualizar insumo');
      throw e;
    }
  };

  const remove = async (id: string) => {
    try {
      setError(null);
      await firestore.deleteInsumo(id);
      // O listener em tempo real atualizará automaticamente
    } catch (e: any) {
      setError(e.message || 'Erro ao excluir insumo');
      throw e;
    }
  };

  const toggleForm = useCallback((visible?: boolean) => {
    setFormVisible((v) => (visible !== undefined ? visible : !v));
  }, []);

  const refresh = useCallback(async () => {
    subscribe();
  }, [subscribe]);

  return {
    insumos,
    loading,
    error,
    create,
    update,
    remove,
    toggleForm,
    formVisible,
    refresh,
  };
}
