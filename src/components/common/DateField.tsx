import { DatePicker, Form } from 'antd';
import type { Rule } from 'antd/es/form';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useRef, type CSSProperties, type FocusEvent } from 'react';
import { formatDateBR, todayISO } from '../../utils/format';

const DATE_FORMAT = 'DD/MM/YYYY';
const MIN_DATE_ISO = '1900-01-01';

export type DateFieldPolicy = 'naoFutura' | 'maxAnos';

function parseDataBR(text: string): Dayjs | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!match) return null;
  const dia = Number(match[1]);
  const mes = Number(match[2]);
  const ano = Number(match[3]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31 || ano < 1) return null;
  const candidate = new Date(ano, mes - 1, dia, 12, 0, 0, 0);
  if (
    candidate.getFullYear() !== ano ||
    candidate.getMonth() !== mes - 1 ||
    candidate.getDate() !== dia
  ) {
    return null;
  }
  return dayjs(candidate);
}

function limiteMaximo(policy: DateFieldPolicy, maxAnosFuturo: number): Dayjs {
  const hoje = todayISO();
  return policy === 'naoFutura'
    ? dayjs(hoje)
    : dayjs(hoje).add(maxAnosFuturo, 'year');
}

function mensagemDataInvalida(
  campo: string,
  policy: DateFieldPolicy,
  maxAnosFuturo: number
): string {
  const limite = limiteMaximo(policy, maxAnosFuturo);
  return `A ${campo} é inválida. Informe uma data real no formato DD/MM/AAAA, entre 01/01/1900 e ${limite.format(DATE_FORMAT)}.`;
}

function validarIntervaloData(
  date: Dayjs,
  policy: DateFieldPolicy,
  campo: string,
  maxAnosFuturo: number
): string | null {
  if (!date.isValid()) return mensagemDataInvalida(campo, policy, maxAnosFuturo);
  const iso = date.format('YYYY-MM-DD');
  if (iso < MIN_DATE_ISO) {
    return `A ${campo} deve ser a partir de 01/01/1900.`;
  }
  const hoje = todayISO();
  if (policy === 'naoFutura') {
    if (iso > hoje) {
      return `A ${campo} não pode ser futura. Limite: ${formatDateBR(hoje)}.`;
    }
    return null;
  }
  const limite = limiteMaximo(policy, maxAnosFuturo);
  if (date.isAfter(limite, 'day')) {
    return `A ${campo} deve ser até ${limite.format(DATE_FORMAT)} (limite de ${maxAnosFuturo} anos).`;
  }
  return null;
}

interface DatePickerControlProps {
  id?: string;
  value?: Dayjs | null;
  onChange?: (value: Dayjs | null) => void;
  setRawError: (message: string | null) => void;
  policy: DateFieldPolicy;
  maxAnosFuturo: number;
  campo: string;
  style?: CSSProperties;
  allowClear: boolean;
}

function DatePickerControl({
  id,
  value,
  onChange,
  setRawError,
  policy,
  maxAnosFuturo,
  campo,
  style,
  allowClear,
}: DatePickerControlProps) {
  const safeValue = value && dayjs.isDayjs(value) && value.isValid() ? value : null;
  const minDate = dayjs(MIN_DATE_ISO);
  const maxDate = limiteMaximo(policy, maxAnosFuturo);

  const handleChange = (nextValue: Dayjs | null) => {
    const message = nextValue
      ? validarIntervaloData(nextValue, policy, campo, maxAnosFuturo)
      : null;
    setRawError(message);
    onChange?.(nextValue ?? null);
  };

  const handleBlur = (event: FocusEvent<HTMLElement>) => {
    const input = event.target as HTMLInputElement | null;
    const text = input?.value?.trim() ?? '';
    if (!text) {
      setRawError(null);
      if (safeValue) {
        onChange?.(null);
      }
      return;
    }
    const parsed = parseDataBR(text);
    if (!parsed) {
      setRawError(mensagemDataInvalida(campo, policy, maxAnosFuturo));
      return;
    }
    const message = validarIntervaloData(parsed, policy, campo, maxAnosFuturo);
    if (message) {
      setRawError(message);
      if (!safeValue || safeValue.format('YYYY-MM-DD') !== parsed.format('YYYY-MM-DD')) {
        onChange?.(parsed);
      }
      return;
    }
    setRawError(null);
    if (!safeValue || safeValue.format('YYYY-MM-DD') !== parsed.format('YYYY-MM-DD')) {
      onChange?.(parsed);
    }
  };

  return (
    <DatePicker
      id={id}
      value={safeValue}
      onChange={handleChange}
      onBlur={handleBlur}
      format={DATE_FORMAT}
      preserveInvalidOnBlur
      allowClear={allowClear}
      minDate={minDate}
      maxDate={maxDate}
      style={style}
    />
  );
}

interface DateFieldProps {
  name: string;
  label: string;
  /** Nome do campo nas mensagens, sem artigo (ex.: "data da venda"). */
  campo: string;
  policy?: DateFieldPolicy;
  maxAnosFuturo?: number;
  resetKey?: unknown;
  style?: CSSProperties;
  allowClear?: boolean;
  extraRules?: Rule[];
}

export default function DateField({
  name,
  label,
  campo,
  policy = 'naoFutura',
  maxAnosFuturo = 10,
  resetKey,
  style,
  allowClear = false,
  extraRules = [],
}: DateFieldProps) {
  const form = Form.useFormInstance();
  const rawErrorRef = useRef<string | null>(null);

  const setRawError = (message: string | null) => {
    rawErrorRef.current = message;
    form.setFields([{ name, errors: message ? [message] : [] }]);
  };

  useEffect(() => {
    rawErrorRef.current = null;
    form.setFields([{ name, errors: [] }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, name, form]);

  const rules: Rule[] = [
    {
      validator: (_, value) => {
        if (rawErrorRef.current) {
          return Promise.reject(new Error(rawErrorRef.current));
        }
        if (value === undefined || value === null) {
          return Promise.reject(new Error(`Informe a ${campo}.`));
        }
        if (!dayjs.isDayjs(value) || !value.isValid()) {
          return Promise.reject(new Error(mensagemDataInvalida(campo, policy, maxAnosFuturo)));
        }
        const erro = validarIntervaloData(value, policy, campo, maxAnosFuturo);
        return erro ? Promise.reject(new Error(erro)) : Promise.resolve();
      },
    },
    ...extraRules,
  ];

  return (
    <Form.Item name={name} label={label} required rules={rules}>
      <DatePickerControl
        setRawError={setRawError}
        policy={policy}
        maxAnosFuturo={maxAnosFuturo}
        campo={campo}
        style={style ?? { width: '100%' }}
        allowClear={allowClear}
      />
    </Form.Item>
  );
}
