import { supabase } from './supabase'
import type { ProductUnit } from './warehouse'

// Hisobotlar: hisob bazada (15-bosqich: monthly_report, courier_activity), faqat Ega uchun.
// Bazadan NUMERIC qiymatlar son yoki matn bo'lib kelishi mumkin, shuning uchun Number() bilan o'qiladi.

export interface MonthProduct {
  product_id: string
  name: string
  unit: ProductUnit
  items_per_unit: number
  stock_in: number
  to_couriers: number
  returned_good: number
  /** Omborga topshirilgan singan tuxum, donada */
  returned_broken: number
  sold: number
  sales_total: number
  /** Do'kondan olingan singan tuxum, donada */
  exchange_broken: number
  /** Do'konga almashtirib berilgan butun tuxum, donada */
  exchange_good: number
}

export interface MonthPerson {
  user_id: string
  full_name: string
  role: 'owner' | 'courier'
  orders: number
  stores: number
  sales_total: number
  debt_added: number
  /** Qabul qilgan pul: sotuv paytida + eski qarz to'lovi */
  collected: number
}

export interface MonthReport {
  /** "2026-12" */
  month: string
  orders: number
  stores_served: number
  sales_total: number
  paid_at_sale: number
  debt_added: number
  debt_paid: number
  collected_cash: number
  collected_card: number
  collected_transfer: number
  new_stores: number
  products: MonthProduct[]
  couriers: MonthPerson[]
}

const num = (value: unknown) => Number(value ?? 0)

/** Oxirgi 12 oy, yangisi birinchi */
export async function fetchMonthlyReport(): Promise<MonthReport[]> {
  const { data, error } = await supabase.rpc('monthly_report', { p_months: 12 })
  if (error) throw error
  return ((data ?? []) as Record<string, unknown>[]).map((m) => ({
    month: String(m.month),
    orders: num(m.orders),
    stores_served: num(m.stores_served),
    sales_total: num(m.sales_total),
    paid_at_sale: num(m.paid_at_sale),
    debt_added: num(m.debt_added),
    debt_paid: num(m.debt_paid),
    collected_cash: num(m.collected_cash),
    collected_card: num(m.collected_card),
    collected_transfer: num(m.collected_transfer),
    new_stores: num(m.new_stores),
    products: ((m.products ?? []) as Record<string, unknown>[]).map((p) => ({
      product_id: String(p.product_id),
      name: String(p.name),
      unit: p.unit as ProductUnit,
      items_per_unit: num(p.items_per_unit),
      stock_in: num(p.stock_in),
      to_couriers: num(p.to_couriers),
      returned_good: num(p.returned_good),
      returned_broken: num(p.returned_broken),
      sold: num(p.sold),
      sales_total: num(p.sales_total),
      exchange_broken: num(p.exchange_broken),
      exchange_good: num(p.exchange_good),
    })),
    couriers: ((m.couriers ?? []) as Record<string, unknown>[]).map((c) => ({
      user_id: String(c.user_id),
      full_name: String(c.full_name),
      role: c.role as MonthPerson['role'],
      orders: num(c.orders),
      stores: num(c.stores),
      sales_total: num(c.sales_total),
      debt_added: num(c.debt_added),
      collected: num(c.collected),
    })),
  }))
}

export interface ActivityDay {
  /** Toshkent sanasi: "2026-12-03" */
  day: string
  first_at: string
  last_at: string
  shift_minutes: number
  /** Smena hali tugatilmagan */
  shift_open: boolean
  orders: number
  sales_total: number
}

export interface CourierActivity {
  id: string
  full_name: string
  login_id: string | null
  is_active: boolean
  is_on_shift: boolean
  created_at: string
  /** Haftalik dam olish kunlari: 0 = dushanba ... 6 = yakshanba (16-bosqich) */
  days_off: number[]
  /** Birinchi ish kuni (butun tarix bo'yicha), hali ishlamagan bo'lsa null */
  first_day: string | null
  last_day: string | null
  days: ActivityDay[]
}

/** from..to — Toshkent sanalari ("2026-01-01"), ikkalasi ham kiradi */
export async function fetchCourierActivity(from: string, to: string): Promise<CourierActivity[]> {
  const { data, error } = await supabase.rpc('courier_activity', { p_from: from, p_to: to })
  if (error) throw error
  return ((data ?? []) as Record<string, unknown>[]).map((c) => ({
    id: String(c.id),
    full_name: String(c.full_name),
    login_id: (c.login_id as string | null) ?? null,
    is_active: Boolean(c.is_active),
    is_on_shift: Boolean(c.is_on_shift),
    created_at: String(c.created_at),
    days_off: Array.isArray(c.days_off) ? (c.days_off as unknown[]).map(Number) : [],
    first_day: (c.first_day as string | null) ?? null,
    last_day: (c.last_day as string | null) ?? null,
    days: ((c.days ?? []) as Record<string, unknown>[]).map((d) => ({
      day: String(d.day),
      first_at: String(d.first_at),
      last_at: String(d.last_at),
      shift_minutes: num(d.shift_minutes),
      shift_open: Boolean(d.shift_open),
      orders: num(d.orders),
      sales_total: num(d.sales_total),
    })),
  }))
}

// ---------------------------------------------------------------------------
// Sanalar (Toshkent, "YYYY-MM-DD" ko'rinishida; Date faqat UTC usullari bilan ishlatiladi)
// ---------------------------------------------------------------------------

const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000

/** Toshkentdagi bugungi sana: "2026-12-03" */
export function tashkentToday(now = new Date()): string {
  return new Date(now.getTime() + TASHKENT_OFFSET_MS).toISOString().slice(0, 10)
}

/** Vaqt -> Toshkent sanasi */
export function tashkentDay(iso: string): string {
  return tashkentToday(new Date(iso))
}

/** "2026-12" oyining barcha kunlari */
export function monthDays(month: string): string[] {
  const [year, m] = month.split('-').map(Number)
  const count = new Date(Date.UTC(year, m, 0)).getUTCDate()
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)
}

/** Haftaning kuni: 0 = dushanba ... 6 = yakshanba */
export function weekdayIndex(day: string): number {
  return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7
}

/** "2026-12" dan n oy oldingi oy */
export function shiftMonth(month: string, n: number): string {
  const [year, m] = month.split('-').map(Number)
  const date = new Date(Date.UTC(year, m - 1 - n, 1))
  return date.toISOString().slice(0, 7)
}

const MONTH_NAMES = [
  'Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun',
  'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr',
]

/** "2026-12" -> "Dekabr 2026" */
export function monthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number)
  return `${MONTH_NAMES[m - 1]} ${year}`
}

/** "2026-12-03" -> "3-dekabr" */
export function dayLabel(day: string): string {
  const [, m, d] = day.split('-').map(Number)
  return `${d}-${MONTH_NAMES[m - 1].toLowerCase()}`
}

export type DayState = 'worked' | 'missed' | 'off' | 'none'

/**
 * Oyning har bir kuni uchun holat.
 * missed: birinchi ish kunidan keyin, bugundan oldin, ishga chiqmagan kun.
 * Bugun hali ishga chiqmagan bo'lsa, "missed" emas (kun tugamagan).
 * off: dam olish kuni (ishga chiqmagan bo'lsa). Dam olish kunida ishlagan bo'lsa — worked.
 * Nofaol kuryerda oxirgi ish kunidan keyingi kunlar hisoblanmaydi.
 */
export function monthCalendar(courier: CourierActivity, month: string, today = tashkentToday()): { day: string; state: DayState; info?: ActivityDay }[] {
  const worked = new Map(courier.days.map((d) => [d.day, d]))
  const start = courier.first_day
  const end = !courier.is_active && courier.last_day ? courier.last_day : today
  return monthDays(month).map((day) => {
    const info = worked.get(day)
    if (info) return { day, state: 'worked', info }
    if (start && day >= start && day < today && day <= end) {
      return { day, state: courier.days_off.includes(weekdayIndex(day)) ? 'off' : 'missed' }
    }
    return { day, state: 'none' }
  })
}

/** Ega kuryerning dam olish kunlarini o'zgartiradi */
export async function saveDaysOff(courierId: string, daysOff: number[]): Promise<void> {
  const { error } = await supabase
    .from('users')
    .update({ days_off: [...new Set(daysOff)].toSorted((a, b) => a - b) })
    .eq('id', courierId)
    .eq('role', 'courier')
  if (error) throw error
}

// ---------------------------------------------------------------------------
// Kassa (16-bosqich)
// ---------------------------------------------------------------------------

export interface CashDay {
  day: string
  /** Sotuv paytida olingan naqd */
  sale_cash: number
  /** Eski qarzdan olingan naqd */
  debt_cash: number
  /** Karta va o'tkazma (kassaga kirmaydi) */
  noncash: number
  /** Egaga topshirilgan */
  handed: number
}

export interface CashHandover {
  id: string
  created_at: string
  amount: number
  note: string | null
  received_by: string
}

export interface CourierCash {
  id: string
  full_name: string
  login_id: string | null
  is_active: boolean
  /** Hozir qo'lidagi naqd */
  balance: number
  days: CashDay[]
  handovers: CashHandover[]
}

export async function fetchCashReport(from: string, to: string): Promise<CourierCash[]> {
  const { data, error } = await supabase.rpc('cash_report', { p_from: from, p_to: to })
  if (error) throw error
  return ((data ?? []) as Record<string, unknown>[]).map((c) => ({
    id: String(c.id),
    full_name: String(c.full_name),
    login_id: (c.login_id as string | null) ?? null,
    is_active: Boolean(c.is_active),
    balance: num(c.balance),
    days: ((c.days ?? []) as Record<string, unknown>[]).map((d) => ({
      day: String(d.day),
      sale_cash: num(d.sale_cash),
      debt_cash: num(d.debt_cash),
      noncash: num(d.noncash),
      handed: num(d.handed),
    })),
    handovers: ((c.handovers ?? []) as Record<string, unknown>[]).map((h) => ({
      id: String(h.id),
      created_at: String(h.created_at),
      amount: num(h.amount),
      note: (h.note as string | null) ?? null,
      received_by: String(h.received_by),
    })),
  }))
}

export const HANDOVER_ERRORS: Record<string, string> = {
  AMOUNT_EXCEEDS_CASH: "Kuryer qo'lidagi naqd puldan ko'p. Sahifani yangilab, summani tekshiring.",
  INVALID_AMOUNT: "Summa noto'g'ri.",
  COURIER_NOT_FOUND: 'Kuryer topilmadi.',
  NOT_ALLOWED: "Bu amal faqat Egaga ruxsat etilgan.",
}

/** Ega kuryerdan naqd pul qabul qildi. requestId forma ochilganda bir marta yaratiladi. */
export async function recordCashHandover(requestId: string, courierId: string, amount: number, note: string): Promise<void> {
  const { error } = await supabase.rpc('record_cash_handover', {
    p_request_id: requestId,
    p_courier_id: courierId,
    p_amount: amount,
    p_note: note.trim() || null,
  })
  if (error) {
    const code = Object.keys(HANDOVER_ERRORS).find((key) => error.message?.includes(key))
    throw new Error(code ? HANDOVER_ERRORS[code] : "Saqlab bo'lmadi. Internetni tekshirib, qayta urining.", { cause: error })
  }
}

// ---------------------------------------------------------------------------
// Qarzdorlar (16-bosqich)
// ---------------------------------------------------------------------------

export interface Debtor {
  id: string
  name: string
  owner_name: string | null
  phone: string | null
  address: string | null
  is_active: boolean
  total_debt: number
  /** To'lanmagan eng eski qarz qachon yozilgan */
  oldest_unpaid_at: string | null
  last_payment_at: string | null
  last_order_at: string | null
  d0_30: number
  d31_60: number
  d61_90: number
  d90: number
}

export async function fetchDebtors(): Promise<Debtor[]> {
  const { data, error } = await supabase.rpc('debtors_report')
  if (error) throw error
  return ((data ?? []) as Record<string, unknown>[]).map((d) => ({
    id: String(d.id),
    name: String(d.name),
    owner_name: (d.owner_name as string | null) ?? null,
    phone: (d.phone as string | null) ?? null,
    address: (d.address as string | null) ?? null,
    is_active: Boolean(d.is_active),
    total_debt: num(d.total_debt),
    oldest_unpaid_at: (d.oldest_unpaid_at as string | null) ?? null,
    last_payment_at: (d.last_payment_at as string | null) ?? null,
    last_order_at: (d.last_order_at as string | null) ?? null,
    d0_30: num(d.d0_30),
    d31_60: num(d.d31_60),
    d61_90: num(d.d61_90),
    d90: num(d.d90),
  }))
}

/** Ikki Toshkent sanasi orasidagi kunlar */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}
