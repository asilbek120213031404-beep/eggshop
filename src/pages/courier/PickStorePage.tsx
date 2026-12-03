import { useEffect, useState } from 'react'
import { ChevronRight, Plus, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LoadStatus } from '../../components/LoadStatus'
import { PageHeader } from '../../components/PageHeader'
import { currentPosition } from '../../lib/courier'
import { formatNumber } from '../../lib/format'
import { fetchStores, formatMoney } from '../../lib/stores'
import { useLoad } from '../../lib/useLoad'

/** Ikki nuqta orasidagi masofa, metrda */
function distance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a))
}

const formatDistance = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${formatNumber(Math.round(m / 100) / 10)} km`)

export function PickStorePage() {
  const { data: stores, failed, reload } = useLoad(fetchStores)
  const [query, setQuery] = useState('')
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null)

  // Eng yaqin do'konlar yuqorida: joylashuv bo'lmasa, alifbo tartibida qoladi
  useEffect(() => {
    let active = true
    void currentPosition().then((c) => active && c && setHere({ lat: c.latitude, lng: c.longitude }))
    return () => {
      active = false
    }
  }, [])

  const needle = query.trim().toLowerCase()
  const list = (stores ?? [])
    .filter((s) => s.is_active)
    .filter((s) => !needle || [s.name, s.owner_name, s.address].some((v) => v?.toLowerCase().includes(needle)))
    .map((s) => ({ store: s, meters: here && s.lat != null && s.lng != null ? distance(here.lat, here.lng, s.lat, s.lng) : null }))
    .sort((a, b) => (a.meters ?? Infinity) - (b.meters ?? Infinity))

  return (
    <div className="space-y-4 px-4 py-5">
      <PageHeader title="Qaysi do'konga?" subtitle={here ? 'Yaqin do\'konlar yuqorida' : undefined} back={{ to: '/', label: 'Bosh sahifa' }} />

      <label className="relative block">
        <span className="sr-only">Do'kon qidirish</span>
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Do'kon, egasi yoki manzil"
          className="input pl-10"
        />
      </label>

      <Link to="/sale/new-store" className="btn btn-secondary w-full">
        <Plus className="size-4" aria-hidden />
        Yangi do'kon qo'shish
      </Link>

      <LoadStatus loading={stores === undefined} failed={failed} onRetry={reload} />
      {stores && list.length === 0 && <p className="card text-sm text-muted">Do'kon topilmadi.</p>}

      <ul className="space-y-2.5">
        {list.map(({ store, meters }) => (
          <li key={store.id}>
            <Link to={`/sale/${store.id}`} className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 hover:bg-canvas">
              <span className="min-w-0 space-y-0.5">
                <span className="block text-[16px] font-bold wrap-break-word">{store.name}</span>
                <span className="block text-[13px] text-muted wrap-break-word">
                  {[meters !== null && formatDistance(meters), store.address].filter(Boolean).join(' · ') || store.owner_name || ''}
                </span>
                {Number(store.total_debt) > 0 && (
                  <span className="block text-[13px] font-semibold text-danger">Qarz: {formatMoney(Number(store.total_debt))}</span>
                )}
              </span>
              <ChevronRight className="size-4.5 shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
