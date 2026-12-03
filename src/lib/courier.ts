import { tashkentDayStart } from './format'
import type { Store } from './stores'
import { supabase } from './supabase'
import { isDefiniteError } from './warehouse'
import type { ProductUnit } from './warehouse'

export type PaymentMethod = 'cash' | 'card'
export type PaymentStatus = 'paid' | 'partial' | 'credit'

export interface CourierProduct {
  id: string
  name: string
  unit: ProductUnit
  items_per_unit: number
  default_price: number
  is_active: boolean
}

/** Supabase bitta so'rovda 1000 tadan ortiq qator bermaydi: qolgani sahifalab olinadi */
async function fetchAll<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query(from, from + 999)
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < 1000) return rows
  }
}

async function fetchProducts(): Promise<CourierProduct[]> {
  const { data, error } = await supabase
    .from('products')
    .select('id, name, unit, items_per_unit, default_price, is_active')
    .order('name')
    .overrideTypes<CourierProduct[], { merge: false }>()
  if (error) throw error
  return data
}

/**
 * Kuryerdagi yaroqli tovar, mahsulot birligida:
 * (berilgan − yaroqli qaytgan − sotilgan) − almashtirib berilgan butun tuxum − mashinada singan tuxum.
 * Omborga topshirilgan singan tuxum avval do'kondan olingan singanlar hisobidan, qolgani mashinada
 * singan deb olinadi (vaqt tartibida). Mashinada singan, lekin hali topshirilmagan tuxum
 * bilinmaydi, shuning uchun bu taxminiy son.
 */
export type CarStock = Map<string, number>

interface LogRow {
  product_id: string
  type: 'in' | 'out_to_courier' | 'return_good' | 'return_broken'
  quantity: number
  created_at: string
}
interface SoldRow {
  product_id: string
  quantity: number
}
interface ExchangeRow {
  product_id: string
  returned_broken_qty: number
  replaced_good_qty: number
  created_at: string
}

async function fetchCarStock(courierId: string, products: CourierProduct[]): Promise<CarStock> {
  // RLS kuryerga faqat o'z yozuvlarini ko'rsatadi, filtr esa Ega bilan bir xil ishlashi uchun
  const [logs, sold, exchanges] = await Promise.all([
    fetchAll<LogRow>((from, to) =>
      supabase.from('warehouse_logs').select('product_id, type, quantity, created_at').eq('courier_id', courierId).order('id').range(from, to),
    ),
    fetchAll<SoldRow>((from, to) =>
      supabase
        .from('order_items')
        .select('product_id, quantity, orders!inner(courier_id)')
        .eq('orders.courier_id', courierId)
        .order('id')
        .range(from, to),
    ),
    fetchAll<ExchangeRow>((from, to) =>
      supabase
        .from('egg_exchanges')
        .select('product_id, returned_broken_qty, replaced_good_qty, created_at')
        .eq('courier_id', courierId)
        .order('id')
        .range(from, to),
    ),
  ])

  // Miqdor yuzdan birlarda butun son bilan qo'shiladi (kasr xatosi bo'lmasligi uchun)
  const units = new Map<string, number>() // mahsulot birligida × 100
  const pieces = new Map<string, number>() // dona: almashtirib berilgan butun va mashinada singan
  const add = (map: Map<string, number>, id: string, value: number) => map.set(id, (map.get(id) ?? 0) + value)

  for (const log of logs) {
    const cents = Math.round(Number(log.quantity) * 100)
    if (log.type === 'out_to_courier') add(units, log.product_id, cents)
    else if (log.type === 'return_good') add(units, log.product_id, -cents)
  }
  for (const row of sold) add(units, row.product_id, -Math.round(Number(row.quantity) * 100))

  // Singan tuxum: do'kondan olingani (hali topshirilmagan) va omborga topshirilgani vaqt tartibida
  type BrokenEvent = { at: string; product: string; taken: number; returned: number; given: number }
  const events: BrokenEvent[] = [
    ...exchanges.map((e) => ({ at: e.created_at, product: e.product_id, taken: Number(e.returned_broken_qty), returned: 0, given: Number(e.replaced_good_qty) })),
    ...logs
      .filter((l) => l.type === 'return_broken')
      .map((l) => ({ at: l.created_at, product: l.product_id, taken: 0, returned: Number(l.quantity), given: 0 })),
  ].sort((a, b) => a.at.localeCompare(b.at))
  const pendingTaken = new Map<string, number>()
  for (const event of events) {
    add(pieces, event.product, -event.given)
    add(pendingTaken, event.product, event.taken)
    if (event.returned) {
      const fromStores = Math.min(event.returned, pendingTaken.get(event.product) ?? 0)
      add(pendingTaken, event.product, -fromStores)
      add(pieces, event.product, -(event.returned - fromStores))
    }
  }

  const stock: CarStock = new Map()
  for (const product of products) {
    const base = (units.get(product.id) ?? 0) / 100
    if (product.unit !== 'fletka') {
      stock.set(product.id, base)
      continue
    }
    const good = Math.round(base * product.items_per_unit) + (pieces.get(product.id) ?? 0)
    stock.set(product.id, good / product.items_per_unit)
  }
  return stock
}

/** Fletkadagi miqdor: "47 fletka 18 dona", boshqa birliklar: "12,5 kg" */
export function formatStock(quantity: number, product: Pick<CourierProduct, 'unit' | 'items_per_unit'>): string {
  if (product.unit !== 'fletka') return `${formatPlain(quantity)} ${product.unit}`
  const totalPieces = Math.round(quantity * product.items_per_unit)
  const sign = totalPieces < 0 ? '−' : ''
  const abs = Math.abs(totalPieces)
  const full = Math.floor(abs / product.items_per_unit)
  const rest = abs % product.items_per_unit
  return `${sign}${full} fletka${rest ? ` ${rest} dona` : ''}`
}

const plain = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
const formatPlain = (n: number) => plain.format(n)

// ---------------------------------------------------------------------------
// Bosh sahifa
// ---------------------------------------------------------------------------

export interface SaleItem {
  quantity: number
  unit_price: number
  line_total: number
  product: { id: string; name: string; unit: ProductUnit }
}

export interface Sale {
  id: string
  created_at: string
  total_amount: number
  paid_amount: number
  debt_amount: number
  payment_status: PaymentStatus
  payment_method: PaymentMethod | 'transfer' | null
  store: { id: string; name: string }
  items: SaleItem[]
}

export interface TodayExchange {
  store_id: string
  returned_broken_qty: number
  replaced_good_qty: number
}

export interface CourierHome {
  products: CourierProduct[]
  stock: CarStock
  sales: Sale[]
  exchanges: TodayExchange[]
  /** Qo'limdagi naqd (16-bosqich). Baza hali yangilanmagan yoki xato bo'lsa null */
  cash: number | null
}

/** Kuryer qo'lidagi naqd pul. Xato bo'lsa null: bosh sahifa baribir ochiladi */
async function fetchMyCash(): Promise<number | null> {
  const { data, error } = await supabase.rpc('my_cash')
  if (error) {
    console.warn("Qo'ldagi naqdni olib bo'lmadi:", error.message)
    return null
  }
  return Number(data ?? 0)
}

export async function fetchCourierHome(courierId: string): Promise<CourierHome> {
  const today = tashkentDayStart().toISOString()
  const products = await fetchProducts()
  const [stock, sales, exchanges, cash] = await Promise.all([
    fetchCarStock(courierId, products),
    supabase
      .from('orders')
      .select(
        'id, created_at, total_amount, paid_amount, debt_amount, payment_status, payment_method, store:stores(id, name), items:order_items(quantity, unit_price, line_total, product:products(id, name, unit))',
      )
      .eq('courier_id', courierId)
      .gte('created_at', today)
      .order('created_at', { ascending: false })
      .overrideTypes<Sale[], { merge: false }>(),
    supabase
      .from('egg_exchanges')
      .select('store_id, returned_broken_qty, replaced_good_qty')
      .eq('courier_id', courierId)
      .gte('created_at', today)
      .overrideTypes<TodayExchange[], { merge: false }>(),
    fetchMyCash(),
  ])
  if (sales.error) throw sales.error
  if (exchanges.error) throw exchanges.error
  return { products, stock, sales: sales.data, exchanges: exchanges.data, cash }
}

// ---------------------------------------------------------------------------
// Do'kondagi savdo
// ---------------------------------------------------------------------------

export interface SaleContext {
  store: Store
  products: CourierProduct[]
  /** product_id → boshlang'ich narx (mahsulotning standart narxi). Kuryer uni o'zgartiradi. */
  prices: Map<string, number>
  stock: CarStock
}

export async function fetchSaleContext(courierId: string, storeId: string): Promise<SaleContext | null> {
  const [store, products] = await Promise.all([
    supabase
      .from('stores')
      .select('id, name, owner_name, phone, address, lat, lng, total_debt, is_active')
      .eq('id', storeId)
      .maybeSingle<Store>(),
    fetchProducts(),
  ])
  if (store.error) throw store.error
  if (!store.data) return null

  // Do'konga maxsus narx yo'q (foydalanuvchi qarori, 2026-12-03): narxni kuryer sotuvda yozadi
  const active = products.filter((p) => p.is_active)
  const priceMap = new Map(active.map((p) => [p.id, Number(p.default_price)]))
  const stock = await fetchCarStock(courierId, products)
  return { store: { ...store.data, total_debt: Number(store.data.total_debt) }, products: active, prices: priceMap, stock }
}

export async function fetchStoreDebt(storeId: string): Promise<number | null> {
  const { data, error } = await supabase.from('stores').select('total_debt').eq('id', storeId).maybeSingle<{ total_debt: number }>()
  if (error || !data) return null
  return Number(data.total_debt)
}

/** So'mni tiyinga: pul butun son bilan hisoblanadi */
export const toCents = (value: number) => Math.round(value * 100)

/** Qator jami tiyinda, bazadagi round(quantity * price, 2) bilan bir xil */
export function lineCents(quantity: number, price: number): number {
  return Math.round((Math.round(quantity * 100) * Math.round(price * 100)) / 100)
}

export type StepResult = { status: 'saved' } | { status: 'rejected'; message: string } | { status: 'unknown' }

const SALE_ERRORS: Record<string, string> = {
  NOT_ALLOWED: "Bu amalga ruxsat yo'q. Chiqib, qaytadan kiring.",
  STORE_NOT_FOUND: "Do'kon topilmadi.",
  STORE_INACTIVE: "Bu do'kon nofaol. Egaga murojaat qiling.",
  INVALID_ITEMS: 'Mahsulot miqdorlarini tekshiring.',
  DUPLICATE_PRODUCT: 'Bitta mahsulot ikki marta kiritilgan.',
  PRODUCT_NOT_FOUND: 'Mahsulotlardan biri nofaol qilingan. Sahifani yangilang.',
  TOTAL_MISMATCH: "Jami summa bazadagi hisobga to'g'ri kelmadi. Sahifani yangilab, qayta kiriting.",
  // 17-bosqich: kuryer yozgan narx
  INVALID_PRICE: "Narx noto'g'ri: 0 dan katta, ko'pi bilan 2 xonali kasr bo'lsin.",
  INVALID_PAID_AMOUNT: "Berilgan pulni to'g'ri kiriting.",
  // 14-bosqich: baza kuryerdagi qoldiqni tekshiradi
  INSUFFICIENT_STOCK: "Mashinada buncha tovar yo'q. Sahifani yangilab, miqdorni tekshiring.",
  INVALID_PAYMENT_METHOD: "To'lov usulini tanlang.",
  INVALID_AMOUNT: "Qarzga to'langan summani tekshiring.",
  AMOUNT_EXCEEDS_DEBT: "Qarz o'zgargan: to'lov do'kon qarzidan ko'p bo'lib qoldi. Sahifani yangilang.",
}

function toStep(error: { code?: string; message: string } | null, what: string): StepResult {
  if (!error) return { status: 'saved' }
  console.error(`${what}:`, error.code, error.message)
  if (!isDefiniteError(error.code)) return { status: 'unknown' }
  return { status: 'rejected', message: SALE_ERRORS[error.message] ?? `${what}. Qayta urining.` }
}

/** Savdo. requestId sahifa ochiq turganda o'zgarmaydi: qayta urinish ikkinchi savdo yozmaydi. */
export async function createOrder(args: {
  requestId: string
  storeId: string
  /** unit_price — kuryer yozgan narx (17-bosqich) */
  items: { product_id: string; quantity: number; unit_price: number }[]
  expectedTotal: number
  paid: number
  method: PaymentMethod | null
}): Promise<StepResult> {
  const { error } = await supabase.rpc('create_order', {
    p_request_id: args.requestId,
    p_store_id: args.storeId,
    p_items: args.items,
    p_expected_total: args.expectedTotal,
    p_paid_amount: args.paid,
    p_payment_method: args.method,
  })
  return toStep(error, 'Savdo saqlanmadi')
}

export async function payDebt(args: { requestId: string; storeId: string; amount: number; method: PaymentMethod }): Promise<StepResult> {
  const { error } = await supabase.rpc('record_debt_payment', {
    p_request_id: args.requestId,
    p_store_id: args.storeId,
    p_amount: args.amount,
    p_payment_method: args.method,
    p_note: null,
  })
  return toStep(error, "Qarz to'lovi saqlanmadi")
}

export async function createExchange(args: {
  requestId: string
  storeId: string
  courierId: string
  productId: string
  broken: number
  good: number
}): Promise<StepResult> {
  const { error } = await supabase.from('egg_exchanges').insert({
    request_id: args.requestId,
    store_id: args.storeId,
    courier_id: args.courierId,
    product_id: args.productId,
    returned_broken_qty: args.broken,
    replaced_good_qty: args.good,
  })
  // Takroriy so'rov: shu request_id bilan yozuv avvalroq saqlangan
  if (error?.code === '23505') {
    const { data } = await supabase.from('egg_exchanges').select('id').eq('request_id', args.requestId).maybeSingle()
    if (data) return { status: 'saved' }
  }
  return toStep(error, 'Almashtirish saqlanmadi')
}

/** "Keldim" belgisi. Qo'shimcha ma'lumot: xato bo'lsa savdoga ta'sir qilmaydi. */
export async function checkIn(courierId: string, storeId: string, lat: number, lng: number): Promise<void> {
  const { error } = await supabase.from('store_visits').insert({ courier_id: courierId, store_id: storeId, check_in_lat: lat, check_in_lng: lng })
  if (error) console.error("Check-in yozilmadi:", error.code, error.message)
}

/** Brauzerdan joylashuv, bo'lmasa null (savdoni kutib qolmaslik uchun qisqa kutiladi) */
export function currentPosition(timeout = 8000): Promise<GeolocationCoordinates | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      (position) => resolve(position.coords),
      () => resolve(null),
      { enableHighAccuracy: true, timeout, maximumAge: 60000 },
    )
  })
}

// ---------------------------------------------------------------------------
// Smena va GPS
// ---------------------------------------------------------------------------

export async function setShift(on: boolean): Promise<boolean> {
  const { error } = await supabase.rpc('set_shift', { p_on: on })
  if (error) console.error('Smena o\'zgarmadi:', error.code, error.message)
  return !error
}

export async function sendLocation(courierId: string, coords: GeolocationCoordinates): Promise<void> {
  const { error } = await supabase.from('courier_locations').insert({
    courier_id: courierId,
    lat: coords.latitude,
    lng: coords.longitude,
    speed: coords.speed ?? null,
  })
  if (error) console.error('GPS yozilmadi:', error.code, error.message)
}

// ---------------------------------------------------------------------------
// Oxirgi chek: faqat shu qurilmada, qayta chop etish uchun
// ---------------------------------------------------------------------------

export interface ReceiptData {
  storeName: string
  customerName: string | null
  courierName: string
  createdAt: string
  lines: { name: string; unit: ProductUnit; quantity: number; price: number; total: number }[]
  total: number
  paidForSale: number
  paidForDebt: number
  method: PaymentMethod | null
  debtAdded: number
  oldDebt: number | null
  newDebt: number | null
  broken: number
  good: number
  /** Saqlanmay qolgan qism haqida ogohlantirish */
  warning: string | null
}

const RECEIPT_KEY = 'courier-last-receipt'

export function saveLastReceipt(receipt: ReceiptData) {
  try {
    localStorage.setItem(RECEIPT_KEY, JSON.stringify(receipt))
  } catch {
    // Saqlanmasa, chek faqat shu sahifada ko'rinadi
  }
}

export function loadLastReceipt(): ReceiptData | null {
  try {
    const text = localStorage.getItem(RECEIPT_KEY)
    return text ? (JSON.parse(text) as ReceiptData) : null
  } catch {
    return null
  }
}
