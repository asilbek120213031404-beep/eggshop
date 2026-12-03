import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from './supabase'

export interface NewCourier {
  full_name: string
  phone: string
  password: string
}

type CreateCourierResult =
  | { ok: true; loginId: string }
  | { ok: false; message: string }

const ERROR_MESSAGES: Record<string, string> = {
  NOT_AUTHENTICATED: "Sessiya tugagan. Chiqib, qaytadan kiring.",
  NOT_ALLOWED: "Faqat Ega kuryer qo'sha oladi.",
  INVALID_NAME: "Ism-familiyani kiriting (100 belgigacha).",
  INVALID_PHONE: "Telefonni +998901234567 ko'rinishida kiriting.",
  INVALID_PASSWORD: "Parol kamida 8 belgi bo'lsin va juda uzun bo'lmasin.",
  WEAK_PASSWORD: "Parol juda oddiy. Murakkabroq parol kiriting.",
  PHONE_EXISTS: "Bu telefon raqami band. Kuryerlar ro'yxatini tekshiring.",
}

// So'rov serverga yetib borgan bo'lishi mumkin, shuning uchun avval ro'yxat tekshiriladi
const UNKNOWN_ERROR =
  "Natija noma'lum. Qayta urinishdan oldin kuryerlar ro'yxatini tekshiring."

export async function createCourier(courier: NewCourier): Promise<CreateCourierResult> {
  const { data, error } = await supabase.functions.invoke('create-courier', { body: courier })

  if (error instanceof FunctionsHttpError) {
    let code: unknown
    try {
      code = (await (error.context as Response).json()).error
    } catch {
      // Javob JSON emas: quyidagi umumiy xabar ko'rsatiladi
    }
    const message = typeof code === 'string' ? ERROR_MESSAGES[code] : undefined
    return { ok: false, message: message ?? "Kuryer qo'shilmadi. Edge Function loglarini tekshiring." }
  }

  if (error || typeof data?.login_id !== 'string') {
    return { ok: false, message: UNKNOWN_ERROR }
  }

  return { ok: true, loginId: data.login_id }
}
