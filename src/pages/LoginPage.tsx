import { useState } from 'react'
import type { FormEvent } from 'react'
import { Logo } from '../components/Logo'
import { courierIdToEmail } from '../lib/courierLogin'
import { supabase } from '../lib/supabase'

// Google'dan xato bilan qaytilsa, Supabase uni URL'ga yozadi
function hasOAuthError(): boolean {
  const { search, hash } = window.location
  return (
    new URLSearchParams(search).has('error') ||
    new URLSearchParams(hash.replace(/^#/, '')).has('error')
  )
}

export function LoginPage() {
  const [courierId, setCourierId] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(() =>
    hasOAuthError() ? "Google orqali kirib bo'lmadi. Bu akkauntga ruxsat berilmagan bo'lishi mumkin." : '',
  )

  async function signInCourier(event: FormEvent) {
    event.preventDefault()
    setError('')

    const email = courierIdToEmail(courierId)
    if (!email) {
      setError("Kuryer ID noto'g'ri. Masalan: k001")
      return
    }

    setBusy(true)
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)

    if (signInError) {
      setError(
        signInError.code === 'invalid_credentials'
          ? "Kuryer ID yoki parol noto'g'ri."
          : "Kirib bo'lmadi. Internetni tekshirib, birozdan keyin qayta urining.",
      )
    }
  }

  async function signInOwner() {
    setError('')
    setBusy(true)
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    // Xato bo'lmasa, brauzer Google sahifasiga o'tadi
    if (oauthError) {
      setBusy(false)
      setError("Google orqali kirib bo'lmadi. Qayta urining.")
    }
  }

  return (
    <main className="grid min-h-svh md:grid-cols-2">
      <div className="flex items-center justify-center px-4 py-8 md:p-8">
        <div className="w-full max-w-95">
          <Logo />
          <h1 className="mt-6 text-2xl font-semibold tracking-tight">Tizimga kirish</h1>
          <p className="mt-1 text-[13px] text-muted">Kuryer ID va parolingiz bilan kiring</p>

          <form onSubmit={signInCourier} className="mt-6 space-y-4">
            <label className="block">
              <span className="field-label">Kuryer ID</span>
              <input
                required
                value={courierId}
                onChange={(e) => setCourierId(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="k001"
                className="input"
              />
            </label>
            <label className="block">
              <span className="field-label">Parol</span>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="input"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="btn btn-primary min-h-12 w-full"
            >
              Kirish
            </button>
          </form>

          {error && (
            <p role="alert" className="mt-4 text-sm text-danger">
              {error}
            </p>
          )}

          <div className="mt-6 border-t border-line pt-6">
            <button
              type="button"
              onClick={signInOwner}
              disabled={busy}
              className="btn btn-secondary min-h-12 w-full"
            >
              Ega: Google orqali kirish
            </button>
          </div>
        </div>
      </div>

      <div className="hidden flex-col justify-center gap-5 bg-ink p-12 text-on-ink/75 md:flex">
        <p className="max-w-90 text-[28px] leading-tight font-semibold tracking-tight text-on-ink">
          Ombor va kuryerlar bir joyda
        </p>
        <p>Qoldiqni kuzating</p>
        <p>Kuryerlarni GPS orqali ko'ring</p>
        <p>Har bir reys hisobini yuriting</p>
      </div>
    </main>
  )
}
