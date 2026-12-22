/**
 * Componente de busca offline da documentação do React
 */

import React, { useState, useMemo, useEffect } from 'react';
import { 
  SearchOutlined, 
  LoadingOutlined, 
  BookOutlined,
  LinkOutlined,
  CopyOutlined,
  CloseOutlined,
  DownOutlined,
  RightOutlined
} from '@ant-design/icons';
import { 
  Input, 
  Card, 
  List, 
  Typography, 
  Divider, 
  Tag, 
  Collapse,
  Button,
  message,
  Empty,
  Space
} from 'antd';
import Highlighter from 'react-highlight-words';
import { useReactDocsSearch, ReactDoc, SearchResult } from './useReactDocsSearch';

const { Text, Paragraph } = Typography;

interface SearchResultItemProps {
  result: SearchResult;
  query: string;
}

const SearchResultItem: React.FC<SearchResultItemProps> = ({ result, query }) => {
  const [expanded, setExpanded] = useState(false);
  const { doc } = result;
  
  // Extrai trechos relevantes (snippets) ao redor dos matches
  const getSnippets = (content: string, query: string, maxSnippets = 3): string[] => {
    const sentences = content.split(/[.!?]\s+/);
    const queryWords = query.toLowerCase().split(/\s+/).filter(w => w.length > 1);
    
    const scored = sentences.map(sentence => {
      const lower = sentence.toLowerCase();
      let score = 0;
      queryWords.forEach(word => {
        if (lower.includes(word)) score++;
      });
      return { sentence: sentence.trim(), score };
    });
    
    return scored
      .filter(s => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxSnippets)
      .map(s => s.sentence + (s.sentence.endsWith('.') ? '' : '...'));
  };

  const snippets = useMemo(() => getSnippets(doc.content, query), [doc.content, query]);
  const displayTitle = doc.title.replace(/^#{1,6}\s*/, '');

  return (
    <Card
      size="small"
      style={{ marginBottom: 12 }}
      variant="outlined"
      hoverable
      className="react-doc-result"
    >
      <Card.Meta
        title={
          <Space wrap size={[6, 4]}>
            <Text strong style={{ fontSize: 16, wordBreak: 'break-word' }}>{displayTitle}</Text>
            <Tag color="blue">{doc.section}</Tag>
          </Space>
        }
        description={
          <Space direction="vertical" style={{ width: '100%' }}>
            <Divider />
            {snippets.map((snippet, i) => (
              <Paragraph key={i} ellipsis={{ rows: 2 }} style={{ margin: 0 }}>
                <Highlighter
                  searchWords={query.split(/\s+/).filter(w => w.length > 1)}
                  autoEscape
                  textToHighlight={snippet}
                  highlightClassName="search-highlight"
                />
              </Paragraph>
            ))}
            <Divider />
            <Space wrap size={[4, 4]} style={{ width: '100%' }}>
              <Button
                type="link"
                size="small"
                icon={<LinkOutlined />}
                onClick={() => window.open(doc.url, '_blank', 'noopener,noreferrer')}
              >
                Ver no react.dev
              </Button>
              <Button
                type="link"
                size="small"
                icon={<CopyOutlined />}
                onClick={() => {
                  navigator.clipboard.writeText(`${doc.title}\n\n${doc.url}`);
                  message.success('Link copiado!');
                }}
              >
                Copiar link
              </Button>
            </Space>
          </Space>
        }
      />
      
      {doc.headings.length > 1 && (
        <Collapse
          defaultActiveKey={expanded ? ['headings'] : []}
          onChange={(key) => setExpanded(key.length > 0)}
          bordered={false}
          ghost
        >
          <Collapse.Panel header="📑 Tópicos desta página" key="headings">
            <List
              itemLayout="vertical"
              dataSource={doc.headings.slice(1)}
              renderItem={(heading) => (
                <List.Item>
                  <Text 
                    style={{ 
                      paddingLeft: Math.min(heading.level * 12, 36),
                      fontSize: 13,
                      color: heading.level === 2 ? 'var(--ant-text)' : 'var(--ant-text-secondary)'
                    }}
                  >
                    {heading.text}
                  </Text>
                </List.Item>
              )}
            />
          </Collapse.Panel>
        </Collapse>
      )}
    </Card>
  );
};

export const ReactDocsSearch: React.FC = () => {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedResult, setSelectedResult] = useState<SearchResult | null>(null);
  
  const { search, isLoading, error, stats } = useReactDocsSearch();

  // Debounce da busca
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  const results = useMemo(() => {
    if (!debouncedQuery.trim()) return [];
    return search(debouncedQuery, 15);
  }, [debouncedQuery, search]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    setSelectedResult(null);
  };

  const handleClear = () => {
    setQuery('');
    setDebouncedQuery('');
    setSelectedResult(null);
  };

  if (isLoading) {
    return (
      <Card style={{ padding: 48, textAlign: 'center' }}>
        <LoadingOutlined style={{ fontSize: 32, color: '#1890ff' }} spin />
        <Text type="secondary" style={{ display: 'block', marginTop: 16 }}>
          Carregando índice de busca offline...
        </Text>
      </Card>
    );
  }

  if (error) {
    return (
      <Card style={{ padding: 24, borderColor: '#ff4d4f' }}>
        <Text strong style={{ color: '#ff4d4f' }}>Erro ao carregar índice:</Text>
        <Paragraph>{error}</Paragraph>
        <Text type="secondary" style={{ fontSize: 12 }}>
          Execute <code>npx tsx src/docs-react/build-search-index.ts</code> para gerar o índice.
        </Text>
      </Card>
    );
  }

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <Typography.Title
          level={3}
          className="page-header-title"
          style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 0 }}
        >
          <BookOutlined style={{ color: '#61dafb' }} />
          Documentação React Offline
        </Typography.Title>
        <Text type="secondary">
          Busca full-text em {stats?.totalDocs || 0} páginas da documentação oficial do React
          {stats && <Text> • Atualizado em {new Date(stats.lastUpdated).toLocaleDateString('pt-BR')}</Text>}
        </Text>
      </div>

      {/* Search Input */}
      <Card style={{ marginBottom: 24 }}>
        <Input
          prefix={<SearchOutlined />}
          suffix={
            query ? (
              <CloseOutlined 
                onClick={handleClear} 
                style={{ cursor: 'pointer', color: '#999' }}
              />
            ) : null
          }
          placeholder="Digite para buscar... (ex: useEffect, hooks, server components, TypeScript)"
          value={query}
          onChange={handleSearchChange}
          size="large"
          style={{ width: '100%' }}
          onPressEnter={() => setDebouncedQuery(query)}
        />
      </Card>

      {/* Results */}
      {debouncedQuery && (
        <>
          <div style={{ marginBottom: 12, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <Text type="secondary">
              {results.length} resultado{results.length !== 1 ? 's' : ''} para <strong>"{debouncedQuery}"</strong>
            </Text>
            {results.length > 0 && (
              <Tag color="green">Offline</Tag>
            )}
          </div>

          {results.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Nenhum resultado encontrado"
              style={{ marginTop: 32 }}
            >
              <Text type="secondary">
                Tente termos mais genéricos ou verifique a ortografia.
              </Text>
            </Empty>
          ) : (
            <List
              itemLayout="vertical"
              dataSource={results}
              renderItem={(result) => (
                <List.Item style={{ padding: 0 }}>
                  <SearchResultItem result={result} query={debouncedQuery} />
                </List.Item>
              )}
              pagination={false}
            />
          )}
        </>
      )}

      {/* Help text when no query */}
      {!debouncedQuery && (
        <Card type="inner" style={{ marginTop: 24 }}>
          <Typography.Title level={5}>💡 Dicas de busca</Typography.Title>
          <List
            itemLayout="horizontal"
            dataSource={[
              'Hooks: <code>useState</code>, <code>useEffect</code>, <code>useContext</code>, <code>useReducer</code>...',
              'Componentes: <code>Suspense</code>, <code>Fragment</code>, <code>StrictMode</code>...',
              'APIs: <code>createRoot</code>, <code>createElement</code>, <code>lazy</code>, <code>memo</code>...',
              'Conceitos: <code>Server Components</code>, <code>TypeScript</code>, <code>Testing</code>, <code>Performance</code>...',
              'Domínio: <code>forms</code>, <code>refs</code>, <code>state</code>, <code>effects</code>, <code>context</code>...'
            ]}
            renderItem={(tip) => (
              <List.Item>
                <List.Item.Meta description={<Text type="secondary" style={{ fontSize: 12 }}>{tip}</Text>} />
              </List.Item>
            )}
          />
        </Card>
      )}
    </div>
  );
};

export default ReactDocsSearch;