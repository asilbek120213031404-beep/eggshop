import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { currentPosition } from '../../lib/courier'
import { createStore } from '../../lib/stores'

const clean = (text: string) => text.trim().replace(/\s+/g, ' ') || null

/** Kuryer yangi do'kon qo'shadi. Joylashuv do'kon oldida turganda olinadi. Tahrirlashni faqat Ega qiladi. */
export function NewStorePage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null)
  const [locating, setLocating] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function locate() {
    setLocating(true)
    void currentPosition(15000).then((c) => {
      setLocating(false)
      setPoint(c ? { lat: Number(c.latitude.toFixed(6)), lng: Number(c.longitude.toFixed(6)) } : null)
    })
  }

  useEffect(() => {
    let active = true
    void currentPosition(15000).then((c) => {
      if (!active) return
      setLocating(false)
      if (c) setPoint({ lat: Number(c.latitude.toFixed(6)), lng: Number(c.longitude.toFixed(6)) })
    })
    return () => {
      active = false
    }
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!clean(name)) return setError("Do'kon nomini kiriting.")
    setBusy(true)
    const result = await createStore({
      name: clean(name) ?? '',
      owner_name: clean(ownerName),
      phone: clean(phone),
      address: clean(address),
      lat: point?.lat ?? null,
      lng: point?.lng ?? null,
    })
    setBusy(false)
    if (result.status === 'saved' && result.id) navigate(`/sale/${result.id}`, { replace: true })
    else if (result.status === 'rejected') setError(result.message)
    else setError("Javob kelmadi. Do'kon saqlangan bo'lishi mumkin: avval ro'yxatdan qidiring, keyin qayta urining.")
  }

  return (
    <form onSubmit={submit} className="space-y-4 px-4 py-5">
      <PageHeader title="Yangi do'kon" back={{ to: '/sale', label: "Do'konlar" }} />

      <div className="card space-y-4">
        <label className="block">
          <span className="field-label">Do'kon nomi *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className="input" autoFocus />
        </label>
        <label className="block">
          <span className="field-label">Egasining ismi (chekda chiqadi)</span>
          <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} maxLength={100} className="input" />
        </label>
        <label className="block">
          <span className="field-label">Telefon</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" maxLength={30} className="input" />
        </label>
        <label className="block">
          <span className="field-label">Manzil</span>
          <input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={200} className="input" />
        </label>

        <div className="rounded-xl bg-canvas p-3.5 text-sm">
          {locating && <p className="text-muted">Joylashuv aniqlanmoqda...</p>}
          {!locating && point && <p>Joylashuv olindi: {point.lat}, {point.lng}</p>}
          {!locating && !point && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-muted">Joylashuv olinmadi. Do'kon xaritada ko'rinmaydi.</p>
              <button type="button" onClick={locate} className="btn btn-secondary">
                Qayta urinish
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn btn-primary min-h-13 w-full text-base font-semibold">
        {busy ? 'Saqlanmoqda...' : "Saqlash va sotuvga o'tish"}
      </button>
    </form>
  )
}
