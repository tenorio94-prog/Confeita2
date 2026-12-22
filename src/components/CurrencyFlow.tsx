import NumberFlow from '@number-flow/react';

interface CurrencyFlowProps {
  cents: number;
  className?: string;
}

export function CurrencyFlow({ cents, className = '' }: CurrencyFlowProps) {
  const value = Math.round(cents) / 100;
  return (
    <NumberFlow
      value={value}
      locales="pt-BR"
      format={{
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }}
      className={`tabular-nums ${className}`}
    />
  );
}

interface CountFlowProps {
  value: number;
  suffix?: string;
  className?: string;
}

export function CountFlow({ value, suffix, className = '' }: CountFlowProps) {
  return (
    <NumberFlow
      value={value}
      locales="pt-BR"
      suffix={suffix}
      className={`tabular-nums ${className}`}
    />
  );
}
