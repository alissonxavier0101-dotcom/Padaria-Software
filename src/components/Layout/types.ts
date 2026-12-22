import { User } from '../../hooks/useAuth';

export interface SiderProps {
  collapsed?: boolean;
  onMenuClick?: () => void;
}

export interface HeaderProps {
  user: User | null;
  onLogout: () => void;
}

export interface LayoutProps {
  children: React.ReactNode;
}