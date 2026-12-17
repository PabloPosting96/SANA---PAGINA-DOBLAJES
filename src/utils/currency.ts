import { CurrencyCode, ExchangeRates } from '../types';

export function convertFromUsd(usd: number, currency: CurrencyCode, rates: ExchangeRates): number {
  if (currency === 'ARS') return Math.round(usd * (rates.ARS || 1200));
  if (currency === 'MXN') return Math.round(usd * (rates.MXN || 20));
  return Math.round((usd + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  if (currency === 'ARS') {
    return `$${Math.round(amount).toLocaleString('es-AR')} ARS`;
  }
  if (currency === 'MXN') {
    return `$${Math.round(amount).toLocaleString('es-MX')} MXN`;
  }
  return `$${Number(amount).toFixed(2)} USD`;
}

export function formatUsdInCurrency(usd: number, currency: CurrencyCode, rates: ExchangeRates): string {
  return formatMoney(convertFromUsd(usd, currency, rates), currency);
}

export const ORDER_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending_payment: { label: 'Esperando pago', color: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  payment_review: { label: 'Comprobante en revisión', color: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  paid: { label: 'Pago confirmado', color: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  recording: { label: 'Grabando en estudio', color: 'bg-violet-500/15 text-violet-300 border-violet-500/30' },
  delivered: { label: 'Entregado', color: 'bg-lime-500/15 text-lime-300 border-lime-500/30' },
  cancelled: { label: 'Cancelado', color: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
};
