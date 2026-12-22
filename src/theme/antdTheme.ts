import { theme, ThemeConfig } from 'antd';

export type ThemeMode = 'light' | 'dark';

// Tokens do AntD v5 — usamos um tipo flexível para aceitar tokens de componentes
// que não estão na tipagem estrita do ThemeConfig (ex.: siderWidth, headerBg).
type LooseConfig = Record<string, any>;

// Identidade visual Padaria da Rô — tokens que valem nos dois temas
const brandTokens: LooseConfig = {
  colorPrimary: '#c86d2d',
  colorPrimaryHover: '#b05a1f',
  colorPrimaryActive: '#964917',
  colorPrimaryBg: 'rgba(200, 109, 45, 0.10)',
  colorPrimaryBorder: 'rgba(200, 109, 45, 0.30)',
  colorPrimaryText: '#c86d2d',
  colorPrimaryTextHover: '#b05a1f',
  colorPrimaryTextActive: '#964917',

  // Tipografia
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  fontSize: 14,
  fontSizeHeading1: 38,
  fontSizeHeading2: 30,
  fontSizeHeading3: 24,
  fontSizeHeading4: 20,
  fontSizeHeading5: 16,

  // Raios e Sombras
  borderRadius: 8,
  borderRadiusSM: 6,
  borderRadiusLG: 10,

  // Dimensões Layout
  siderWidth: 248,
  headerHeight: 60,

  // Componentes
  controlHeight: 40,
  controlHeightSM: 32,
  controlHeightLG: 48,
  padding: 16,
  paddingXS: 8,
  paddingSM: 12,
  paddingLG: 24,
  paddingXL: 32,

  // Motion
  motionDurationFast: '0.1s',
  motionDurationMid: '0.2s',
  motionDurationSlow: '0.3s',
};

const baseComponents: LooseConfig = {
  Button: {
    borderRadius: 8,
    controlHeight: 40,
    fontWeight: 600,
  },
  Input: {
    borderRadius: 8,
    controlHeight: 40,
    paddingInline: 12,
  },
  Select: {
    borderRadius: 8,
    controlHeight: 40,
  },
  Table: {
    borderRadius: 8,
    paddingBlock: 12,
    paddingInline: 16,
    fontSize: 13,
  },
  Card: {
    borderRadius: 10,
  },
  Modal: {
    borderRadius: 10,
  },
  Drawer: {
    borderRadius: 10,
  },
  Tabs: {
    borderRadius: 8,
    itemPaddingBlock: 10,
    itemPaddingInline: 16,
  },
  Tag: {
    borderRadius: 4,
    fontSize: 12,
  },
  Form: {
    labelFontSize: 13,
    itemMarginBottom: 16,
  },
  Menu: {
    itemBg: 'transparent',
  },
  Pagination: {
    itemSize: 32,
    itemSizeSM: 28,
  },
  Spin: {
    dotSize: 24,
  },
};

// Ajustes específicos do tema claro (o escuro usa os padrões do darkAlgorithm)
const lightTokenOverrides: LooseConfig = {
  colorSuccess: '#389e0d',
  colorSuccessBg: '#f6ffed',
  colorSuccessBorder: '#b7eb8f',
  colorWarning: '#d48806',
  colorWarningBg: '#fffbe6',
  colorWarningBorder: '#ffe58f',
  colorError: '#cf1322',
  colorErrorBg: '#fff1f0',
  colorErrorBorder: '#ffa39e',

  colorBgLayout: '#f5f7fa',
  colorBgContainer: '#ffffff',
  colorBgElevated: '#ffffff',
  colorBorder: '#f0f0f0',
  colorBorderSecondary: '#d9d9d9',

  colorText: 'rgba(0, 0, 0, 0.88)',
  colorTextSecondary: 'rgba(0, 0, 0, 0.65)',
  colorTextTertiary: 'rgba(0, 0, 0, 0.45)',
  colorTextQuaternary: 'rgba(0, 0, 0, 0.25)',

  boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.03), 0 1px 6px -1px rgba(0, 0, 0, 0.02)',
  boxShadowSecondary: '0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05)',

  headerBg: '#ffffff',
  headerColor: 'rgba(0, 0, 0, 0.88)',
};

const darkTokenOverrides: LooseConfig = {
  // Cores semânticas mais vivas para contraste em fundo escuro
  colorSuccess: '#52c41a',
  colorWarning: '#faad14',
  colorError: '#ff4d4f',

  // Superfícies escuras com leve tom quente da marca
  colorBgLayout: '#0f1115',
  colorBgContainer: '#181a1f',
  colorBgElevated: '#1f2229',
  colorBorder: '#2a2e37',
  colorBorderSecondary: '#333845',
  colorPrimaryBg: 'rgba(200, 109, 45, 0.16)',
  colorPrimaryBorder: 'rgba(200, 109, 45, 0.40)',

  colorText: 'rgba(255, 255, 255, 0.90)',
  colorTextSecondary: 'rgba(255, 255, 255, 0.68)',
  colorTextTertiary: 'rgba(255, 255, 255, 0.48)',
  colorTextQuaternary: 'rgba(255, 255, 255, 0.28)',

  boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.35), 0 1px 6px -1px rgba(0, 0, 0, 0.25)',
  boxShadowSecondary: '0 8px 24px 0 rgba(0, 0, 0, 0.45), 0 3px 8px -2px rgba(0, 0, 0, 0.35)',

  headerBg: '#181a1f',
  headerColor: 'rgba(255, 255, 255, 0.90)',
};

const lightComponentOverrides: LooseConfig = {
  Table: {
    headerBg: '#fafafa',
    rowHoverBg: '#f5f5f5',
  },
  Card: {
    boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.03), 0 1px 6px -1px rgba(0, 0, 0, 0.02)',
  },
  Modal: {
    contentBg: '#ffffff',
    headerBg: '#fafafa',
  },
  Form: {
    labelColor: 'rgba(0, 0, 0, 0.88)',
  },
  Layout: {
    headerBg: '#ffffff',
    siderBg: '#ffffff',
  },
  Menu: {
    itemSelectedBg: 'rgba(200, 109, 45, 0.10)',
    itemSelectedColor: '#c86d2d',
    itemHoverBg: 'rgba(200, 109, 45, 0.06)',
    itemHoverColor: '#c86d2d',
    subMenuItemBg: '#ffffff',
  },
  Breadcrumb: {
    itemColor: 'rgba(0, 0, 0, 0.45)',
    linkColor: 'rgba(0, 0, 0, 0.65)',
    linkColorHover: '#c86d2d',
  },
};

const darkComponentOverrides: LooseConfig = {
  Layout: {
    headerBg: '#181a1f',
    siderBg: '#181a1f',
  },
  Menu: {
    itemSelectedBg: 'rgba(200, 109, 45, 0.18)',
    itemSelectedColor: '#e39a63',
    itemHoverBg: 'rgba(200, 109, 45, 0.12)',
    itemHoverColor: '#e39a63',
    subMenuItemBg: '#181a1f',
  },
  Breadcrumb: {
    itemColor: 'rgba(255, 255, 255, 0.45)',
    linkColor: 'rgba(255, 255, 255, 0.68)',
    linkColorHover: '#e39a63',
  },
};

function mergeComponents(base: LooseConfig, override: LooseConfig): LooseConfig {
  const merged: Record<string, Record<string, unknown>> = {};
  const keys = new Set([...Object.keys(base || {}), ...Object.keys(override || {})]);
  keys.forEach((key) => {
    merged[key] = {
      ...(base?.[key] || {}),
      ...(override?.[key] || {}),
    };
  });
  return merged;
}

export function getPadariaTheme(mode: ThemeMode): ThemeConfig {
  const isDark = mode === 'dark';
  return {
    algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      ...brandTokens,
      ...(isDark ? darkTokenOverrides : lightTokenOverrides),
    },
    components: mergeComponents(
      baseComponents,
      isDark ? darkComponentOverrides : lightComponentOverrides,
    ),
  } as ThemeConfig;
}
