import type { PaymentMethod, PaymentStatus } from '../../lib/courier'

/** Savdo holati yorlig'i: to'liq to'langan, qisman yoki nasiya */
export function saleStatus(status: PaymentStatus, method: PaymentMethod | 'transfer' | null): { label: string; className: string } {
  if (status === 'credit') return { label: 'Nasiya', className: 'bg-danger-soft text-danger' }
  if (status === 'partial') return { label: 'Qisman', className: 'bg-warn-soft text-warn' }
  return { label: method === 'card' ? 'Karta' : 'Naqd', className: 'bg-brand-soft text-brand' }
}

export const METHOD_LABELS: Record<string, string> = { cash: 'naqd', card: 'karta', transfer: "o'tkazma" }
