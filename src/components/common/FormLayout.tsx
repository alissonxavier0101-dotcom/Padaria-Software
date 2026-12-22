import { Form, Row, Col } from 'antd';
import type { FormInstance } from 'antd/es/form';
import React from 'react';

interface FormLayoutProps {
  children: React.ReactNode;
  form?: FormInstance;
  layout?: 'vertical' | 'horizontal' | 'inline';
  columns?: 1 | 2 | 3 | 4;
  gutter?: [number, number];
  colon?: boolean;
  labelAlign?: 'left' | 'right';
}

export default function FormLayout({
  children,
  form,
  layout = 'vertical',
  columns = 1,
  gutter = [16, 16],
  colon = false,
  labelAlign = 'left',
}: FormLayoutProps) {
  if (layout === 'vertical' || columns === 1) {
    return (
      <Form
        form={form}
        layout="vertical"
        colon={colon}
        labelAlign={labelAlign}
        style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
      >
        {children}
      </Form>
    );
  }

  return (
    <Form
      form={form}
      layout="vertical"
      colon={colon}
      labelAlign={labelAlign}
    >
      <Row gutter={gutter}>
        {React.Children.map(children, (child, index) => {
          if (!React.isValidElement(child)) return null;

          const span = 24 / columns;
          return (
            <Col
              key={index}
              xs={24}
              sm={columns >= 2 ? 12 : 24}
              md={columns >= 3 ? 8 : columns === 2 ? 12 : 24}
              lg={span}
              xxl={span}
            >
              {child}
            </Col>
          );
        })}
      </Row>
    </Form>
  );
}