import { Tag } from 'antd';
import React from 'react';

type StatusType = 'success' | 'warning' | 'error' | 'processing' | 'default';

interface StatusTagProps {
  children: React.ReactNode;
  status: StatusType;
  size?: 'small' | 'middle';
  bordered?: boolean;
}

const statusColorMap: Record<StatusType, string | undefined> = {
  success: 'success',
  warning: 'warning',
  error: 'error',
  processing: 'processing',
  default: undefined,
};

export default function StatusTag({
  children,
  status,
  size = 'middle',
  bordered = true,
}: StatusTagProps) {
  return (
    <Tag
      color={statusColorMap[status]}
      bordered={bordered}
      style={{
        fontWeight: 600,
        fontSize: size === 'small' ? 11 : 12,
        borderRadius: 4,
      }}
    >
      {children}
    </Tag>
  );
}