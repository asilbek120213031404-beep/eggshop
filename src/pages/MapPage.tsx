import { useCallback, useEffect, useRef, useState } from 'react'
import clsx from 'clsx'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapPin, RefreshCw } from 'lucide-react'
import { LoadStatus } from '../components/LoadStatus'
import { PageHeader } from '../components/PageHeader'
import { formatDateTime, formatNumber, formatTime } from '../lib/format'
import { STALE_MINUTES, agoText, fetchCourierRoute, fetchMapOverview, routeLength } from '../lib/map'
import type { CourierRoute, MapCourier, MapStore } from '../lib/map'
import { tashkentToday } from '../lib/reports'
import { SAMARKAND_BORDER } from '../lib/samarkandRegion'
import { formatMoney } from '../lib/stores'
import { useLoad } from '../lib/useLoad'

// Xarita faqat Samarqand viloyatini ko'rsatadi: tashqarisi yopiladi, undan chiqib bo'lmaydi
const REGION = L.latLngBounds(SAMARKAND_BORDER)
// Chegaradan biroz kengroq: chekkadagi joylar ham ekran o'rtasiga keltirilsin
const REGION_LIMIT = REGION.pad(0.15)
// Yopuvchi qatlamning tashqi to'rtburchagi (chegaradan ancha keng)
const MASK_OUTER: L.LatLngTuple[] = [
  [30, 55],
  [30, 80],
  [50, 80],
  [50, 55],
]
const REFRESH_MS = 30_000

/** Mavzu ranglari (yorug'/qorong'i) CSS o'zgaruvchilaridan olinadi */
function themeColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim() || '#0f766e'
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)
}

const formatKm = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${formatNumber(Math.round(m / 100) / 10)} km`)

function minutesSince(iso: string, now: number): number {
  return Math.floor((now - Date.parse(iso)) / 60_000)
}

// ---------------------------------------------------------------------------
// Xarita (Leaflet, OpenStreetMap)
// ---------------------------------------------------------------------------

interface MapViewProps {
  couriers: MapCourier[]
  stores: MapStore[]
  route: CourierRoute | null
  selectedId: string | null
  onSelect: (id: string) => void
}

function MapView({ couriers, stores, route, selectedId, onSelect }: MapViewProps) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layers = useRef<{ couriers: L.LayerGroup; stores: L.LayerGroup; route: L.LayerGroup } | null>(null)
  const fitted = useRef<string | null>(null)
  const onSelectRef = useRef(onSelect)
  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  // Xarita bir marta yaratiladi
  useEffect(() => {
    if (!box.current) return
    // Animatsiyalar o'chiq: ilovada CSS transition'lar o'chirilgan (index.css), Leaflet esa
    // zoom animatsiyasi tugashini kutib qolib ketadi
    const instance = L.map(box.current, {
      zoomControl: true,
      attributionControl: true,
      zoomAnimation: false,
      fadeAnimation: false,
      markerZoomAnimation: false,
      inertia: false,
      maxBounds: REGION_LIMIT,
      maxBoundsViscosity: 1,
      // Yarim qadam: butun viloyat oynani yaxshiroq to'ldiradi
      zoomSnap: 0.5,
    }).fitBounds(REGION, { animate: false })
    // Viloyatdan tashqaridagi kataklar umuman yuklanmaydi
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      bounds: REGION_LIMIT,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(instance)
    // Tashqi hudud yopiladi (kataklar ustida, belgilar ostida), chegara chizig'i ko'rsatiladi
    instance.createPane('region-mask').style.zIndex = '350'
    L.polygon([MASK_OUTER, SAMARKAND_BORDER], {
      pane: 'region-mask',
      stroke: false,
      fillColor: themeColor('canvas'),
      fillOpacity: 1,
      interactive: false,
    }).addTo(instance)
    L.polygon(SAMARKAND_BORDER, {
      pane: 'region-mask',
      color: themeColor('line-strong'),
      weight: 2,
      fill: false,
      interactive: false,
    }).addTo(instance)
    // Butun viloyatdan uzoqlashtirib bo'lmaydi
    const limitZoom = () => instance.setMinZoom(instance.getBoundsZoom(REGION))
    limitZoom()
    layers.current = {
      stores: L.layerGroup().addTo(instance),
      route: L.layerGroup().addTo(instance),
      couriers: L.layerGroup().addTo(instance),
    }
    map.current = instance
    // Konteyner o'lchami keyin aniqlansa (telefon, yon panel), xarita qayta o'lchanadi
    const observer = new ResizeObserver(() => {
      instance.invalidateSize()
      limitZoom()
    })
    observer.observe(box.current)
    return () => {
      observer.disconnect()
      instance.remove()
      map.current = null
      layers.current = null
    }
  }, [])

  // Do'konlar
  useEffect(() => {
    const group = layers.current?.stores
    if (!group) return
    group.clearLayers()
    const danger = themeColor('danger')
    const muted = themeColor('muted')
    for (const s of stores) {
      L.circleMarker([s.lat, s.lng], {
        radius: 6,
        color: '#ffffff',
        weight: 1.5,
        fillColor: s.total_debt > 0 ? danger : muted,
        fillOpacity: s.is_active ? 0.9 : 0.4,
      })
        .bindTooltip(
          `<b>${escapeHtml(s.name)}</b>${s.total_debt > 0 ? `<br>Qarz: ${escapeHtml(formatMoney(s.total_debt))}` : ''}${s.is_active ? '' : '<br>nofaol'}`,
        )
        .addTo(group)
    }
  }, [stores])

  // Kuryerlar (oxirgi joylashuv)
  useEffect(() => {
    const group = layers.current?.couriers
    if (!group) return
    group.clearLayers()
    for (const c of couriers) {
      if (!c.last) continue
      const selected = c.id === selectedId
      const icon = L.divIcon({
        className: '',
        iconSize: undefined,
        iconAnchor: [14, 14],
        html: `<div class="flex items-center gap-1.5 whitespace-nowrap">
          <span class="block size-7 rounded-full border-[3px] border-white shadow-md ${c.is_on_shift ? 'bg-brand' : 'bg-line-strong'} ${selected ? 'ring-4 ring-brand/40' : ''}"></span>
          <span class="rounded-md px-1.5 py-0.5 text-xs font-semibold shadow ${c.is_on_shift ? 'bg-surface text-ink' : 'bg-surface text-muted'}">${escapeHtml(c.full_name)}</span>
        </div>`,
      })
      L.marker([c.last.lat, c.last.lng], { icon, zIndexOffset: selected ? 1000 : c.is_on_shift ? 500 : 0, title: c.full_name })
        .on('click', () => onSelectRef.current(c.id))
        .addTo(group)
    }
  }, [couriers, selectedId])

  // Tanlangan kuryerning yo'li
  useEffect(() => {
    const group = layers.current?.route
    if (!group) return
    group.clearLayers()
    if (!route) return
    const brand = themeColor('brand')
    const warn = themeColor('warn')
    const line = route.points.map((p) => [p.lat, p.lng] as L.LatLngTuple)
    if (line.length > 1) L.polyline(line, { color: brand, weight: 4, opacity: 0.8 }).addTo(group)
    if (line.length > 0) {
      const first = route.points[0]
      L.circleMarker(line[0], { radius: 7, color: brand, weight: 3, fillColor: '#ffffff', fillOpacity: 1 })
        .bindTooltip(`Boshlanish: ${formatTime(first.recorded_at)}`)
        .addTo(group)
    }
    for (const v of route.visits) {
      L.circleMarker([Number(v.lat), Number(v.lng)], { radius: 8, color: '#ffffff', weight: 2, fillColor: warn, fillOpacity: 1 })
        .bindTooltip(`${escapeHtml(v.store?.name ?? "Do'kon")} · ${formatTime(v.checked_in_at)}`)
        .addTo(group)
    }
  }, [route])

  // Ko'rinish: tanlangan kuryer yo'liga yoki hammaga moslanadi (har tanlovda bir marta)
  useEffect(() => {
    const instance = map.current
    if (!instance) return
    const key = `${selectedId ?? 'all'}:${route ? route.points.length > 0 : 'none'}`
    if (fitted.current === key) return
    let points: L.LatLngTuple[] = []
    if (selectedId) {
      points = route?.points.map((p) => [p.lat, p.lng] as L.LatLngTuple) ?? []
      const c = couriers.find((x) => x.id === selectedId)
      if (points.length === 0 && c?.last) points = [[c.last.lat, c.last.lng]]
      if (!route && points.length === 0) return // yo'l hali yuklanmoqda
    } else {
      points = [
        ...couriers.filter((c) => c.last).map((c) => [c.last!.lat, c.last!.lng] as L.LatLngTuple),
        ...stores.map((s) => [s.lat, s.lng] as L.LatLngTuple),
      ]
    }
    fitted.current = key
    if (points.length === 0) instance.fitBounds(REGION, { animate: false })
    else if (points.length === 1) instance.setView(points[0], 15, { animate: false })
    else instance.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 16, animate: false })
  }, [selectedId, route, couriers, stores])

  return <div ref={box} className="isolate h-[55svh] w-full md:h-[calc(100svh-11rem)] md:min-h-120" aria-label="Xarita" />
}

// ---------------------------------------------------------------------------
// Yon panel
// ---------------------------------------------------------------------------

function CourierItem({ courier, selected, now, onClick }: { courier: MapCourier; selected: boolean; now: number; onClick: () => void }) {
  const age = courier.last ? minutesSince(courier.last.recorded_at, now) : null
  const stale = courier.is_on_shift && (age === null || age >= STALE_MINUTES)
  const ago = courier.last ? (agoText(courier.last.recorded_at, now) ?? formatDateTime(courier.last.recorded_at)) : null
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        className={clsx(
          'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left',
          selected ? 'bg-brand-soft' : 'hover:bg-canvas',
        )}
      >
        <span className={clsx('size-3 shrink-0 rounded-full', courier.is_on_shift ? 'bg-brand' : 'bg-line-strong')} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block font-medium wrap-break-word">{courier.full_name}</span>
          <span className={clsx('block text-[13px]', stale ? 'text-warn' : 'text-muted')}>
            {courier.is_on_shift ? 'Smenada' : 'Smenada emas'}
            {' · '}
            {ago ? `joylashuv ${ago}` : "joylashuv yo'q"}
          </span>
        </span>
      </button>
    </li>
  )
}

function RoutePanel({ courier, route, failed, onRetry }: { courier: MapCourier; route: CourierRoute | undefined; failed: boolean; onRetry: () => void }) {
  if (!route) return <LoadStatus loading failed={failed} onRetry={onRetry} />
  const { points, visits } = route
  if (points.length === 0 && visits.length === 0) {
    return <p className="text-sm text-muted">{courier.full_name} bu kuni joylashuv yubormagan.</p>
  }
  return (
    <div className="space-y-3 text-sm">
      <dl className="grid grid-cols-2 gap-3">
        <div>
          <dt className="text-[13px] text-muted">Yurgan yo'li</dt>
          <dd className="text-lg font-semibold">{formatKm(routeLength(points))}</dd>
        </div>
        <div>
          <dt className="text-[13px] text-muted">Vaqt</dt>
          <dd className="text-lg font-semibold">
            {points.length ? `${formatTime(points[0].recorded_at)}–${formatTime(points[points.length - 1].recorded_at)}` : '—'}
          </dd>
        </div>
      </dl>
      <div>
        <p className="text-[13px] text-muted">Do'konlarga kirgan ({visits.length})</p>
        {visits.length === 0 ? (
          <p className="text-muted">Belgilangan tashrif yo'q.</p>
        ) : (
          <ol className="mt-1 divide-y divide-line">
            {visits.map((v) => (
              <li key={v.id} className="flex justify-between gap-3 py-1.5">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="size-2.5 shrink-0 rounded-full bg-warn" aria-hidden />
                  <span className="wrap-break-word">{v.store?.name ?? "Do'kon"}</span>
                </span>
                <span className="shrink-0 text-muted">{formatTime(v.checked_in_at)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------

export function MapPage() {
  const today = tashkentToday()
  const [day, setDay] = useState(today)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showStores, setShowStores] = useState(true)
  const [now, setNow] = useState(() => Date.now())

  const overview = useLoad(fetchMapOverview)
  // Natija qaysi kuryer va kunga tegishli ekani bilan qaytadi:
  // boshqasi tanlanganda eski yo'l bir lahza ham ko'rinmaydi
  const currentKey = `${selectedId}:${day}`
  const loadRoute = useCallback(
    async () => ({ key: `${selectedId}:${day}`, route: selectedId ? await fetchCourierRoute(selectedId, day) : null }),
    [selectedId, day],
  )
  const route = useLoad(loadRoute)
  const routeData = route.data?.key === currentKey ? route.data.route : undefined

  const { reload: reloadOverview } = overview
  const { reload: reloadRoute } = route
  // Har 30 soniyada yangilanadi (bugungi kun tanlangan bo'lsa, yo'l ham)
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now())
      reloadOverview()
      if (day === today) reloadRoute()
    }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [day, today, reloadOverview, reloadRoute])

  const data = overview.data
  const selected = data?.couriers.find((c) => c.id === selectedId) ?? null
  const onShift = data?.couriers.filter((c) => c.is_on_shift).length ?? 0

  function refresh() {
    setNow(Date.now())
    overview.reload()
    route.reload()
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Xarita (GPS)"
        subtitle={data ? `${onShift} ta kuryer smenada · har 30 soniyada yangilanadi` : 'Kuryerlar joylashuvi va yurgan yo\'li'}
      >
        <button type="button" onClick={refresh} className="btn btn-secondary">
          <RefreshCw className="size-4" aria-hidden />
          Yangilash
        </button>
      </PageHeader>

      {!data && <LoadStatus loading failed={overview.failed} onRetry={overview.reload} />}

      {data && (
        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="card min-w-0 overflow-hidden p-0">
            <MapView
              couriers={data.couriers}
              stores={showStores ? data.stores : []}
              route={selectedId ? (routeData ?? null) : null}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          </div>

          <div className="min-w-0 space-y-4">
            <section className="card space-y-3 p-4">
              <div className="flex flex-wrap items-end gap-3">
                <label className="block min-w-0 flex-1 basis-36">
                  <span className="field-label">Kun</span>
                  <input type="date" className="input" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} />
                </label>
                <label className="inline-flex min-h-12 items-center gap-2 text-sm">
                  <input type="checkbox" checked={showStores} onChange={(e) => setShowStores(e.target.checked)} className="size-4 accent-brand" />
                  Do'konlar
                </label>
              </div>
              {overview.failed && <LoadStatus loading={false} failed onRetry={overview.reload} />}
              {data.couriers.length === 0 ? (
                <p className="text-sm text-muted">Faol kuryer yo'q.</p>
              ) : (
                <ul className="-mx-1 space-y-0.5">
                  {data.couriers.map((c) => (
                    <CourierItem
                      key={c.id}
                      courier={c}
                      now={now}
                      selected={c.id === selectedId}
                      onClick={() => setSelectedId((id) => (id === c.id ? null : c.id))}
                    />
                  ))}
                </ul>
              )}
              {!selected && data.couriers.length > 0 && (
                <p className="text-[13px] text-muted">Kuryerni tanlang: shu kuni yurgan yo'li va kirgan do'konlari ko'rinadi.</p>
              )}
            </section>

            {selected && (
              <section className="card space-y-3 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex min-w-0 items-center gap-2 text-[15px] font-semibold">
                    <MapPin className="size-4 shrink-0 text-brand" aria-hidden />
                    <span className="wrap-break-word">{selected.full_name}</span>
                  </h2>
                  <button type="button" onClick={() => setSelectedId(null)} className="text-[13px] font-medium text-brand">
                    Hammasi
                  </button>
                </div>
                <RoutePanel courier={selected} route={routeData ?? undefined} failed={route.failed} onRetry={route.reload} />
              </section>
            )}

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-3 rounded-full bg-brand" /> smenada
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-3 rounded-full bg-line-strong" /> smenada emas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-3 rounded-full bg-danger" /> qarzdor do'kon
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-3 rounded-full bg-warn" /> tashrif
              </span>
            </div>
            <p className="text-xs text-muted">
              Kuryer faqat smenada bo'lganda va ilova telefonda ochiq turganda joylashuv yuboradi (har 60 soniyada).
              {` ${STALE_MINUTES} daqiqadan eski joylashuv sariq rangda ko'rsatiladi.`}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
