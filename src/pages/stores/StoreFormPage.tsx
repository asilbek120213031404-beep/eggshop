import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { LocateFixed } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { LoadStatus } from '../../components/LoadStatus'
import { PageHeader } from '../../components/PageHeader'
import { createStore, fetchStoreDetails, mapUrl, parseCoordinates, updateStore } from '../../lib/stores'
import type { Store } from '../../lib/stores'
import { useLoad } from '../../lib/useLoad'

const clean = (text: string) => text.trim().replace(/\s+/g, ' ') || null

function StoreForm({ store }: { store?: Store }) {
  const navigate = useNavigate()
  const [name, setName] = useState(store?.name ?? '')
  const [ownerName, setOwnerName] = useState(store?.owner_name ?? '')
  const [phone, setPhone] = useState(store?.phone ?? '')
  const [address, setAddress] = useState(store?.address ?? '')
  const [coords, setCoords] = useState(store?.lat != null && store.lng != null ? `${store.lat}, ${store.lng}` : '')
  const [isActive, setIsActive] = useState(store?.is_active ?? true)
  const [locating, setLocating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const point = parseCoordinates(coords)

  function locate() {
    setError('')
    if (!navigator.geolocation) return setError("Bu brauzer joylashuvni aniqlay olmaydi.")
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        setLocating(false)
        setCoords(`${c.latitude.toFixed(6)}, ${c.longitude.toFixed(6)}`)
      },
      () => {
        setLocating(false)
        setError("Joylashuvni olib bo'lmadi. Brauzerda joylashuvga ruxsat bering yoki koordinatalarni qo'lda yozing.")
      },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!clean(name)) return setError("Do'kon nomini kiriting.")
    if (point === undefined) return setError("Koordinatalarni \"41.311081, 69.240562\" ko'rinishida yozing yoki bo'sh qoldiring.")

    const values = {
      name: clean(name) ?? '',
      owner_name: clean(ownerName),
      phone: clean(phone),
      address: clean(address),
      lat: point?.lat ?? null,
      lng: point?.lng ?? null,
    }

    setBusy(true)
    if (store) {
      const result = await updateStore(store.id, { ...values, is_active: isActive })
      setBusy(false)
      if (result.status === 'saved') return navigate(`/stores/${store.id}`, { replace: true })
      setError(result.status === 'rejected' ? result.message : "Natija noma'lum. Do'kon sahifasini yangilab tekshiring.")
    } else {
      const result = await createStore(values)
      setBusy(false)
      if (result.status === 'saved' && result.id) return navigate(`/stores/${result.id}`, { replace: true })
      setError(
        result.status === 'rejected'
          ? result.message
          : "Natija noma'lum: do'kon qo'shilgan bo'lishi mumkin. Qayta qo'shishdan oldin do'konlar ro'yxatini tekshiring.",
      )
    }
  }

  return (
    <form onSubmit={submit} className="card max-w-2xl">
      <fieldset disabled={busy} className="space-y-4">
        <label className="block">
          <span className="field-label">Do'kon nomi</span>
          <input required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} className="input" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="field-label">Egasining ismi (ixtiyoriy)</span>
            <input maxLength={100} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="input" />
          </label>
          <label className="block">
            <span className="field-label">Telefon (ixtiyoriy)</span>
            <input
              type="tel"
              maxLength={30}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998901234567"
              className="input"
            />
          </label>
        </div>
        <label className="block">
          <span className="field-label">Manzil (ixtiyoriy)</span>
          <input
            maxLength={300}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Masalan: Chilonzor, 9-kvartal"
            className="input"
          />
        </label>

        <div>
          <label htmlFor="store-coords" className="field-label">
            Joylashuv (ixtiyoriy)
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id="store-coords"
              value={coords}
              onChange={(e) => setCoords(e.target.value)}
              placeholder="41.311081, 69.240562"
              inputMode="decimal"
              autoComplete="off"
              className="input flex-1 basis-56"
            />
            <button type="button" onClick={locate} disabled={locating} className="btn btn-secondary min-h-12">
              <LocateFixed className="size-4" aria-hidden />
              {locating ? 'Aniqlanmoqda...' : 'Hozirgi joylashuv'}
            </button>
          </div>
          <p className="mt-1.5 text-[13px] text-muted">
            Do'kon ichida turib "Hozirgi joylashuv"ni bosing yoki Google Maps'dan koordinatalarni nusxalab qo'ying.
            Kuryerning do'konga kelganini tekshirish uchun kerak bo'ladi.
            {point && (
              <>
                {' '}
                <a href={mapUrl(point.lat, point.lng)} target="_blank" rel="noreferrer" className="font-medium text-brand underline">
                  Xaritada ko'rish
                </a>
              </>
            )}
          </p>
        </div>

        {store && (
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="size-5 accent-brand"
            />
            Faol (kuryerlar shu do'konga savdo qila oladi)
          </label>
        )}

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary min-h-12">
            {busy ? 'Saqlanmoqda...' : 'Saqlash'}
          </button>
          <Link to={store ? `/stores/${store.id}` : '/stores'} className="btn btn-secondary min-h-12">
            Bekor qilish
          </Link>
        </div>
      </fieldset>
    </form>
  )
}

export function NewStorePage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Yangi do'kon" back={{ to: '/stores', label: "Do'konlar" }} />
      <StoreForm />
    </div>
  )
}

export function EditStorePage() {
  const { id = '' } = useParams()
  const load = useCallback(() => fetchStoreDetails(id), [id])
  const { data, failed, reload } = useLoad(load)

  return (
    <div className="space-y-5">
      <PageHeader title="Do'konni tahrirlash" back={{ to: `/stores/${id}`, label: "Do'konga qaytish" }} />
      <LoadStatus loading={data === undefined} failed={failed} onRetry={reload} />
      {data === null && <p className="card text-sm text-muted">Do'kon topilmadi.</p>}
      {data && <StoreForm key={data.store.id} store={data.store} />}
    </div>
  )
}
