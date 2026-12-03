import { supabase } from './supabase'

// Traccar Client orqali fonda GPS (18_bosqich.sql, supabase/functions/gps).
// Ega kuryerga GPS kod yaratadi; kuryer uni Traccar Client'ga "Device identifier" qilib yozadi.

export interface GpsDeviceStatus {
  courier_id: string
  created_at: string
  last_seen_at: string | null
  last_battery: number | null
}

/** Traccar Client'dagi "Server URL" */
export const GPS_SERVER_URL = `${String(import.meta.env.VITE_SUPABASE_URL).replace(/\/+$/, '')}/functions/v1/gps`

/** Kuryer id -> holat. 18-bosqich SQL hali qo'llanmagan bo'lsa null. */
export async function fetchGpsStatus(): Promise<Map<string, GpsDeviceStatus> | null> {
  const { data, error } = await supabase.rpc('gps_devices_status')
  if (error) {
    // PGRST202: funksiya topilmadi (18_bosqich.sql qo'llanmagan)
    if (error.code === 'PGRST202') return null
    throw error
  }
  return new Map((data as GpsDeviceStatus[]).map((d) => [d.courier_id, d]))
}

/** Yangi kod (eskisi shu zahoti ishlamay qoladi). Kod bazada saqlanmaydi: faqat hozir ko'rsatiladi. */
export async function createGpsCode(courierId: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_gps_code', {
    p_courier_id: courierId,
  })
  if (error) throw error
  return data as string
}

export async function revokeGpsCode(courierId: string): Promise<void> {
  const { error } = await supabase.rpc('revoke_gps_code', {
    p_courier_id: courierId,
  })
  if (error) throw error
}
