import { useState } from 'react'
import type { FormEvent } from 'react'
import { createCourier } from '../lib/createCourier'
import { CopyField } from './CopyField'

// Chalkash belgilar (l, o, 0, 1) yo'q. Aynan 32 ta belgi, shuning uchun % 32 teng taqsimlaydi.
const PASSWORD_CHARS = 'abcdefghijkmnpqrstuvwxyz23456789'

function generatePassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return Array.from(bytes, (byte) => PASSWORD_CHARS[byte % PASSWORD_CHARS.length]).join('')
}

interface NewCourierFormProps {
  /** Har bir urinishdan keyin chaqiriladi: xato bo'lsa ham kuryer yaratilgan bo'lishi mumkin */
  onAttempted: () => void
  onClose: () => void
}

export function NewCourierForm({ onAttempted, onClose }: NewCourierFormProps) {
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('+998')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [createdId, setCreatedId] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    const result = await createCourier({ full_name: fullName, phone, password })
    setBusy(false)

    if (result.ok) setCreatedId(result.loginId)
    else setError(result.message)
    onAttempted()
  }

  if (createdId) {
    return (
      <section className="card space-y-4 border-brand bg-brand-soft">
        <div>
          <h2 className="text-[15px] font-semibold">Kuryer qo'shildi</h2>
          <p className="mt-1 text-sm">
            ID va parolni kuryerga bering. Oyna yopilgach, parolni qayta ko'rib bo'lmaydi.
          </p>
        </div>
        <CopyField label="Kuryer ID" value={createdId} />
        <CopyField label="Parol" value={password} />
        <button
          type="button"
          onClick={onClose}
          className="btn btn-primary"
        >
          Yopish
        </button>
      </section>
    )
  }

  return (
    <form onSubmit={submit} className="card space-y-4">
      <div>
        <h2 className="text-[15px] font-semibold">Yangi kuryer</h2>
        <p className="mt-1 text-[13px] text-muted">Kuryer ID avtomatik beriladi.</p>
      </div>
      <label className="block">
        <span className="field-label">Ism-familiya</span>
        <input
          required
          maxLength={100}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          disabled={busy}
          autoComplete="off"
          className="input"
        />
      </label>
      <label className="block">
        <span className="field-label">Telefon</span>
        <input
          required
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          disabled={busy}
          autoComplete="off"
          placeholder="+998901234567"
          className="input"
        />
      </label>
      <div>
        <label htmlFor="new-courier-password" className="field-label">
          Parol (kamida 8 belgi)
        </label>
        <div className="flex gap-2">
          <input
            id="new-courier-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={busy}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="input font-mono"
          />
          <button
            type="button"
            onClick={() => setPassword(generatePassword())}
            disabled={busy}
            className="btn btn-secondary shrink-0"
          >
            Parol yaratish
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy}
          className="btn btn-primary"
        >
          {busy ? 'Saqlanmoqda...' : 'Saqlash'}
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="btn btn-secondary"
        >
          Bekor qilish
        </button>
      </div>
    </form>
  )
}
