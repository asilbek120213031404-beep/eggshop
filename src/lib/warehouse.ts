import { formatNumber } from './format'
import { supabase } from './supabase'

export const PRODUCT_UNITS = ['fletka', 'dona', 'kg'] as const
export type ProductUnit = (typeof PRODUCT_UNITS)[number]

export type WarehouseDocType = 'in' | 'out' | 'return'
export type WarehouseLogType = 'in' | 'out_to_courier' | 'return_good' | 'return_broken'

export const DOC_LABELS: Record<WarehouseDocType, string> = {
  in: 'Kirim',
  out: 'Chiqim',
  return: 'Qaytarish',
}

export const MAX_QUANTITY = 1_000_000

/** Bazaga yoziladigan mahsulot ustunlari */
export interface ProductValues {
  name: string
  unit: ProductUnit
  items_per_unit: number
  default_price: number
  is_active: boolean
}

/** Mahsulot va uning ombordagi holati. Miqdorlar mahsulot birligida. */
export interface Product extends ProductValues {
  id: string
  stock: number
  out_today: number
  returned_good_today: number
}

interface StockRow {
  product_id: string
  stock: number
  out_today: number
  returned_good_today: number
}

export async function fetchProducts(): Promise<Product[]> {
  const [products, stock] = await Promise.all([
    supabase
      .from('products')
      .select('id, name, unit, items_per_unit, default_price, is_active')
      .order('name')
      .overrideTypes<(ProductValues & { id: string })[], { merge: false }>(),
    supabase.rpc('get_warehouse_stock'),
  ])
  if (products.error) throw products.error
  if (stock.error) throw stock.error

  const byId = new Map((stock.data as StockRow[]).map((row) => [row.product_id, row]))
  return products.data.map((product) => {
    const row = byId.get(product.id)
    return {
      ...product,
      // Qatori yo'q mahsulot ikki so'rov orasida qo'shilgan, unda hali harakat yo'q
      stock: row?.stock ?? 0,
      out_today: row?.out_today ?? 0,
      returned_good_today: row?.returned_good_today ?? 0,
    }
  })
}

/** Bazadagi kabi: ortiqcha bo'sh joysiz, kichik harfda. Kaliti bir xil nomlar bitta mahsulot. */
export function productKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase()
}

/** Mahsulot birligidagi miqdor: "300 fletka" */
export function formatQuantity(quantity: number, unit: ProductUnit): string {
  return `${formatNumber(quantity)} ${unit}`
}

/**
 * Baza so'rovni aniq rad etgan bo'lsa true, ya'ni hech narsa yozilmagan.
 * Tarmoq yoki baza bilan ulanish uzilganda (08xxx, 57Pxx) natija noma'lum.
 */
export function isDefiniteError(code: string | undefined): boolean {
  return /^(?!08|57P)[0-9A-Z]{5}$|^PGRST[123]\d\d$/.test(code ?? '')
}

export interface CourierOption {
  id: string
  full_name: string
  is_active: boolean
}

export async function fetchCourierOptions(): Promise<CourierOption[]> {
  const { data, error } = await supabase
    .from('users')
    .select('id, full_name, is_active')
    .eq('role', 'courier')
    .order('full_name')
    .overrideTypes<CourierOption[], { merge: false }>()
  if (error) throw error
  return data
}

export interface WarehouseDocSummary {
  id: string
  doc_number: string
  type: WarehouseDocType
  customer_name: string | null
  created_at: string
  courier: { full_name: string } | null
}

// warehouse_docs da users ga ikkita FK bor, shuning uchun FK nomi yoziladi
const DOC_SUMMARY_COLUMNS =
  'id, doc_number, type, customer_name, created_at, courier:users!warehouse_docs_courier_id_fkey(full_name)'

export async function fetchRecentDocs(): Promise<WarehouseDocSummary[]> {
  const { data, error } = await supabase
    .from('warehouse_docs')
    .select(DOC_SUMMARY_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(10)
    .overrideTypes<WarehouseDocSummary[], { merge: false }>()
  if (error) throw error
  return data
}

export interface WarehouseDocItem {
  id: string
  type: WarehouseLogType
  quantity: number
  product: { name: string; unit: ProductUnit }
}

export interface WarehouseDoc extends WarehouseDocSummary {
  note: string | null
  creator: { full_name: string } | null
  items: WarehouseDocItem[]
}

export interface HistoryItem {
  type: WarehouseLogType
  quantity: number
  product: { name: string; unit: ProductUnit }
}

export interface HistoryDoc extends WarehouseDocSummary {
  items: HistoryItem[]
}

export const HISTORY_LIMIT = 300

/** Cheklar va ularning mahsulotlari, yangisi birinchi. `from` dan boshlab, eng ko'pi HISTORY_LIMIT ta. */
export async function fetchHistory(from: Date, type: WarehouseDocType | null): Promise<HistoryDoc[]> {
  let query = supabase
    .from('warehouse_docs')
    .select(
      `${DOC_SUMMARY_COLUMNS},
      items:warehouse_logs!warehouse_logs_doc_id_fkey(type, quantity, product:products(name, unit))`,
    )
    .gte('created_at', from.toISOString())
  if (type) query = query.eq('type', type)
  const { data, error } = await query
    .order('created_at', { ascending: false })
    .limit(HISTORY_LIMIT)
    .overrideTypes<HistoryDoc[], { merge: false }>()
  if (error) throw error
  return data
}

/** Chek topilmasa null */
export async function fetchDoc(id: string): Promise<WarehouseDoc | null> {
  const { data, error } = await supabase
    .from('warehouse_docs')
    .select(
      `${DOC_SUMMARY_COLUMNS}, note,
      creator:users!warehouse_docs_created_by_fkey(full_name),
      items:warehouse_logs!warehouse_logs_doc_id_fkey(id, type, quantity, product:products(name, unit))`,
    )
    .eq('id', id)
    .maybeSingle()
    .overrideTypes<WarehouseDoc, { merge: false }>()
  if (error) throw error
  return data
}

export interface NewDocItem {
  product_id: string
  /** Mahsulot birligida, `broken` bo'lsa DONADA */
  quantity: number
  broken: boolean
}

export interface NewDoc {
  /** Bitta chek uchun bir marta yaratiladi, qayta urinishda o'zgarmaydi */
  requestId: string
  type: WarehouseDocType
  items: NewDocItem[]
  courierId: string | null
  customerName: string
  note: string
}

export type SaveDocResult =
  | { status: 'saved'; id: string }
  | { status: 'rejected'; code: string; message: string }
  /** Chek yozilgan bo'lishi mumkin: faqat shu so'rovning o'zi qayta yuboriladi */
  | { status: 'unknown' }

const DOC_ERRORS: Record<string, string> = {
  NOT_ALLOWED: "Chekni faqat Ega yoza oladi. Chiqib, qaytadan kiring.",
  INVALID_COURIER: "Kuryerni tanlang. Bloklangan kuryerga yuk berib bo'lmaydi.",
  INVALID_CUSTOMER: "Mijoz ismi 100 belgidan oshmasin.",
  INVALID_NOTE: "Izoh 500 belgidan oshmasin.",
  INVALID_ITEMS: "Mahsulot va miqdorlarni tekshiring.",
  DUPLICATE_PRODUCT: "Bitta mahsulot ikki marta kiritilgan.",
  PRODUCT_NOT_FOUND: "Mahsulotlardan biri topilmadi yoki nofaol.",
  INSUFFICIENT_STOCK: "Omborda buncha mahsulot yo'q. Qoldiqlar yangilandi, miqdorni tekshiring.",
  INVALID_NAME: "Mahsulot nomini kiriting (100 belgigacha).",
  INVALID_UNIT: "Yangi mahsulotning birligini tanlang.",
  INVALID_ITEMS_PER_UNIT: "Bitta fletkadagi tuxum soni 2 dan 1000 gacha butun son bo'lsin.",
  INVALID_PRICE: "Yangi mahsulot narxini to'g'ri kiriting.",
  UNIT_MISMATCH: "Shu nomli mahsulot boshqa birlikda bor. Ro'yxat yangilandi, qatorlarni tekshiring.",
}

export function saveDoc(doc: NewDoc): Promise<SaveDocResult> {
  return callDocRpc('create_warehouse_doc', {
    p_request_id: doc.requestId,
    p_type: doc.type,
    p_items: doc.items,
    p_courier_id: doc.courierId,
    p_customer_name: doc.customerName,
    p_note: doc.note,
  })
}

/** Kirim qatori. Shu nomli mahsulot bo'lmasa, `newProduct` bo'yicha yangisi ochiladi. */
export interface StockInItem {
  name: string
  /** Mahsulot birligida */
  quantity: number
  newProduct?: { unit: ProductUnit; items_per_unit: number; default_price: number }
}

/** Kirim (KR cheki). Nomi bir xil mahsulotga miqdor qo'shiladi, ikkinchi mahsulot ochilmaydi. */
export function saveStockIn(requestId: string, items: StockInItem[], note: string): Promise<SaveDocResult> {
  return callDocRpc('create_stock_in', {
    p_request_id: requestId,
    p_items: items.map(({ name, quantity, newProduct }) => ({ name, quantity, ...newProduct })),
    p_note: note,
  })
}

async function callDocRpc(fn: string, args: Record<string, unknown>): Promise<SaveDocResult> {
  const { data, error } = await supabase.rpc(fn, args)

  if (error) {
    console.error('Chekni saqlashda xato:', error.code, error.message)
    if (!isDefiniteError(error.code)) return { status: 'unknown' }
    return {
      status: 'rejected',
      code: error.message,
      message: DOC_ERRORS[error.message] ?? "Chek saqlanmadi. Sahifani yangilab, qayta urining.",
    }
  }

  const id: unknown = data?.id
  return typeof id === 'string' ? { status: 'saved', id } : { status: 'unknown' }
}
