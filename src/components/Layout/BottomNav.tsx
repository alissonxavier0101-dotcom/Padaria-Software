import { useState } from 'react';
import { Drawer } from 'antd';
import { useLocation, useNavigate, NavLink } from 'react-router-dom';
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
  AppstoreOutlined,
} from '@ant-design/icons';

const BASE_PATH = '/Padaria-Software';

const primaryItems = [
  { key: '/insumos', label: 'Insumos', icon: <InboxOutlined /> },
  { key: '/fornecedores', label: 'Fornec.', icon: <TruckOutlined /> },
  { key: '/receitas', label: 'Receitas', icon: <CoffeeOutlined /> },
  { key: '/vendas', label: 'Vendas', icon: <ShoppingOutlined /> },
];

const moreItems = [
  { key: '/producao', label: 'Produção', icon: <FireOutlined /> },
  { key: '/pedidos', label: 'Encomendas', icon: <FileTextOutlined /> },
  { key: '/clientes', label: 'Clientes', icon: <TeamOutlined /> },
  { key: '/financeiro', label: 'Financeiro', icon: <DollarCircleOutlined /> },
  { key: '/react-docs', label: 'React Docs', icon: <BookOutlined /> },
];

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const [moreOpen, setMoreOpen] = useState(false);

  const currentPath = location.pathname.replace(BASE_PATH, '') || '/insumos';
  const isMoreActive = moreItems.some((item) => item.key === currentPath);

  return (
    <>
      <nav className="app-bottom-nav" aria-label="Navegação principal mobile">
        {primaryItems.map((item) => (
          <NavLink
            key={item.key}
            to={`${BASE_PATH}${item.key}`}
            className={({ isActive }) =>
              `app-bottom-nav-item${isActive ? ' active' : ''}`
            }
          >
            <span className="anticon">{item.icon}</span>
            <span className="nav-label">{item.label}</span>
          </NavLink>
        ))}

        <button
          type="button"
          className={`app-bottom-nav-item${isMoreActive || moreOpen ? ' active' : ''}`}
          onClick={() => setMoreOpen(true)}
          aria-label="Mais módulos"
          aria-expanded={moreOpen}
        >
          <span className="anticon"><AppstoreOutlined /></span>
          <span className="nav-label">Mais</span>
        </button>
      </nav>

      <Drawer
        title="Mais módulos"
        placement="bottom"
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        height="auto"
        rootClassName="more-modules-drawer"
        styles={{ body: { padding: 16, paddingBottom: 'calc(16px + env(safe-area-inset-bottom, 0px))' } }}
      >
        <div className="more-modules-grid">
          {moreItems.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`more-module-item${currentPath === item.key ? ' active' : ''}`}
              onClick={() => {
                setMoreOpen(false);
                navigate(`${BASE_PATH}${item.key}`);
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </Drawer>
    </>
  );
}
