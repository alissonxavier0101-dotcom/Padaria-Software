import { Breadcrumb, Typography } from 'antd';
import React from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  breadcrumbItems?: { label: string; path?: string }[];
  filters?: React.ReactNode;
  extra?: React.ReactNode;
}

export default function PageHeader({
  title,
  subtitle,
  action,
  breadcrumbItems,
  filters,
  extra,
}: PageHeaderProps) {
  const hasActions = Boolean(extra || action);

  return (
    <div className="page-header">
      <div className="page-header-top">
        <div className="page-header-main">
          {breadcrumbItems && (
            <Breadcrumb
              style={{ marginBottom: 8 }}
              items={breadcrumbItems.map((item, i) => ({
                title: item.label,
                href: item.path && i < breadcrumbItems.length - 1 ? item.path : undefined,
              }))}
            />
          )}
          <Typography.Title level={3} className="page-header-title" style={{ margin: 0 }}>
            {title}
          </Typography.Title>
          {subtitle && (
            <Typography.Text type="secondary" className="page-header-subtitle">
              {subtitle}
            </Typography.Text>
          )}
        </div>

        {hasActions && (
          <div className="page-header-actions">
            {extra}
            {action}
          </div>
        )}
      </div>

      {filters && <div className="page-header-filters">{filters}</div>}
    </div>
  );
}
