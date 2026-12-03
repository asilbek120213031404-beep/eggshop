// supabase/functions/create-courier/index.ts dagi qiymat bilan BIR XIL bo'lishi shart.
// Akkauntlar yaratilgandan keyin o'zgartirilsa, mavjud kuryerlar kira olmay qoladi.
const COURIER_EMAIL_DOMAIN = 'courier.invalid'

/** Kuryer ID'sini Supabase Auth'dagi ichki emailga aylantiradi. Format noto'g'ri bo'lsa null. */
export function courierIdToEmail(input: string): string | null {
  const loginId = input.trim().toLowerCase()
  if (!/^[a-z0-9][a-z0-9_-]{2,31}$/.test(loginId)) return null
  return `${loginId}@${COURIER_EMAIL_DOMAIN}`
}
