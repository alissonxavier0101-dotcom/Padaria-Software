import { Card, Typography, Row, Col } from 'antd';
import React from 'react';
import { useResponsive } from '../../hooks/useResponsive';

interface KPICardProps {
  label: string;
  value: string | number;
  subLabel?: string;
  trend?: 'up' | 'down' | 'neutral';
  icon?: React.ReactNode;
  status?: 'normal' | 'warning' | 'error' | 'success';
}

export default function KPICard({
  label,
  value,
  subLabel,
  trend,
  icon,
  status = 'normal',
}: KPICardProps) {
  const { xs } = useResponsive();

  const statusColors = {
    normal: 'var(--ant-text)',
    success: '#389e0d',
    warning: '#d48806',
    error: '#cf1322',
  };

  return (
    <Card
      style={{
        border: '1px solid var(--ant-border)',
        borderRadius: 10,
        boxShadow: 'var(--ant-shadow-card)',
        background: 'var(--ant-bg-container)',
        height: '100%',
        transition: 'transform 0.2s, box-shadow 0.2s',
      }}
      hoverable
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <Typography.Text
            type="secondary"
            style={{
              fontSize: 12,
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
              display: 'block',
              marginBottom: 4,
            }}
          >
            {label}
          </Typography.Text>
          <Typography.Text
            style={{
              fontSize: xs ? 24 : 28,
              fontWeight: 700,
              fontFamily: 'Fraunces, serif',
              color: statusColors[status],
              wordBreak: 'break-word',
              lineHeight: 1.2,
            }}
          >
            {value}
          </Typography.Text>
          {subLabel && (
            <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 4 }}>
              {subLabel}
            </Typography.Text>
          )}
        </div>
        {icon && <div style={{ flexShrink: 0, color: 'var(--ant-text-tertiary)' }}>{icon}</div>}
      </div>
    </Card>
  );
}