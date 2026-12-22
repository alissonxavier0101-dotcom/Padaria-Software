import { Layout as AntLayout, Drawer, Button, Typography } from 'antd';
import { MenuOutlined } from '@ant-design/icons';
import { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Sider from './Sider';
import Header from './Header';
import BottomNav from './BottomNav';
import { useAuth } from '../../hooks/useAuth';

const { Sider: AntSider, Header: AntHeader, Content } = AntLayout;

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const { user, logout } = useAuth();

  // Detect mobile viewport
  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 992;
      setIsMobile(mobile);
      if (!mobile) {
        setMobileDrawerOpen(false);
      }
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  return (
    <AntLayout style={{ minHeight: '100vh', background: 'var(--ant-bg-layout)' }}>
      {/* Mobile Drawer - only renders on mobile */}
      {isMobile && (
        <Drawer
          title="Padaria da Rô"
          placement="left"
          closable={true}
          onClose={() => setMobileDrawerOpen(false)}
          open={mobileDrawerOpen}
          width="min(280px, 82vw)"
          styles={{ body: { padding: 0 } }}
          maskClosable={true}
        >
          <Sider collapsed={false} onMenuClick={() => setMobileDrawerOpen(false)} />
        </Drawer>
      )}

      {/* Desktop Sider - only on desktop */}
      {!isMobile && (
        <AntSider
          trigger={null}
          collapsible
          collapsed={collapsed}
          width={248}
          collapsedWidth={72}
          style={{
            background: 'var(--ant-bg-container)',
            borderRight: '1px solid var(--ant-border)',
            height: '100vh',
            position: 'sticky',
            top: 0,
            overflowY: 'auto',
          }}
        >
          <Sider collapsed={collapsed} onMenuClick={() => {}} />
        </AntSider>
      )}

      <AntLayout>
        <AntHeader
          className="app-header"
          style={{
            background: 'var(--ant-bg-container)',
            borderBottom: '1px solid var(--ant-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            position: 'sticky',
            top: 0,
            zIndex: 10,
          }}
        >
          {/* Hamburger button - only on mobile */}
          {isMobile && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, flex: 1 }}>
              <Button
                type="text"
                icon={<MenuOutlined />}
                onClick={() => setMobileDrawerOpen(true)}
                className="mobile-menu-btn"
                aria-label="Abrir menu"
                style={{ minWidth: 40, minHeight: 40, flexShrink: 0 }}
              />
              <span className="mobile-brand">Padaria da Rô</span>
            </div>
          )}
          <Header 
            user={user} 
            onLogout={logout} 
            collapsed={collapsed} 
            onToggleSider={() => setCollapsed(!collapsed)} 
            isMobile={isMobile}
          />
        </AntHeader>

        <Content
          className="app-content"
          style={{
            paddingBottom: isMobile ? 88 : 20, // Space for bottom nav on mobile
          }}
        >
          <Outlet />
        </Content>

        {/* Bottom Navigation - only on mobile */}
        {isMobile && <BottomNav />}
      </AntLayout>
    </AntLayout>
  );
}