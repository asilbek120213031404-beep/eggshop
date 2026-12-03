import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { LocateFixed } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import type { Focus, Point } from '../../components/LocationPicker'
import { currentPosition } from '../../lib/courier'
import { isInRegion } from '../../lib/samarkandRegion'
import { createStore } from '../../lib/stores'

// Xarita (Leaflet) faqat shu sahifa ochilganda yuklanadi
const LocationPicker = lazy(() => import('../../components/LocationPicker').then((m) => ({ default: m.LocationPicker })))

const clean = (text: string) => text.trim().replace(/\s+/g, ' ') || null

// Bundan yomon aniqlikdagi (metr) GPS do'kon joyi sifatida avtomatik olinmaydi
const MAX_ACCURACY_M = 150

type GpsState = 'locating' | 'ok' | 'rough' | 'failed'

/**
 * Kuryer yangi do'kon qo'shadi. Joy GPS'dan olinadi yoki xaritadan tanlanadi.
 * Tahrirlashni faqat Ega qiladi.
 */
export function NewStorePage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [point, setPoint] = useState<Point | null>(null)
  const [source, setSource] = useState<'gps' | 'map' | null>(null)
  const [focus, setFocus] = useState<Focus | null>(null)
  const pointRef = useRef<Point | null>(null)
  useEffect(() => {
    pointRef.current = point
  }, [point])
  const [gps, setGps] = useState<GpsState>('locating')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const applyPosition = useCallback((c: GeolocationCoordinates | null) => {
    if (!c) return setGps('failed')
    const here = { lat: Number(c.latitude.toFixed(6)), lng: Number(c.longitude.toFixed(6)) }
    const inRegion = isInRegion(here.lat, here.lng)
    // Taxminiy joy (Wi-Fi/IP) belgi sifatida qo'yilmaydi: kuryer xaritadan o'zi tanlaydi.
    // Xarita faqat hali joy tanlanmagan bo'lsa o'sha atrofga suriladi.
    if (c.accuracy > MAX_ACCURACY_M || !inRegion) {
      if (inRegion && !pointRef.current) setFocus({ ...here, zoom: 15 })
      return setGps('rough')
    }
    setFocus({ ...here, zoom: 17 })
    setGps('ok')
    setPoint(here)
    setSource('gps')
  }, [])

  function locate() {
    setGps('locating')
    void currentPosition(15000).then(applyPosition)
  }

  useEffect(() => {
    let active = true
    void currentPosition(15000).then((c) => active && applyPosition(c))
    return () => {
      active = false
    }
  }, [applyPosition])

  const pick = useCallback((p: Point) => {
    setPoint(p)
    setSource('map')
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

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="field-label mb-0">Xaritadagi joyi</span>
            <button type="button" onClick={locate} disabled={gps === 'locating'} className="btn btn-secondary py-1.5 text-[13px]">
              <LocateFixed className="size-4" aria-hidden />
              Mening joylashuvim
            </button>
          </div>
          <Suspense fallback={<div className="h-72 w-full rounded-xl border border-line bg-canvas" />}>
            <LocationPicker value={point} onPick={pick} focus={focus} />
          </Suspense>
          <p role="status" className="text-[13px] text-muted">
            {gps === 'locating' && !point && 'Joylashuv aniqlanmoqda... Kutmasdan xaritaga bosib ham tanlashingiz mumkin.'}
            {point &&
              (source === 'gps'
                ? "Joy GPS bo'yicha belgilandi. Noto'g'ri bo'lsa, xaritaga bosing yoki belgini suring."
                : 'Joy xaritadan tanlandi. Kerak bo\'lsa, belgini surib aniqlashtiring.')}
            {!point && gps === 'rough' && "GPS joyni aniq topmadi. Do'kon joyini xaritaga bosib belgilang."}
            {!point && gps === 'failed' && "Joylashuv olinmadi. Do'kon joyini xaritaga bosib belgilang."}
            {!point && gps === 'ok' && "Do'kon joyini xaritaga bosib belgilang."}
          </p>
          {point && (
            <p className="font-mono text-[12px] text-muted">
              {point.lat}, {point.lng}
            </p>
          )}
          {!point && gps !== 'locating' && (
            <p className="text-[13px] text-muted">Joy belgilanmasa ham saqlash mumkin, lekin do'kon xaritada ko'rinmaydi.</p>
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
