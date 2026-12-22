import { Menu } from 'antd';
import {
  InboxOutlined,
  TruckOutlined,
  CoffeeOutlined,
  FireOutlined,
  ShoppingOutlined,
  FileTextOutlined,
  TeamOutlined,
  DollarCircleOutlined,
  BookOutlined,
} from '@ant-design/icons';
import { useLocation, useNavigate } from 'react-router-dom';
import { SiderProps } from './types';

const menuItems = [
  { key: '/insumos', label: 'Estoque & Insumos', icon: <InboxOutlined /> },
  { key: '/fornecedores', label: 'Fornecedores & Preços', icon: <TruckOutlined /> },
  { key: '/receitas', label: 'Receitas & Lucro', icon: <CoffeeOutlined /> },
  { key: '/producao', label: 'Produção', icon: <FireOutlined /> },
  { key: '/vendas', label: 'Vendas', icon: <ShoppingOutlined /> },
  { key: '/pedidos', label: 'Encomendas', icon: <FileTextOutlined /> },
  { key: '/clientes', label: 'Clientes', icon: <TeamOutlined /> },
  { key: '/financeiro', label: 'Financeiro & Relatórios', icon: <DollarCircleOutlined /> },
  { key: '/react-docs', label: 'React Docs (Offline)', icon: <BookOutlined /> },
];

export default function Sider({ collapsed, onMenuClick }: SiderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const basePath = '/Padaria-Software';

  return (
    <Menu
      mode="inline"
      selectedKeys={[location.pathname || `${basePath}/insumos`]}
      items={menuItems.map((item) => ({
        key: `${basePath}${item.key}`,
        label: item.label,
        icon: item.icon,
        title: item.label, // Tooltip when collapsed
      }))}
      onClick={({ key }) => {
        navigate(key);
        onMenuClick?.();
      }}
      style={{ borderRight: 'none', background: 'transparent', height: '100%' }}
      inlineCollapsed={collapsed}
      inlineIndent={24}
    />
  );
}