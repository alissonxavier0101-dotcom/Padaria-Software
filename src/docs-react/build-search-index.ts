/**
 * Script para baixar a documentação do React (via CtxDocs) e gerar índice de busca offline
 * Execute com: npx tsx src/docs-react/build-search-index.ts
 */

import { fetch } from 'undici';
import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = resolve(__dirname, 'generated');
const MARKDOWN_PATH = resolve(OUTPUT_DIR, 'react-docs.md');
const INDEX_PATH = resolve(OUTPUT_DIR, 'search-index.json');

// URL do markdown consolidado do CtxDocs (atualizado out/2026)
const CTXDOCS_URL = 'https://ctxdocs.com/api/download/cmpppyhgf0000snpx94ipef1a';

interface SearchDoc {
  id: string;
  title: string;
  section: string;
  content: string;
  url: string;
  headings: { level: number; text: string; id: string }[];
}

interface SearchIndex {
  version: string;
  generatedAt: string;
  docs: SearchDoc[];
}

/**
 * Baixa o markdown da documentação do React
 */
async function downloadReactDocs(): Promise<string> {
  console.log('📥 Baixando documentação do React do CtxDocs...');
  
  const response = await fetch(CTXDOCS_URL, {
    headers: {
      'User-Agent': 'Padaria-Software/1.0 (offline-docs-builder)'
    }
  });
  
  if (!response.ok) {
    throw new Error(`Falha ao baixar: ${response.status} ${response.statusText}`);
  }
  
  const markdown = await response.text();
  console.log(`✅ Baixado: ${(markdown.length / 1024 / 1024).toFixed(2)} MB`);
  return markdown;
}

/**
 * Limpa texto removendo artefatos do markdown
 */
function cleanText(text: string): string {
  return text
    // Remove links markdown [texto](url) -> texto
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Remove "Link for this heading" e similar
    .replace(/Link for this heading/gi, '')
    // Remove caracteres de anchor
    .replace(/[#*_`~\[\]]/g, '')
    // Normaliza espaços
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extrai seção principal baseada no título
 */
function extractSection(title: string, headings: { level: number; text: string }[]): string {
  // Procura heading nível 1 anterior
  for (let i = headings.length - 1; i >= 0; i--) {
    if (headings[i].level === 1) {
      return cleanText(headings[i].text);
    }
  }
  // Fallback: primeira palavra significativa do título
  const words = title.split(/\s+/).filter(w => w.length > 2);
  return words[0] || 'General';
}

/**
 * Parseia o markdown e extrai documentos estruturados para busca
 */
function parseMarkdownToDocs(markdown: string): SearchDoc[] {
  console.log('🔍 Parseando markdown...');
  
  const docs: SearchDoc[] = [];
  let currentDoc: Partial<SearchDoc> | null = null;
  let currentContent: string[] = [];
  let allHeadings: { level: number; text: string }[] = [];
  let inCodeBlock = false;
  
  const lines = markdown.split('\n');
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    
    // Detecta blocos de código
    if (trimmed.startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    
    // Detecta headings (# ## ### ####)
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch && !inCodeBlock) {
      const level = headingMatch[1].length;
      const rawTitle = headingMatch[2];
      const title = cleanText(rawTitle);
      
      // Pula headings muito curtos ou que são apenas "Link for this heading"
      if (title.length < 3 || title.toLowerCase().includes('link for this heading')) {
        continue;
      }
      
      const id = title.toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/\s+/g, '-')
        .substring(0, 80);
      
      // Se é heading nível 1-2, inicia novo documento
      if (level <= 2) {
        // Salva documento anterior
        if (currentDoc && currentContent.join('\n').trim().length > 100) {
          const section = extractSection(currentDoc.title || '', allHeadings);
          docs.push({
            ...currentDoc,
            section,
            content: currentContent.join('\n').trim(),
            headings: currentDoc.headings || []
          } as SearchDoc);
        }
        
        allHeadings.push({ level, text: title });
        
        currentDoc = {
          id: `doc-${docs.length}`,
          title,
          section: '', // Será preenchido ao salvar
          url: `https://react.dev/${title.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '')}`,
          content: '',
          headings: [{ level, text: title, id }]
        };
        currentContent = [];
      } 
      // Sub-headings vão para o documento atual
      else if (currentDoc) {
        allHeadings.push({ level, text: title });
        currentDoc.headings?.push({ level, text: title, id });
      }
      continue;
    }
    
    // Acumula conteúdo (ignora linhas vazias e apenas símbolos)
    if (currentDoc && trimmed.length > 0 && !trimmed.match(/^[\s\-\*\+]+$/)) {
      currentContent.push(line);
    }
  }
  
  // Salva último documento
  if (currentDoc && currentContent.join('\n').trim().length > 100) {
    const section = extractSection(currentDoc.title || '', allHeadings);
    docs.push({
      ...currentDoc,
      section,
      content: currentContent.join('\n').trim(),
      headings: currentDoc.headings || []
    } as SearchDoc);
  }
  
  // Filtra documentos muito pequenos
  const filtered = docs.filter(d => d.content.length > 150);
  console.log(`📄 Extraídos ${filtered.length} documentos válidos (de ${docs.length} totais)`);
  
  return filtered;
}

/**
 * Gera o índice de busca JSON
 */
function generateSearchIndex(docs: SearchDoc[]): SearchIndex {
  return {
    version: '1.0.0',
    generatedAt: new Date().toISOString(),
    docs
  };
}

/**
 * Função principal
 */
async function main() {
  try {
    // Cria diretório de saída
    if (!existsSync(OUTPUT_DIR)) {
      mkdirSync(OUTPUT_DIR, { recursive: true });
    }
    
    // Baixa markdown
    const markdown = await downloadReactDocs();
    
    // Salva markdown bruto (opcional, para debug)
    writeFileSync(MARKDOWN_PATH, markdown, 'utf-8');
    console.log(`💾 Markdown salvo em: ${MARKDOWN_PATH}`);
    
    // Parseia e gera índice
    const docs = parseMarkdownToDocs(markdown);
    const index = generateSearchIndex(docs);
    
    // Salva índice
    writeFileSync(INDEX_PATH, JSON.stringify(index, null, 2), 'utf-8');
    console.log(`💾 Índice de busca salvo em: ${INDEX_PATH}`);
    console.log(`📊 Total de documentos indexados: ${docs.length}`);
    
    // Estatísticas por seção
    const sections = docs.reduce((acc, d) => {
      acc[d.section] = (acc[d.section] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    console.log('\n📚 Documentos por seção:');
    Object.entries(sections)
      .sort((a, b) => b[1] - a[1])
      .forEach(([section, count]) => {
        console.log(`  ${section}: ${count}`);
      });
    
  } catch (error) {
    console.error('❌ Erro:', error);
    process.exit(1);
  }
}

main();