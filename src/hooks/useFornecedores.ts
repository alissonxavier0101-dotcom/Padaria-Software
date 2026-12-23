import { useState, useEffect, useCallback, useRef } from 'react';
import { firestore } from '../services/firebase';

export interface Fornecedor {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  observation?: string;
  createdAt?: Date;
  updatedAt?: Date;
  raw?: Record<string, any>;
}

type FornecedorInput = Partial<Omit<Fornecedor, 'id' | 'createdAt' | 'updatedAt' | 'raw'>>;

interface UseFornecedoresReturn {
  fornecedores: Fornecedor[];
  loading: boolean;
  error: string | null;
  create: (data: FornecedorInput) => Promise<void>;
  createFornecedor: (data: FornecedorInput) => Promise<string>;
  update: (id: string, data: FornecedorInput) => Promise<void>;
  remove: (id: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const CONNECT_TIMEOUT_MS = 20000;

export function useFornecedores(): UseFornecedoresReturn {
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const unsubscribeRef = useRef<(() => void) | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  // Carregar fornecedores do Firestore em tempo real
  const subscribe = useCallback(() => {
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
          setError('Não foi possível carregar os fornecedores em 20s (veja o console).');
        }
        return false;
      });
    }, CONNECT_TIMEOUT_MS);

    unsubscribeRef.current = firestore.subscribeFornecedores(
      (data) => {
        clearTimers();
        setFornecedores(data as Fornecedor[]);
        setError(null);
        setLoading(false);
      },
      (err: Error) => {
        clearTimers();
        setError(err.message || 'Erro ao carregar fornecedores');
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

  const create = async (data: FornecedorInput) => {
    try {
      setError(null);
      await firestore.createFornecedor(data);
    } catch (e: any) {
      setError(e.message || 'Erro ao criar fornecedor');
      throw e;
    }
  };

  const createFornecedor = async (data: FornecedorInput): Promise<string> => {
    try {
      setError(null);
      const id = await firestore.createFornecedor(data);
      const nome = (data.name || '').trim();
      if (nome) {
        setFornecedores((prev) => {
          if (prev.some((f) => f.id === id)) return prev;
          return [...prev, { id, name: nome }].sort((a, b) =>
            a.name.localeCompare(b.name, 'pt-BR')
          );
        });
      }
      return id;
    } catch (e: any) {
      setError(e.message || 'Erro ao criar fornecedor');
      throw e;
    }
  };

  const update = async (id: string, data: FornecedorInput) => {
    try {
      setError(null);
      await firestore.updateFornecedor(id, data);
    } catch (e: any) {
      setError(e.message || 'Erro ao atualizar fornecedor');
      throw e;
    }
  };

  const remove = async (id: string) => {
    try {
      setError(null);
      await firestore.deleteFornecedor(id);
    } catch (e: any) {
      setError(e.message || 'Erro ao excluir fornecedor');
      throw e;
    }
  };

  const refresh = useCallback(async () => {
    subscribe();
  }, [subscribe]);

  return {
    fornecedores,
    loading,
    error,
    create,
    createFornecedor,
    update,
    remove,
    refresh,
  };
}
