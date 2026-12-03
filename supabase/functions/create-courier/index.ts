// Ega uchun: yangi kuryer akkauntini yaratadi va avtomatik kuryer ID qaytaradi.
// Talab: 10_bosqich.sql va 11_bosqich.sql bazada qo'llangan bo'lishi kerak.
//
// "Verify JWT" o'chiriladi: token va Ega roli shu kodning o'zida tekshiriladi.
import { createClient } from 'npm:@supabase/supabase-js@2'

// src/lib/courierLogin.ts dagi qiymat bilan BIR XIL bo'lishi shart
const COURIER_EMAIL_DOMAIN = 'courier.invalid'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

// Avval yangi secret kalit, bo'lmasa eski service_role kaliti olinadi.
// Ikkalasini ham Supabase beradi, qo'lda qo'shish shart emas.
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

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json(405, { error: 'METHOD_NOT_ALLOWED' })

  const url = Deno.env.get('SUPABASE_URL')
  const secretKey = getSecretKey()
  if (!url || !secretKey) {
    console.error('Supabase URL yoki secret kalit topilmadi')
    return json(500, { error: 'SERVER_ERROR' })
  }

  const admin = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })

  // 1. So'rovni kim yubordi?
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return json(401, { error: 'NOT_AUTHENTICATED' })

  const { data: auth, error: authError } = await admin.auth.getUser(token)
  if (authError || !auth.user) return json(401, { error: 'NOT_AUTHENTICATED' })

  // 2. U faol Egami?
  const { data: owner, error: ownerError } = await admin
    .from('users')
    .select('id')
    .eq('auth_user_id', auth.user.id)
    .eq('role', 'owner')
    .eq('is_active', true)
    .maybeSingle()
  if (ownerError) {
    console.error('Egani tekshirishda xato:', ownerError.code, ownerError.message)
    return json(500, { error: 'SERVER_ERROR' })
  }
  if (!owner) return json(403, { error: 'NOT_ALLOWED' })

  // 3. Ma'lumotlarni tekshirish
  let body: Record<string, unknown> | null
  try {
    body = await req.json()
  } catch {
    return json(400, { error: 'INVALID_BODY' })
  }

  const fullName = typeof body?.full_name === 'string' ? body.full_name.trim() : ''
  const phone = typeof body?.phone === 'string' ? body.phone.replace(/[\s()-]/g, '') : ''
  const password = typeof body?.password === 'string' ? body.password : ''

  if (!fullName || fullName.length > 100) return json(400, { error: 'INVALID_NAME' })
  if (!/^\+998\d{9}$/.test(phone)) return json(400, { error: 'INVALID_PHONE' })
  // Yuqori chegara bayt hisobida: parol xeshi (bcrypt) 72 baytgacha ishlaydi
  if (password.length < 8 || new TextEncoder().encode(password).length > 72) {
    return json(400, { error: 'INVALID_PASSWORD' })
  }

  const { data: samePhone, error: phoneError } = await admin
    .from('users')
    .select('id')
    .eq('phone', phone)
    .maybeSingle()
  if (phoneError) {
    console.error('Telefonni tekshirishda xato:', phoneError.code, phoneError.message)
    return json(500, { error: 'SERVER_ERROR' })
  }
  if (samePhone) return json(409, { error: 'PHONE_EXISTS' })

  // 4. Avtomatik kuryer ID
  const { data: loginId, error: loginIdError } = await admin.rpc('next_courier_login_id')
  if (loginIdError || typeof loginId !== 'string') {
    console.error('Kuryer ID olishda xato:', loginIdError?.code, loginIdError?.message)
    return json(500, { error: 'SERVER_ERROR' })
  }

  // 5. Auth akkaunti. Bu email'ga hech qachon xat yuborilmaydi.
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: `${loginId}@${COURIER_EMAIL_DOMAIN}`,
    password,
    email_confirm: true,
  })
  if (createError || !created.user) {
    if (createError?.code === 'weak_password') return json(400, { error: 'WEAK_PASSWORD' })
    console.error('Auth akkauntini yaratishda xato:', createError?.code, createError?.message)
    return json(500, { error: 'AUTH_CREATE_FAILED' })
  }

  // 6. Profil. Rol so'rovdan olinmaydi, doim 'courier'.
  const { error: insertError } = await admin.from('users').insert({
    auth_user_id: created.user.id,
    login_id: loginId,
    full_name: fullName,
    phone,
    role: 'courier',
  })
  if (insertError) {
    // Profilsiz Auth akkaunti qolib ketmasligi uchun o'chiriladi
    const { error: rollbackError } = await admin.auth.admin.deleteUser(created.user.id)
    if (rollbackError) {
      console.error('Profilsiz Auth akkaunti qoldi:', created.user.id, rollbackError.message)
    }
    // Shu orada boshqa so'rov ayni telefonni yozgan bo'lishi mumkin
    if (insertError.code === '23505' && insertError.message.includes('phone')) {
      return json(409, { error: 'PHONE_EXISTS' })
    }
    console.error('Profil yozishda xato:', insertError.code, insertError.message)
    return json(500, { error: 'SERVER_ERROR' })
  }

  return json(201, { login_id: loginId })
}

Deno.serve(async (req: Request) => {
  try {
    return await handle(req)
  } catch (error) {
    console.error('Kutilmagan xato:', error instanceof Error ? error.message : 'unknown')
    return json(500, { error: 'SERVER_ERROR' })
  }
})
