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

/**
 * Parser que lida com formato brasileiro (1.234,56) e decimal padrão (12.34)
 * - Se tem vírgula: assume formato brasileiro (remove pontos, troca vírgula por ponto)
 * - Se não tem vírgula mas tem ponto: assume decimal padrão (12.34) ou milhar (1.000)
 *   Heurística: se parte após último ponto tem 3 dígitos = milhar, senão decimal
 */
const brazilianParser = (value: string | undefined): number => {
  if (!value) return NaN;
  
  // Se tem vírgula, assume formato brasileiro: remove pontos (milhar) e troca vírgula por ponto
  if (value.includes(',')) {
    const normalized = value.replace(/\./g, '').replace(',', '.');
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : NaN;
  }
  
  // Se não tem vírgula mas tem ponto, pode ser decimal padrão (12.34) ou milhar (1.000)
  if (value.includes('.')) {
    const partes = value.split('.');
    const ultimaParte = partes[partes.length - 1];
    if (ultimaParte.length === 3 && partes.length > 1) {
      // Provavelmente separador de milhar (ex: 1.000)
      const normalized = value.replace(/\./g, '');
      const parsed = Number(normalized);
      return Number.isFinite(parsed) ? parsed : NaN;
    }
    // Caso contrário, assume decimal padrão (ex: 12.34, 1.5)
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : NaN;
  }
  
  // Apenas números inteiros
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : NaN;
};

export const BrazilianInputNumber = forwardRef<RcInputNumberRef, BrazilianInputNumberProps>(
  (props, ref) => {
    const { decimalSeparator, groupSeparator, ...restProps } = props;
    // groupSeparator is not in Antd InputNumber types but works at runtime
    return (
      <AntdInputNumber
        ref={ref}
        decimalSeparator={decimalSeparator ?? ','}
        // @ts-expect-error groupSeparator is supported at runtime but not in types
        groupSeparator={groupSeparator ?? '.'}
        parser={brazilianParser}
        {...restProps}
      />
    );
  }
);

BrazilianInputNumber.displayName = 'BrazilianInputNumber';

export default BrazilianInputNumber;