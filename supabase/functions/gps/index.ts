// Traccar Client (Android/iOS) dan GPS nuqtalarini qabul qiladi.
// Talab: 18_bosqich.sql bazada qo'llangan bo'lishi kerak.
//
// Traccar Client sozlamasi:
//   Server URL        = https://<loyiha>.supabase.co/functions/v1/gps
//   Device identifier = Ega ilovasida kuryerga yaratilgan GPS kod
//
// Traccar har bir nuqtani alohida yuboradi (POST, form-urlencoded yoki query):
//   id, lat, lon, timestamp (Unix soniya), speed (uzel), accuracy, batt, ...
// 2xx javob = qabul qilindi, aks holda Traccar nuqtani saqlab, keyinroq qayta yuboradi.
// Shuning uchun faqat vaqtinchalik server xatosida 500 qaytariladi; noto'g'ri kod yoki
// smenadan tashqari nuqta 200 bilan "yutiladi", aks holda navbat abadiy tiqilib qoladi.
//
// "Verify JWT" o'chiriladi: Traccar token yubora olmaydi, qurilma GPS kod bilan aniqlanadi.
import { createClient } from 'npm:@supabase/supabase-js@2'

const MAX_BODY = 4096
// Bundan yomon aniqlikdagi (metr) nuqta saqlanmaydi: telefon GPS o'rniga Wi-Fi/IP bo'yicha taxminiy joy bergan
const MAX_ACCURACY_M = 150
const KNOTS_TO_MS = 1 / 1.943844

function text(status: number, body: string) {
  return new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}

// Avval yangi secret kalit, bo'lmasa eski service_role kaliti olinadi (create-courier bilan bir xil).
function getSecretKey(): string | undefined {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS')
  if (keys) {
    try {
      const defaultKey = JSON.parse(keys).default
      if (typeof defaultKey === 'string' && defaultKey) return defaultKey
    } catch {
      console.error('SUPABASE_SECRET_KEYS JSON emas')
    }
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
}

function num(value: string | null | undefined): number | null {
  if (value == null || value.trim() === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/** Unix soniya, millisoniya yoki ISO matn -> ISO. Tushunarsiz bo'lsa null (server vaqti olinadi). */
export function parseTimestamp(value: string | null | undefined): string | null {
  if (value == null || value.trim() === '') return null
  const n = num(value)
  const ms = n == null ? Date.parse(value) : n > 1e12 ? n : n * 1000
  if (!Number.isFinite(ms) || ms <= 0) return null
  return new Date(ms).toISOString()
}

/** Query va form/JSON tanadagi maydonlar bitta ro'yxatga yig'iladi (tanadagisi ustun) */
async function readParams(req: Request): Promise<Map<string, string> | 'TOO_LARGE'> {
  const params = new Map<string, string>()
  for (const [k, v] of new URL(req.url).searchParams) params.set(k, v)
  if (req.method !== 'POST') return params

  const raw = await req.text()
  if (raw.length > MAX_BODY) return 'TOO_LARGE'
  const type = req.headers.get('Content-Type') ?? ''
  if (type.includes('application/json')) {
    try {
      const body = JSON.parse(raw)
      // Traccar'ning JSON formati: { device_id, location: { coords: {...}, timestamp, battery } }
      const loc = body?.location ?? body
      const coords = loc?.coords ?? loc
      const put = (k: string, v: unknown) => {
        if (typeof v === 'string' || typeof v === 'number') params.set(k, String(v))
      }
      put('id', body?.device_id ?? body?.id)
      put('lat', coords?.latitude ?? coords?.lat)
      put('lon', coords?.longitude ?? coords?.lon)
      put('speed', coords?.speed)
      put('accuracy', coords?.accuracy)
      put('timestamp', loc?.timestamp)
      put('batt', typeof loc?.battery?.level === 'number' ? loc.battery.level * 100 : loc?.batt)
    } catch {
      // Tushunarsiz tana: query'dagi maydonlar bilan davom etiladi
    }
  } else {
    for (const [k, v] of new URLSearchParams(raw)) params.set(k, v)
  }
  return params
}

async function handle(req: Request): Promise<Response> {
  if (req.method !== 'POST' && req.method !== 'GET') return text(405, 'METHOD_NOT_ALLOWED')

  const params = await readParams(req)
  if (params === 'TOO_LARGE') return text(413, 'TOO_LARGE')

  const token = (params.get('id') ?? params.get('deviceid') ?? '').trim()
  if (!token) return text(200, 'NO_DEVICE_ID')

  const lat = num(params.get('lat'))
  const lon = num(params.get('lon') ?? params.get('lng'))
  const knots = num(params.get('speed'))
  const battery = num(params.get('batt') ?? params.get('battery'))
  const accuracy = num(params.get('accuracy'))
  // Aniqligi past nuqta: koordinatasiz yuboriladi, baza faqat "oxirgi signal" va batareyani yangilaydi
  const lowAccuracy = accuracy !== null && accuracy > MAX_ACCURACY_M

  const url = Deno.env.get('SUPABASE_URL')
  const secretKey = getSecretKey()
  if (!url || !secretKey) {
    console.error('Supabase URL yoki secret kalit topilmadi')
    return text(500, 'SERVER_ERROR')
  }

  const admin = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })

  const { data, error } = await admin.rpc('gps_ingest', {
    p_token: token,
    p_lat: lowAccuracy ? null : lat,
    p_lng: lowAccuracy ? null : lon,
    p_recorded_at: parseTimestamp(params.get('timestamp')),
    p_speed: knots == null ? null : knots * KNOTS_TO_MS,
    p_battery: battery,
  })
  if (error) {
    // Bazaga ulanish xatosi: Traccar nuqtani saqlab, keyinroq qayta yuboradi
    console.error('gps_ingest xatosi:', error.code, error.message)
    return text(500, 'SERVER_ERROR')
  }

  return text(200, lowAccuracy && data === 'INVALID' ? 'LOW_ACCURACY' : String(data))
}

Deno.serve(async (req) => {
  try {
    return await handle(req)
  } catch (e) {
    console.error('Kutilmagan xato:', e instanceof Error ? e.message : e)
    return text(500, 'SERVER_ERROR')
  }
})
