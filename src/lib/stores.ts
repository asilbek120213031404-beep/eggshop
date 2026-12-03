import { formatNumber } from './format'
import { supabase } from './supabase'
import { isDefiniteError } from './warehouse'

/** Bazaga yoziladigan do'kon ustunlari. total_debt ni faqat RPC'lar o'zgartiradi. */
export interface StoreValues {
  name: string
  owner_name: string | null
  phone: string | null
  address: string | null
  lat: number | null
  lng: number | null
  is_active: boolean
}

export interface Store extends StoreValues {
  id: string
  total_debt: number
}

const STORE_COLUMNS = 'id, name, owner_name, phone, address, lat, lng, total_debt, is_active'

export function formatMoney(value: number): string {
  return `${formatNumber(value)} so'm`
}

export async function fetchStores(): Promise<Store[]> {
  const { data, error } = await supabase
    .from('stores')
    .select(STORE_COLUMNS)
    .order('name')
    .overrideTypes<Store[], { merge: false }>()
  if (error) throw error
  return data
}

export interface OpeningDebt {
  amount: number
  note: string | null
}

export interface StorePayment {
  id: string
  amount: number
  payment_method: 'cash' | 'card' | 'transfer'
  note: string | null
  created_at: string
  receiver: { full_name: string } | null
}

export interface StoreOrder {
  id: string
  total_amount: number
  paid_amount: number
  debt_amount: number
  created_at: string
  courier: { full_name: string } | null
}

export interface StoreDetails {
  store: Store
  openingDebt: OpeningDebt | null
  payments: StorePayment[]
  orders: StoreOrder[]
}

/** Do'kon topilmasa null */
export async function fetchStoreDetails(id: string): Promise<StoreDetails | null> {
  const [store, opening, payments, orders] = await Promise.all([
    supabase.from('stores').select(STORE_COLUMNS).eq('id', id).maybeSingle().overrideTypes<Store, { merge: false }>(),
    supabase
      .from('store_opening_debts')
      .select('amount, note')
      .eq('store_id', id)
      .maybeSingle()
      .overrideTypes<OpeningDebt, { merge: false }>(),
    supabase
      .from('debt_payments')
      .select('id, amount, payment_method, note, created_at, receiver:users!debt_payments_courier_id_fkey(full_name)')
      .eq('store_id', id)
      .order('created_at', { ascending: false })
      .limit(10)
      .overrideTypes<StorePayment[], { merge: false }>(),
    supabase
      .from('orders')
      .select('id, total_amount, paid_amount, debt_amount, created_at, courier:users!orders_courier_id_fkey(full_name)')
      .eq('store_id', id)
      .order('created_at', { ascending: false })
      .limit(10)
      .overrideTypes<StoreOrder[], { merge: false }>(),
  ])
  for (const result of [store, opening, payments, orders]) {
    if (result.error) throw result.error
  }
  if (!store.data) return null

  return {
    store: store.data,
    openingDebt: opening.data,
    payments: payments.data ?? [],
    orders: orders.data ?? [],
  }
}

export type SaveResult =
  | { status: 'saved' }
  | { status: 'rejected'; message: string }
  /** So'rov bazaga yetib borgan bo'lishi mumkin */
  | { status: 'unknown' }

const ERRORS: Record<string, string> = {
  NOT_ALLOWED: "Bu amalga ruxsat yo'q. Chiqib, qaytadan kiring.",
  STORE_NOT_FOUND: "Do'kon topilmadi.",
  INVALID_AMOUNT: "Summani to'g'ri kiriting, masalan: 150000",
  AMOUNT_EXCEEDS_DEBT: "To'lov do'konning qarzidan ko'p bo'lmasin.",
  INVALID_PAYMENT_METHOD: "To'lov usulini tanlang.",
  OPENING_DEBT_TOO_LOW:
    "Eski qarzni bunchalik kamaytirib bo'lmaydi: uning bir qismi allaqachon to'langan.",
}

function toResult(error: { code?: string; message: string } | null, what: string): SaveResult {
  if (!error) return { status: 'saved' }
  console.error(`${what}:`, error.code, error.message)
  if (!isDefiniteError(error.code)) return { status: 'unknown' }
  return {
    status: 'rejected',
    message: ERRORS[error.message] ?? ERRORS[error.code ?? ''] ?? `${what}. Sahifani yangilab, qayta urining.`,
  }
}

/** Yangi do'kon: id qaytaradi */
export async function createStore(values: Omit<StoreValues, 'is_active'>): Promise<SaveResult & { id?: string }> {
  const { data, error } = await supabase.from('stores').insert(values).select('id').single()
  const result = toResult(error, "Do'kon saqlanmadi")
  return result.status === 'saved' ? { ...result, id: data?.id as string } : result
}

export async function updateStore(id: string, values: StoreValues): Promise<SaveResult> {
  const { error } = await supabase.from('stores').update(values).eq('id', id).select('id').single()
  return toResult(error, "Do'kon saqlanmadi")
}

/** Eski qarzni yig'ish. requestId forma ochiq turganda o'zgarmaydi: qayta urinish ikki marta yozmaydi. */
export async function recordDebtPayment(payment: {
  requestId: string
  storeId: string
  amount: number
  method: 'cash' | 'card'
  note: string
}): Promise<SaveResult> {
  const { error } = await supabase.rpc('record_debt_payment', {
    p_request_id: payment.requestId,
    p_store_id: payment.storeId,
    p_amount: payment.amount,
    p_payment_method: payment.method,
    p_note: payment.note.trim() || null,
  })
  return toResult(error, "To'lov saqlanmadi")
}

/** Tizimdan oldingi qarzning TO'LIQ summasi. Bir xil summani qayta yuborish qarzni oshirmaydi. */
export async function setOpeningDebt(storeId: string, amount: number, note: string): Promise<SaveResult> {
  const { error } = await supabase.rpc('set_opening_debt', {
    p_store_id: storeId,
    p_amount: amount,
    p_note: note.trim() || null,
  })
  return toResult(error, "Eski qarz saqlanmadi")
}

/** "41.311, 69.279" yoki Google Maps'dan olingan "41.311,69.279". Noto'g'ri bo'lsa undefined, bo'sh bo'lsa null. */
export function parseCoordinates(input: string): { lat: number; lng: number } | null | undefined {
  const text = input.trim()
  if (!text) return null
  const match = /^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/.exec(text)
  if (!match) return undefined
  const lat = Number(match[1]), lng = Number(match[2])
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return undefined
  return { lat, lng }
}

export function mapUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat},${lng}`
}
