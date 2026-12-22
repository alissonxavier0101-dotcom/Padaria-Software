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

// Parser que remove separador de milhar (ponto) e troca vírgula decimal por ponto
const brazilianParser = (value: string | undefined): number => {
  if (!value) return NaN;
  // Remove pontos (separador de milhar) e troca vírgula por ponto
  const normalized = value.replace(/\./g, '').replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : NaN;
};

export const BrazilianInputNumber = forwardRef<RcInputNumberRef, BrazilianInputNumberProps>(
  (props, ref) => {
    return (
      <AntdInputNumber
        ref={ref}
        decimalSeparator=","
        groupSeparator="."
        parser={brazilianParser}
        {...props}
      />
    );
  }
);

BrazilianInputNumber.displayName = 'BrazilianInputNumber';

export default BrazilianInputNumber;