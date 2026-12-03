// ru-RU ko'rinishi: 12 480,5 va 30.11.2026, 13:05
const numberFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })

const dateTimeFormat = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatNumber(value: number): string {
  return numberFormat.format(value)
}

/** Toshkent vaqti bo'yicha sana va vaqt */
export function formatDateTime(iso: string): string {
  return dateTimeFormat.format(new Date(iso))
}

const timeFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Asia/Tashkent', hour: '2-digit', minute: '2-digit' })
const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

/** Toshkent vaqti bo'yicha soat: 13:05 */
export function formatTime(iso: string): string {
  return timeFormat.format(new Date(iso))
}

/** Toshkent vaqti bo'yicha sana: 02.12.2026 */
export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso))
}

const MONTHS = [
  'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
  'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr',
]

// Toshkent: UTC+5, yozgi vaqt yo'q
const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000

/** Toshkentdagi bugungi sana: "2-dekabr" */
export function formatTodayLong(now = new Date()): string {
  const local = new Date(now.getTime() + TASHKENT_OFFSET_MS)
  return `${local.getUTCDate()}-${MONTHS[local.getUTCMonth()]}`
}

/**
 * Toshkent vaqti bo'yicha kun boshi. daysAgo = 0: bugun 00:00.
 * monthStart = true: joriy oyning 1-kuni 00:00.
 */
export function tashkentDayStart(daysAgo = 0, monthStart = false, now = new Date()): Date {
  const local = new Date(now.getTime() + TASHKENT_OFFSET_MS)
  const day = monthStart ? 1 : local.getUTCDate() - daysAgo
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), day) - TASHKENT_OFFSET_MS)
}

/**
 * Har xil birlikdagi miqdorlarni alohida jamlaydi: "320 fletka · 10,25 kg".
 * Fletka, dona va kg bir-biriga qo'shilmaydi. Bo'sh bo'lsa "0".
 */
export function formatUnitTotals(entries: { unit: string; quantity: number }[]): string {
  // Miqdorlar 2 xonali kasr, shuning uchun yuzdan birlarda butun son bilan qo'shiladi
  const totals = new Map<string, number>()
  for (const { unit, quantity } of entries) {
    totals.set(unit, (totals.get(unit) ?? 0) + Math.round(quantity * 100))
  }
  const parts = [...totals].filter(([, cents]) => cents !== 0).map(([unit, cents]) => `${formatNumber(cents / 100)} ${unit}`)
  return parts.length ? parts.join(' · ') : '0'
}

/**
 * Foydalanuvchi yozgan sonni o'qiydi: "40 000", "10,5" va "10.5" mumkin.
 * Manfiy, 2 xonadan ortiq kasrli yoki noto'g'ri qiymatda null qaytaradi.
 * "40.000" ham rad etiladi: u 40 yoki 40 000 ekani noaniq.
 */
export function parseDecimal(input: string): number | null {
  const text = input.replace(/\s/g, '').replace(',', '.')
  return /^\d{1,12}(\.\d{1,2})?$/.test(text) ? Number(text) : null
}
