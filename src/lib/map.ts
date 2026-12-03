import { isInRegion } from './samarkandRegion'
import { supabase } from './supabase'

// Ega uchun GPS xaritasi. Kuryer smenada bo'lsa, har 60 soniyada joylashuv yuboradi
// (CourierApp: useGpsTracking). Ega barcha yozuvlarni ko'radi (RLS: courier_locations_select).

export interface MapCourier {
  id: string
  full_name: string
  login_id: string | null
  is_on_shift: boolean
  /** Oxirgi yuborilgan joylashuv, hali bo'lmasa null */
  last: { lat: number; lng: number; speed: number | null; recorded_at: string } | null
}

export interface MapStore {
  id: string
  name: string
  address: string | null
  lat: number
  lng: number
  total_debt: number
  is_active: boolean
}

export interface MapOverview {
  couriers: MapCourier[]
  stores: MapStore[]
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

export async function fetchMapOverview(): Promise<MapOverview> {
  const [couriers, stores] = await Promise.all([
    supabase
      .from('users')
      .select('id, full_name, login_id, is_on_shift')
      .eq('role', 'courier')
      .eq('is_active', true)
      .order('full_name')
      .overrideTypes<Omit<MapCourier, 'last'>[], { merge: false }>(),
    supabase
      .from('stores')
      .select('id, name, address, lat, lng, total_debt, is_active')
      .not('lat', 'is', null)
      .not('lng', 'is', null)
      .order('name')
      .overrideTypes<MapStore[], { merge: false }>(),
  ])
  if (couriers.error) throw couriers.error
  if (stores.error) throw stores.error

  // Har bir kuryerning oxirgi nuqtalari alohida so'rov (indeks: courier_id, recorded_at DESC).
  // Viloyatdan tashqaridagi noto'g'ri nuqtalar (IP bo'yicha joylashuv) o'tkazib yuboriladi.
  const last = await Promise.all(
    couriers.data.map(async (c) => {
      const { data, error } = await supabase
        .from('courier_locations')
        .select('lat, lng, speed, recorded_at')
        .eq('courier_id', c.id)
        .order('recorded_at', { ascending: false })
        .limit(10)
        .overrideTypes<NonNullable<MapCourier['last']>[], { merge: false }>()
      if (error) throw error
      return data.find((p) => isInRegion(p.lat, p.lng)) ?? null
    }),
  )

  return {
    couriers: couriers.data.map((c, i) => ({ ...c, last: last[i] })),
    stores: stores.data.map((s) => ({ ...s, lat: Number(s.lat), lng: Number(s.lng), total_debt: Number(s.total_debt) })),
  }
}

export interface RoutePoint {
  lat: number
  lng: number
  speed: number | null
  recorded_at: string
}

export interface RouteVisit {
  id: string
  checked_in_at: string
  lat: number
  lng: number
  store: { id: string; name: string } | null
}

export interface CourierRoute {
  points: RoutePoint[]
  visits: RouteVisit[]
}

const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000

/** Toshkent sanasi ("2026-12-03") -> shu kun boshi va keyingi kun boshi (UTC ISO) */
function dayRange(day: string): [string, string] {
  const [y, m, d] = day.split('-').map(Number)
  const start = Date.UTC(y, m - 1, d) - TASHKENT_OFFSET_MS
  return [new Date(start).toISOString(), new Date(start + 86_400_000).toISOString()]
}

/** Kuryerning bir kunlik yo'li va do'konlarga kirgan joylari */
export async function fetchCourierRoute(courierId: string, day: string): Promise<CourierRoute> {
  const [from, to] = dayRange(day)
  const [points, visits] = await Promise.all([
    fetchAll<RoutePoint>((a, b) =>
      supabase
        .from('courier_locations')
        .select('lat, lng, speed, recorded_at')
        .eq('courier_id', courierId)
        .gte('recorded_at', from)
        .lt('recorded_at', to)
        .order('recorded_at')
        .range(a, b)
        .overrideTypes<RoutePoint[], { merge: false }>(),
    ),
    supabase
      .from('store_visits')
      .select('id, checked_in_at, lat:check_in_lat, lng:check_in_lng, store:stores(id, name)')
      .eq('courier_id', courierId)
      .gte('checked_in_at', from)
      .lt('checked_in_at', to)
      .order('checked_in_at')
      .overrideTypes<RouteVisit[], { merge: false }>(),
  ])
  if (visits.error) throw visits.error
  return { points: cleanRoute(points), visits: visits.data }
}

/** Ikki nuqta orasidagi bunday tezlikdan (m/s, ~200 km/soat) katta sakrash GPS xatosi hisoblanadi */
const MAX_JUMP_SPEED = 55

function jumpSpeed(a: RoutePoint, b: RoutePoint): number {
  const seconds = Math.max(1, Math.abs(Date.parse(b.recorded_at) - Date.parse(a.recorded_at)) / 1000)
  return distanceMeters(a.lat, a.lng, b.lat, b.lng) / seconds
}

/**
 * Noto'g'ri nuqtalarni olib tashlaydi:
 * - viloyat chegarasidan tashqaridagilar (masalan, telefon GPS o'rniga IP bo'yicha Toshkentni bergan);
 * - yakka "sakrashlar": oldingi va keyingi nuqtadan ham imkonsiz tezlikda uzoq turgan nuqta.
 */
export function cleanRoute(points: RoutePoint[]): RoutePoint[] {
  const inside = points.filter((p) => isInRegion(p.lat, p.lng))
  return inside.filter((p, i) => {
    const prev = inside[i - 1]
    const next = inside[i + 1]
    const fromPrev = prev ? jumpSpeed(prev, p) > MAX_JUMP_SPEED : false
    const toNext = next ? jumpSpeed(p, next) > MAX_JUMP_SPEED : false
    // Chekkadagi nuqta: bitta qo'shni bilan solishtiriladi
    if (!prev || !next) return !(fromPrev || toNext)
    return !(fromPrev && toNext)
  })
}

/** Ikki nuqta orasidagi masofa, metrda */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a))
}

/** Yo'l uzunligi. 25 m dan kichik sakrashlar (GPS titrashi) hisoblanmaydi. */
export function routeLength(points: RoutePoint[]): number {
  let total = 0
  for (let i = 1; i < points.length; i++) {
    const step = distanceMeters(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng)
    if (step >= 25) total += step
  }
  return total
}

/** "hozirgina", "5 daq oldin", "2 soat oldin" yoki null (bir kundan eski) */
export function agoText(iso: string, now = Date.now()): string | null {
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000)
  if (minutes < 1) return 'hozirgina'
  if (minutes < 60) return `${minutes} daq oldin`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} soat oldin`
  return null
}

/** Joylashuv shuncha daqiqadan eski bo'lsa, smenadagi kuryer uchun ogohlantirish chiqadi */
export const STALE_MINUTES = 5
