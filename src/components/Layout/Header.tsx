import { Avatar, Button, Dropdown, Space, Typography, Tooltip } from 'antd';
import { 
  LogoutOutlined, 
  UserOutlined, 
  SettingOutlined, 
  MenuUnfoldOutlined, 
  MenuFoldOutlined,
  MoonOutlined,
  SunOutlined
} from '@ant-design/icons';
import { HeaderProps } from './types';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';

interface HeaderPropsExtended extends HeaderProps {
  collapsed?: boolean;
  onToggleSider?: () => void;
  isMobile?: boolean;
}

export default function Header({ user, onLogout, collapsed, onToggleSider, isMobile = false }: HeaderPropsExtended) {
  const { logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const menuItems = [
    {
      label: (
        <Space>
          <UserOutlined />
          <span>Perfil</span>
        </Space>
      ),
      key: 'profile',
    },
    {
      label: (
        <Space>
          <SettingOutlined />
          <span>Configurações</span>
        </Space>
      ),
      key: 'settings',
    },
    { type: 'divider' as const },
    {
      label: (
        <Space>
          <LogoutOutlined />
          <span>Sair</span>
        </Space>
      ),
      key: 'logout',
      danger: true,
      onClick: () => {
        logout();
        onLogout();
      },
    },
  ];

  return (
    <Space style={{ justifyContent: 'flex-end', alignItems: 'center', gap: isMobile ? 8 : 12, flexShrink: 0 }}>
      {/* Collapse/Expand Sider button - only on desktop (not mobile) */}
      {!isMobile && onToggleSider && (
        <Button
          type="text"
          aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
          icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          onClick={onToggleSider}
          style={{ color: 'var(--ant-text-secondary)' }}
        />
      )}

      {/* Dark Mode Toggle - subtle button in header */}
      <Tooltip title={theme === 'light' ? 'Ativar modo escuro' : 'Ativar modo claro'}>
        <Button
          type="text"
          shape="circle"
          aria-label={theme === 'light' ? 'Ativar modo escuro' : 'Ativar modo claro'}
          icon={theme === 'light' ? <MoonOutlined /> : <SunOutlined />}
          onClick={toggleTheme}
          style={{ fontSize: 16, color: 'var(--ant-text-secondary)', minWidth: 40, minHeight: 40 }}
        />
      </Tooltip>

      <Dropdown
        menu={{ items: menuItems }}
        placement="bottomRight"
        trigger={['click']}
      >
        <button
          type="button"
          aria-label="Menu do usuário"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            cursor: 'pointer',
            background: 'transparent',
            border: 0,
            padding: '4px 2px',
            minHeight: 40,
            color: 'inherit',
            font: 'inherit',
          }}
        >
          <Avatar
            size={36}
            src={user?.photoURL || undefined}
            icon={user?.photoURL ? undefined : <UserOutlined />}
            style={{ backgroundColor: '#c86d2d', flexShrink: 0 }}
          />
          {!isMobile && (
            <Typography.Text
              strong
              style={{
                maxWidth: 160,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {user?.displayName || user?.email || 'Usuário'}
            </Typography.Text>
          )}
        </button>
      </Dropdown>
    </Space>
  );
}