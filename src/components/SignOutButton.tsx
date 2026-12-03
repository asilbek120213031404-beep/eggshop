import { useState } from 'react'
import { LogOut } from 'lucide-react'
import { supabase } from '../lib/supabase'

export function SignOutButton() {
  const [failed, setFailed] = useState(false)

  async function signOut() {
    // 'local': faqat shu qurilmadan chiqiladi
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    setFailed(error !== null)
  }

  return (
    <button type="button" onClick={signOut} className="btn btn-secondary">
      <LogOut className="size-4" aria-hidden />
      {failed ? "Chiqib bo'lmadi, qayta urining" : 'Chiqish'}
    </button>
  )
}
