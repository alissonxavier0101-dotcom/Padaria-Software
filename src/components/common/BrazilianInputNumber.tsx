import { InputNumber as AntdInputNumber, InputNumberProps } from 'antd';
import type { InputNumberRef as RcInputNumberRef } from 'rc-input-number';
import { forwardRef } from 'react';

/**
 * BrazilianInputNumber - Wrapper around Ant Design's InputNumber
 * that automatically configures Brazilian decimal (comma) and
 * thousands (dot) separators.
 * 
 * Usage: <BrazilianInputNumber min={0} step={0.01} precision={2} />
 */
interface BrazilianInputNumberProps extends InputNumberProps {
  decimalSeparator?: string;
  groupSeparator?: string;
}

export const BrazilianInputNumber = forwardRef<RcInputNumberRef, BrazilianInputNumberProps>(
  (props, ref) => {
    return (
      <AntdInputNumber
        ref={ref}
        decimalSeparator=","
        groupSeparator="."
        {...props}
      />
    );
  }
);

BrazilianInputNumber.displayName = 'BrazilianInputNumber';

export default BrazilianInputNumber;