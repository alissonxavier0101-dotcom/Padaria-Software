# Padaria da Rô - Sistema de Gestão para Padaria Artesanal

[![Deploy GitHub Pages](https://github.com/alissonxavier0101-dotcom/Padaria-Software/actions/workflows/deploy.yml/badge.svg)](https://github.com/alissonxavier0101-dotcom/Padaria-Software/actions/workflows/deploy.yml)
[![CI](https://github.com/alissonxavier0101-dotcom/Padaria-Software/actions/workflows/ci.yml/badge.svg)](https://github.com/alissonxavier0101-dotcom/Padaria-Software/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&logoColor=white)
![Ant Design](https://img.shields.io/badge/Ant%20Design-5.18-0170FE?logo=antdesign&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?logo=vite&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-10.14-FFCA28?logo=firebase&logoColor=black)

Sistema completo de gestão para padaria artesanal desenvolvido em **React 19 + TypeScript + Ant Design v5** com backend no **Firebase Firestore**.

---

## 🚀 Demo Online

**[https://alissonxavier0101-dotcom.github.io/Padaria-Software/](https://alissonxavier0101-dotcom.github.io/Padaria-Software/)**

> Hospedado no GitHub Pages com CI/CD automático via GitHub Actions.

---

## ✨ Funcionalidades

### 📦 Estoque & Insumos
- Cadastro completo de insumos (ingredientes, embalagens, outros)
- Controle de estoque com alertas de estoque mínimo/esgotado
- Cálculo automático de custo unitário (preço ÷ quantidade da embalagem)
- Conversões culinárias (xícara, colheres, unidades)
- Busca, filtros por categoria, ordenação múltipla
- Visualização em cards (desktop) ou lista compacta (mobile)

### 🚚 Fornecedores & Preços
- Cadastro de fornecedores (nome, telefone, e-mail, observações)
- Comparação automática de preços por unidade base (kg/L/un)
- Identificação visual do "Melhor preço" por grupo de comparação
- Filtro por fornecedor e busca textual

### 🍞 Receitas & Lucro
- Criação de receitas com ingredientes e embalagens
- Grupos de ingredientes (Massa, Cobertura, Recheio, etc.)
- Modelos de grupos reutilizáveis (catálogo)
- Cálculo automático de:
  - Custo total (ingredientes + embalagens + indiretos)
  - Custo unitário por item vendável
  - Preço sugerido por margem desejada
  - Lucro por unidade (positivo ou negativo)
- Tempo de preparo, forno, temperatura
- Perdas e rendimento vendável
- Dashboard com KPIs: custo médio, preço médio, lucro médio/unidade

### 🔥 Produção
- Registro de fornadas produzidas
- Baixa automática de estoque dos insumos
- Cálculo de custo real por fornada
- Vínculo opcional com venda (sincroniza preço/quantidade)
- Devolução de insumos ao cancelar/excluir produção

### 💰 Vendas
- Registro de vendas avulsas ou por cliente
- Seleção de produto (receita) com preço sugerido automático
- Múltiplas formas de pagamento (PIX, dinheiro, cartão, transferência)
- Status de pagamento (pago, aguardando, cancelado, etc.)
- Histórico por cliente com última forma de pagamento usada

### 📋 Encomendas (Pedidos)
- Cadastro de pedidos com data de entrega
- Status: pendente → produzido → entregue → pago
- Observações personalizadas (recheio, embalagem, horário)
- Filtros por status, cliente, data

### 👥 Clientes
- Cadastro com nome, telefone (máscara BR), WhatsApp direto
- Histórico de compras e valor total gasto
- Forma de pagamento preferida (baseada no último pedido não cancelado)
- Exclusão segura (apenas se sem vendas vinculadas)

### 📊 Financeiro & Relatórios
- **Movimentações**: entradas (vendas) e saídas (despesas variáveis, fixas, retiradas)
- **Despesas Fixas**: recorrentes com dia de vencimento
- **Dashboard**: fluxo de caixa, saldo, totais por categoria
- Rankings: top vendas, top gastos, clientes que mais compram
- Filtros por período, categoria, tipo

### 🎨 UX/UI
- **Tema claro/escuro** persistido no localStorage
- **Totalmente responsivo**: desktop (≥1024px), tablet, mobile (375px, 280px)
- **Navegação**: Sidebar colapsável (desktop) + Bottom Nav + Drawer (mobile)
- **Modais acessíveis**: foco gerenciado, full-screen no mobile, ESC para fechar
- **Feedback visual**: loading states, skeletons, toasts, popconfirms
- **Português (pt-BR)**: datas, moeda, validações, mensagens

---

## 🛠 Stack Tecnológica

| Camada | Tecnologia |
|--------|------------|
| **Frontend** | React 19, TypeScript 7, Vite 8 |
| **UI Kit** | Ant Design 5 (componentes, tema, locale pt-BR) |
| **Roteamento** | React Router 6 (lazy loading, code splitting) |
| **Estado** | React Hooks (useState, useReducer, useContext) |
| **Backend** | Firebase Auth + Firestore (database `(default)`) |
| **Build/Deploy** | Vite, GitHub Actions, GitHub Pages |
| **Qualidade** | ESLint/TSLint (tsc --noEmit), 78 testes (tsx --test), verificador de imports |

---

## 📦 Estrutura do Projeto

```
src/
├── components/
│   ├── common/              # Componentes compartilhados (ModalWrapper, FormLayout, BrazilianInputNumber, etc.)
│   ├── modules/
│   │   ├── Insumos/         # InsumosList (cards, tabela, modal form, detalhes)
│   │   ├── Fornecedores/    # FornecedoresPage (cards, comparação de preços)
│   │   ├── Receitas/        # ReceitasPage, RecipeFormModal, GroupsModal, CategoriesModal
│   │   ├── Producao/        # ProducaoPage (form, edição, exclusão com devolução)
│   │   ├── Vendas/          # VendasPage (form, listagem, filtros)
│   │   ├── Pedidos/         # PedidosPage
│   │   ├── Clientes/        # ClientesPage
│   │   └── Financeiro/      # FinanceiroPage (movimentações, despesas fixas, rankings)
│   ├── Layout/              # Sider, BottomNav, Header, types
│   └── AuthScreen/          # LoginForm, GoogleLoginBtn, AuthScreen
├── hooks/
│   ├── useAuth.tsx          # Firebase Auth context (Google, email, password reset)
│   ├── useInsumos.ts        # Real-time listener + CRUD
│   ├── useFornecedores.ts   # Real-time listener + CRUD + createFornecedor
│   └── useModules.ts        # Hooks genéricos para receitas, produções, vendas, etc.
├── services/
│   ├── firebase.ts          # Config Firebase, auth, firestore (insumos, fornecedores)
│   └── firestoreModules.ts  # Mappers + CRUD para receitas, produções, vendas, pedidos, clientes, financeiro
├── utils/
│   ├── costCalculator.ts    # Cálculos de custo, lucro, precificação
│   ├── adapters.ts          # Conversão insumo→item receita, receita base→item
│   ├── format.ts            # Datas, moeda, telefone, quantidade
│   ├── validation.ts        # Validadores reutilizáveis (negativos, positivos, telefone, etc.)
│   ├── search.ts            # normalizarTextoBusca, correspondeBusca
│   └── categoriasReceita.ts # Utilitários de categorias de receita
├── router.tsx               # createBrowserRouter + lazy loading
├── theme/antdTheme.ts       # Tema customizado Ant Design (CSS-in-JS)
└── App.tsx                  # Providers + RouterProvider
```

---

## ⚙️ Configuração e Execução Local

### Pré-requisitos
- Node.js 20+
- Conta Firebase (projeto `padaria-sistema-6a6b4` já configurado)

### Instalação

```bash
# Clone o repositório
git clone https://github.com/alissonxavier0101-dotcom/Padaria-Software.git
cd Padaria-Software

# Instale dependências
npm ci --legacy-peer-deps

# Desenvolvimento (Vite dev server em http://localhost:3000/Padaria-Software/)
npm run dev

# Verificações (lint + testes + imports)
npm run check

# Build de produção (gera dist/ + 404.html para SPA fallback)
npm run build

# Preview do build
npm run preview
```

### Variáveis de Ambiente (opcional)
Crie `.env.local` na raiz se quiser sobrescrever a config Firebase padrão:

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_MEASUREMENT_ID=...
VITE_FIREBASE_DATABASE_ID=(default)
```

---

## 🔐 Autenticação

- **Google OAuth** (popup + redirect fallback)
- **Email/Senha** (usuário `robakery` mapeado para `robakery@adm.com`)
- **Recuperação de senha** via e-mail (Firebase `sendPasswordResetEmail`)
- Sessão persistida; listener `onAuthStateChanged` garante token antes de liberar UI
- Detecção automática do banco Firestore (`(default)` vs AI Studio)

---

## 📱 Responsividade Testada

| Breakpoint | Layout | Navegação |
|------------|--------|-----------|
| ≥1024px (xl) | Sidebar expandida + cards 6 colunas | Sider colapsável |
| 768–1023px (lg) | Sidebar colapsada + cards 4 colunas | Sider colapsável |
| 576–767px (md) | Cards 2 colunas | Bottom Nav (4 itens) + Drawer "Mais" |
| 375–575px (sm) | Cards 1 coluna | Bottom Nav + Drawer |
| 280–374px (xs) | Lista compacta paginada | Bottom Nav + Drawer |

---

## 🧪 Testes e Qualidade

```bash
# 78 testes unitários (utils: costCalculator, adapters, format, validation, search, categorias, finance)
npm run test

# TypeScript strict check (sem emissão)
npm run lint

# Verificador de imports relativos (evita imports quebrados)
node scripts/verify-imports.js

# Tudo junto
npm run check
```

---

## 🚀 Deploy no GitHub Pages

1. Push na branch `main` dispara workflow **Deploy GitHub Pages** (`.github/workflows/deploy.yml`)
2. Jobs:
   - `build`: `npm ci → npm run check → npm run build → postbuild (404.html)`
   - `deploy`: Upload `dist/` como artifact → Deploy Pages
3. URL: `https://alissonxavier0101-dotcom.github.io/Padaria-Software/`
4. **SPA Fallback**: `404.html` copiado do `index.html` permite reload em rotas profundas (`/insumos`, `/receitas`, etc.)

> Base path configurado: `/Padaria-Software/` (vite.config.ts + router.tsx)

---

## 📋 Changelog / Logs de Atualizações

### v1.1.0 (2026-12-22) — Bug Bounty Fixes & Polish
- **Bug 1** 🔴 Corrigido parsing de decimal brasileiro: `InputNumber` agora usa `decimalSeparator=","` + `groupSeparator="."` via wrapper `BrazilianInputNumber` (todos formulários)
- **Bug 2** 🔴 SPA reload 404: adicionado `postbuild` copiando `index.html → 404.html`
- **Bug 3** 🟡 Duplicatas: validação normalizada (`normalizarTextoBusca`) em insumos e fornecedores (create/edit)
- **Bug 4** 🟡 Dashboard Receitas: KPIs consistentes (custo médio, preço médio, **lucro médio/unidade** com sinal)
- **Bug 5** 🟡 Fornecedores desconectados: botão "+ Cadastrar novo fornecedor" no Select do InsumoFormModal (usa `createFornecedor` do hook)
- **Bug 6** 🟡 Receita sem ingrediente: Alert inline + scroll suave para seção de ingredientes
- **Menores**:
  - `createdBy`/`createdByName` persistidos no create de insumos/fornecedores
  - Login: removido botão Google duplicado + corrigido double-login + adicionado "Esqueci minha senha"
  - Removido "React Docs" do menu/rotas
  - Labels de unidade com espaçamento correto (`R$ 12,34 / kg` em vez de `R$ 12,34/kg`)
  - Validação de negativos já existente nos utils agora integrada aos formulários

### v1.0.0 (2026-12-21) — React/AntD Migration Complete
- Migração completa para React 19 + Ant Design 5 + TypeScript 7 + Vite 8
- Code splitting por módulo (lazy loading)
- Tema customizado com CSS variables + dark mode
- CRUD real-time Firestore para todos os módulos
- Exclusão de clientes e encomendas (regras + UI + hooks)
- Responsividade mobile-first (375px, 280px)
- Deploy GitHub Pages configurado e funcionando

---

## 📄 Licença

Uso interno — Padaria da Rô. Não licenciado para redistribuição.

---

## 👨‍💻 Autor

**Alisson Xavier** — Desenvolvedor Full Stack  
GitHub: [@alissonxavier0101-dotcom](https://github.com/alissonxavier0101-dotcom)

---

> **Nota**: Este sistema usa o banco Firestore `(default)` do projeto `padaria-sistema-6a6b4`. O banco nomeado do AI Studio (`ai-studio-3a0c838d-...`) é sondado na inicialização mas não contém dados — o app seleciona automaticamente o banco com dados.