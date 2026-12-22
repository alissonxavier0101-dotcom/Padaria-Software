/**
 * Hook para busca offline na documentação do React
 * Usa FlexSearch para busca full-text rápida no cliente
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import FlexSearch from 'flexsearch';

// Tipos baseados no índice gerado
export interface ReactDocHeading {
  level: number;
  text: string;
  id: string;
}

export interface ReactDoc {
  id: string;
  title: string;
  section: string;
  content: string;
  url: string;
  headings: ReactDocHeading[];
  [key: string]: any; // Para compatibilidade com FlexSearch
}

export interface SearchIndex {
  version: string;
  generatedAt: string;
  docs: ReactDoc[];
}

export interface SearchResult {
  doc: ReactDoc;
  score: number;
  matches: string[];
}

interface UseReactDocsSearchReturn {
  search: (query: string, limit?: number) => SearchResult[];
  isLoading: boolean;
  error: string | null;
  stats: { totalDocs: number; lastUpdated: string } | null;
}

/**
 * Hook principal para busca na documentação do React
 */
export function useReactDocsSearch(): UseReactDocsSearchReturn {
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const searchIndexRef = useRef<any>(null);

  // Carrega o índice na primeira renderização
  useEffect(() => {
    let mounted = true;

    async function loadIndex() {
      try {
        setIsLoading(true);
        
        // Tenta carregar do arquivo gerado localmente
        const response = await fetch('/docs-react/generated/search-index.json');
        
        if (!response.ok) {
          throw new Error(`Falha ao carregar índice: ${response.status}`);
        }
        
        const data: SearchIndex = await response.json();
        
        if (!mounted) return;
        
        setIndex(data);
        setError(null);
        
        // Inicializa FlexSearch
        const flexIndex = new FlexSearch.Document({
          document: {
            id: 'id',
            index: ['title', 'content', 'section'],
            store: ['title', 'section', 'url', 'headings']
          },
          tokenize: 'forward',
          resolution: 9
        });
        
        // Adiciona todos os documentos
        data.docs.forEach(doc => {
          flexIndex.add(doc);
        });
        
        searchIndexRef.current = flexIndex;
        
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Erro desconhecido');
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    loadIndex();

    return () => {
      mounted = false;
    };
  }, []);

  // Função de busca
  const search = useCallback((query: string, limit = 10): SearchResult[] => {
    if (!searchIndexRef.current || !query.trim()) {
      return [];
    }

    const results = searchIndexRef.current.search(query, {
      limit,
      enrich: true,
      suggest: true
    });

    // FlexSearch retorna array de resultados enriquecidos
    return (results as any[]).map(r => ({
      doc: r.doc as ReactDoc,
      score: r.score || 0,
      matches: r.matches || []
    }));
  }, []);

  const stats = index ? {
    totalDocs: index.docs.length,
    lastUpdated: index.generatedAt
  } : null;

  return {
    search,
    isLoading,
    error,
    stats
  };
}

/**
 * Hook para buscar seções únicas (para filtros)
 */
export function useReactDocSections(): string[] {
  const { stats } = useReactDocsSearch();
  // Não temos acesso direto ao index aqui, mas podemos expor via contexto se necessário
  return [];
}