import { Table, Tooltip, Space, Button, Dropdown } from 'antd';
import { EditOutlined, DeleteOutlined, EyeOutlined, MoreOutlined } from '@ant-design/icons';
import { ColumnType } from 'antd/es/table';
import React from 'react';

interface DataTableProps<T> {
  data: T[];
  columns: ColumnType<T>[];
  loading?: boolean;
  rowKey: string;
  onEdit?: (record: T) => void;
  onDelete?: (record: T) => void;
  onView?: (record: T) => void;
  emptyText?: string;
  pagination?: false | TableProps<T>['pagination'];
  scroll?: { x: number | true; y?: number };
  size?: 'small' | 'middle' | 'large';
  rowSelection?: TableProps<T>['rowSelection'];
}

interface TableProps<T> {
  pagination?: false | { pageSize: number; showSizeChanger: boolean; showTotal?: (total: number) => React.ReactNode };
  rowSelection?: any;
}

export default function DataTable<T>({
  data,
  columns,
  loading,
  rowKey,
  onEdit,
  onDelete,
  onView,
  emptyText = 'Nenhum registro encontrado',
  pagination = { pageSize: 20, showSizeChanger: true, showTotal: (total: number) => `Total: ${total}` },
  scroll = { x: 800 },
  size = 'middle',
  rowSelection,
}: DataTableProps<T>) {
  const hasActions = onEdit || onDelete || onView;

  const actionColumn: ColumnType<T> = {
    title: 'Ações',
    key: 'actions',
    width: hasActions ? (onEdit && onDelete ? 140 : 100) : 80,
    fixed: 'right',
    render: (_: any, record: T) => {
      const items = [
        ...(onView
          ? [{
              label: (
                <span>
                  <EyeOutlined /> Visualizar
                </span>
              ),
              key: 'view',
              onClick: () => onView!(record),
            }]
          : []),
        ...(onEdit
          ? [{
              label: (
                <span>
                  <EditOutlined /> Editar
                </span>
              ),
              key: 'edit',
              onClick: () => onEdit!(record),
            }]
          : []),
        ...(onDelete
          ? [{
              label: (
                <span>
                  <DeleteOutlined /> Excluir
                </span>
              ),
              key: 'delete',
              danger: true,
              onClick: () => onDelete!(record),
            }]
          : []),
      ];

      if (items.length === 1) {
        const item = items[0];
        return (
          <Tooltip title={item.key === 'delete' ? 'Excluir' : item.key === 'edit' ? 'Editar' : 'Visualizar'}>
            <Button
              type="text"
              icon={item.key === 'delete' ? <DeleteOutlined /> : item.key === 'edit' ? <EditOutlined /> : <EyeOutlined />}
              size="small"
              danger={item.key === 'delete'}
              onClick={item.onClick}
            />
          </Tooltip>
        );
      }

      return (
        <Dropdown
          menu={{ items }}
          trigger={['click']}
          placement="bottomRight"
        >
          <Button type="text" icon={<MoreOutlined />} size="small" />
        </Dropdown>
      );
    },
  };

  const finalColumns = hasActions ? [...columns, actionColumn] : columns;

  return (
    <div
      className="ant-table-wrap"
      style={{
        overflowX: 'auto',
        borderRadius: 8,
        border: '1px solid var(--ant-border)',
        background: 'var(--ant-bg-container)',
      }}
    >
      <Table
        dataSource={data}
        columns={finalColumns}
        loading={loading}
        rowKey={rowKey}
        pagination={pagination}
        scroll={scroll}
        size={size}
        sticky={true}
        locale={{ emptyText }}
        className="custom-table"
        rowSelection={rowSelection}
      />
    </div>
  );
}