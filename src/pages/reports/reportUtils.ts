import { formatNumber } from '../../lib/format'
import { shiftMonth, tashkentToday } from '../../lib/reports'

// Hisobot bo'limlari uchun umumiy yordamchilar (komponent emas)

/** Oldingi oyga nisbatan o'zgarish: "+12% o'tgan oyga nisbatan" */
export function change(current: number, previous: number | undefined): string | undefined {
  if (previous === undefined) return undefined
  if (previous === 0) return current > 0 ? "O'tgan oyda yo'q edi" : undefined
  const percent = Math.round(((current - previous) / previous) * 100)
  return `${percent > 0 ? '+' : ''}${percent}% o'tgan oyga nisbatan`
}

export const cell = 'px-3 py-2.5 text-right whitespace-nowrap'
export const headBase = 'px-3 py-2 font-medium whitespace-nowrap'
export const headCell = `${headBase} text-right`
export const headLeft = `${headBase} text-left`

export function quantity(value: number, unit: string): string {
  return value ? `${formatNumber(value)} ${unit}` : '—'
}

/** Oxirgi 12 oy, yangisi birinchi: ["2026-12", "2026-11", ...] */
export function lastMonths(today = tashkentToday()): string[] {
  const thisMonth = today.slice(0, 7)
  return Array.from({ length: 12 }, (_, i) => shiftMonth(thisMonth, i))
}

/** Excel uchun pul: so'mda son (tiyinlar saqlanadi) */
export const money = (value: number) => Math.round(value * 100) / 100
