import { createClient } from '@supabase/supabase-js'

const url: string | undefined = import.meta.env.VITE_SUPABASE_URL
const anonKey: string | undefined = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error(
    "VITE_SUPABASE_URL yoki VITE_SUPABASE_ANON_KEY topilmadi. Env faylini tekshirib, serverni qayta ishga tushiring.",
  )
}

export const supabase = createClient(url, anonKey)
