import { tashkentDayStart } from './format'
import { supabase } from './supabase'
import { fetchProducts, fetchRecentDocs } from './warehouse'
import type { Product, ProductUnit, WarehouseDocSummary, WarehouseLogType } from './warehouse'

export interface DashboardCourier {
  id: string
  full_name: string
  is_on_shift: boolean
  /** Bugun ombordan necha marta yuk olgan (CH cheklari) */
  tripsToday: number
}

export interface DashboardData {
  products: Product[]
  /** Bugungi ombor harakatlari: miqdor mahsulot birligida, singani donada */
  todayLogs: { type: WarehouseLogType; quantity: number; unit: ProductUnit }[]
  tripsToday: number
  couriers: DashboardCourier[]
  salesToday: { count: number; total: number; paid: number; debt: number }
  storesDebt: { total: number; debtors: number }
  recentDocs: WarehouseDocSummary[]
}

const cents = (value: number) => Math.round(value * 100)

export async function fetchDashboard(): Promise<DashboardData> {
  const today = tashkentDayStart().toISOString()
  const [products, recentDocs, logs, trips, couriers, orders, stores] = await Promise.all([
    fetchProducts(),
    fetchRecentDocs(),
    supabase
      .from('warehouse_logs')
      .select('type, quantity, product:products(unit)')
      .gte('created_at', today)
      .overrideTypes<{ type: WarehouseLogType; quantity: number; product: { unit: ProductUnit } }[], { merge: false }>(),
    supabase
      .from('warehouse_docs')
      .select('courier_id')
      .eq('type', 'out')
      .gte('created_at', today)
      .overrideTypes<{ courier_id: string }[], { merge: false }>(),
    supabase
      .from('users')
      .select('id, full_name, is_on_shift')
      .eq('role', 'courier')
      .eq('is_active', true)
      .order('full_name')
      .overrideTypes<{ id: string; full_name: string; is_on_shift: boolean }[], { merge: false }>(),
    supabase
      .from('orders')
      .select('total_amount, paid_amount, debt_amount')
      .gte('created_at', today)
      .overrideTypes<{ total_amount: number; paid_amount: number; debt_amount: number }[], { merge: false }>(),
    supabase
      .from('stores')
      .select('total_debt')
      .overrideTypes<{ total_debt: number }[], { merge: false }>(),
  ])
  for (const result of [logs, trips, couriers, orders, stores]) {
    if (result.error) throw result.error
  }

  const tripsBy = new Map<string, number>()
  for (const { courier_id } of trips.data ?? []) tripsBy.set(courier_id, (tripsBy.get(courier_id) ?? 0) + 1)

  const sum = (rows: Record<string, number>[], key: string) => rows.reduce((total, row) => total + cents(row[key]), 0) / 100
  const orderRows = orders.data ?? []
  const debts = (stores.data ?? []).map((store) => store.total_debt)

  return {
    products,
    todayLogs: (logs.data ?? []).map((log) => ({ type: log.type, quantity: log.quantity, unit: log.product.unit })),
    tripsToday: trips.data?.length ?? 0,
    couriers: (couriers.data ?? []).map((courier) => ({ ...courier, tripsToday: tripsBy.get(courier.id) ?? 0 })),
    salesToday: {
      count: orderRows.length,
      total: sum(orderRows, 'total_amount'),
      paid: sum(orderRows, 'paid_amount'),
      debt: sum(orderRows, 'debt_amount'),
    },
    storesDebt: {
      total: debts.reduce((total, debt) => total + cents(debt), 0) / 100,
      debtors: debts.filter((debt) => debt > 0).length,
    },
    recentDocs,
  }
}
