import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import clsx from 'clsx'
import { ChevronRight, Plus, Receipt, Settings, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LoadStatus } from '../../components/LoadStatus'
import { fetchCourierHome, formatStock, loadLastReceipt } from '../../lib/courier'
import type { CourierHome, Sale } from '../../lib/courier'
import { formatNumber, formatTime } from '../../lib/format'
import { formatMoney } from '../../lib/stores'
import { useLoad } from '../../lib/useLoad'
import { useCourier } from './courierContext'
import { METHOD_LABELS, saleStatus } from './saleStatus'

function greeting(now = new Date()): string {
  const hour = (now.getUTCHours() + 5) % 24 // Toshkent: UTC+5
  if (hour < 11) return 'Xayrli tong,'
  if (hour < 18) return 'Xayrli kun,'
  return 'Xayrli kech,'
}

/** Mahsulotlar bo'yicha qatorlar: "Tuxum C1 — 47 fletka 18 dona" */
function CarStockList({ home }: { home: CourierHome }) {
  const rows = home.products.filter((p) => Math.abs(home.stock.get(p.id) ?? 0) > 0.001)
  const qty = (p: CourierHome['products'][number]) => home.stock.get(p.id) ?? 0
  const hasShortage = rows.some((p) => qty(p) < 0)
  const shortageNote = hasShortage && (
    <p className="mt-1 text-xs font-normal text-danger">
      Kamomad: ombordan olingandan ko'p sotilgan. Bu tovarni sotib bo'lmaydi — ega bilan hisobni to'g'rilang.
    </p>
  )
  if (rows.length === 0) return <span className="text-xl font-bold">0</span>
  if (rows.length === 1)
    return (
      <div>
        <span className={clsx('text-xl font-bold', qty(rows[0]) < 0 && 'text-danger')}>
          {qty(rows[0]) < 0 && 'Kamomad: '}
          {formatStock(qty(rows[0]), rows[0])}
        </span>
        {shortageNote}
      </div>
    )
  return (
    <div>
      <ul className="space-y-0.5 text-sm font-semibold">
        {rows.map((p) => (
          <li key={p.id} className={clsx('wrap-break-word', qty(p) < 0 && 'text-danger')}>
            {p.name}: {qty(p) < 0 && 'kamomad '}
            {formatStock(qty(p), p)}
          </li>
        ))}
      </ul>
      {shortageNote}
    </div>
  )
}

function soldToday(home: CourierHome): string {
  const totals = new Map<string, { quantity: number; unit: string }>()
  for (const sale of home.sales) {
    for (const item of sale.items) {
      const prev = totals.get(item.product.unit) ?? { quantity: 0, unit: item.product.unit }
      totals.set(item.product.unit, { ...prev, quantity: prev.quantity + Math.round(Number(item.quantity) * 100) })
    }
  }
  const parts = [...totals.values()].map(({ quantity, unit }) => `${formatNumber(quantity / 100)} ${unit}`)
  return parts.length ? parts.join(' · ') : '0'
}

function Row({ label, children, strong, tone }: { label: string; children: ReactNode; strong?: boolean; tone?: 'good' | 'bad' }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted">{label}</span>
      <span className={clsx('text-right', strong ? 'font-bold' : 'font-semibold', tone === 'good' && 'text-brand', tone === 'bad' && 'text-danger')}>
        {children}
      </span>
    </div>
  )
}

function SaleDialog({ sale, home, onClose }: { sale: Sale; home: CourierHome; onClose: () => void }) {
  const status = saleStatus(sale.payment_status, sale.payment_method)
  const exchange = home.exchanges
    .filter((e) => e.store_id === sale.store.id)
    .reduce((sum, e) => ({ broken: sum.broken + Number(e.returned_broken_qty), good: sum.good + Number(e.replaced_good_qty) }), { broken: 0, good: 0 })

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-scrim p-4">
      <button type="button" aria-label="Oynani yopish" onClick={onClose} className="absolute inset-0 cursor-default" />
      <div role="dialog" aria-modal="true" aria-label="Sotuv tafsiloti" className="relative max-h-full w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-surface p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <h2 className="text-xl font-bold wrap-break-word">{sale.store.name}</h2>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted">Bugun, {formatTime(sale.created_at)}</span>
              <span className={clsx('tag font-semibold', status.className)}>{status.label}</span>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Yopish" className="btn btn-secondary size-11 shrink-0 px-0">
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="space-y-2.5 text-[15px]">
          <p className="text-xs font-semibold tracking-wide text-muted">TOVAR VA PUL</p>
          {sale.items.map((item) => (
            <Row key={item.product.id} label={item.product.name}>
              {formatNumber(Number(item.quantity))} {item.product.unit} × {formatNumber(Number(item.unit_price))}
            </Row>
          ))}
          <Row label="Jami narxi" strong>
            {formatMoney(Number(sale.total_amount))}
          </Row>
          <Row label="Mijoz pul berdi" tone="good">
            {formatMoney(Number(sale.paid_amount))}
            {sale.payment_method && ` (${METHOD_LABELS[sale.payment_method]})`}
          </Row>
          <Row label="Qarzga yozildi" strong tone={Number(sale.debt_amount) > 0 ? 'bad' : 'good'}>
            {Number(sale.debt_amount) > 0 ? formatMoney(Number(sale.debt_amount)) : "Qarz yo'q"}
          </Row>
        </div>

        {(exchange.broken > 0 || exchange.good > 0) && (
          <div className="space-y-2.5 rounded-xl bg-canvas p-3.5 text-[15px]">
            <p className="text-xs font-semibold tracking-wide text-muted">SINGAN TUXUM (BUGUN SHU DO'KONDA)</p>
            <Row label="Singan tuxum olindi">{exchange.broken} ta</Row>
            <Row label="Butun almashtirib berildi">{exchange.good} ta</Row>
          </div>
        )}

        <p className="text-[13px] text-muted">Saqlangan savdoni o'zgartirib bo'lmaydi. Xato bo'lsa, Egaga ayting.</p>
      </div>
    </div>
  )
}

export function CourierHomePage() {
  const { profile, onShift, shiftBusy, shiftError, toggleShift, gps } = useCourier()
  const load = useCallback(() => fetchCourierHome(profile.id), [profile.id])
  const { data: home, failed, reload } = useLoad(load)
  const [openId, setOpenId] = useState<string | null>(null)
  const hasReceipt = loadLastReceipt() !== null

  const grandTotal = home?.sales.reduce((sum, s) => sum + Math.round(Number(s.total_amount) * 100), 0) ?? 0
  const openSale = home?.sales.find((s) => s.id === openId)

  return (
    <div className="flex min-h-svh flex-col">
      <header className="space-y-4 bg-brand px-5 pt-7 pb-6 text-on-brand">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm opacity-80">{greeting()}</p>
            <p className="text-2xl font-bold wrap-break-word">{profile.full_name}</p>
          </div>
          <Link to="/settings" aria-label="Sozlamalar" className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-on-brand/15">
            <Settings className="size-5" aria-hidden />
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleShift}
            disabled={shiftBusy}
            className={clsx(
              'inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold disabled:opacity-60',
              onShift ? 'bg-surface text-brand' : 'bg-ink text-on-ink',
            )}
          >
            {onShift && <span className="size-2 rounded-full bg-brand" aria-hidden />}
            {onShift ? 'Ish kuni boshlandi · tugatish' : 'Ish kunini boshlash'}
          </button>
          {onShift && (
            <span className="text-[13px] opacity-80">
              {gps === 'on' && 'Joylashuv yuborilmoqda'}
              {gps === 'waiting' && 'Joylashuv aniqlanmoqda...'}
              {gps === 'denied' && "Joylashuvga ruxsat berilmagan"}
              {gps === 'unsupported' && "Bu telefon joylashuvni bermaydi"}
            </span>
          )}
        </div>
        {shiftError && (
          <p role="alert" className="rounded-xl bg-surface px-3 py-2 text-sm text-danger">
            {shiftError}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0 space-y-0.5 rounded-2xl bg-on-brand/15 px-3.5 py-3">
            <p className="text-[13px] opacity-80">Mashinada</p>
            {home ? <CarStockList home={home} /> : <span className="text-xl font-bold">…</span>}
          </div>
          <div className="min-w-0 space-y-0.5 rounded-2xl bg-on-brand/15 px-3.5 py-3">
            <p className="text-[13px] opacity-80">Bugun sotildi</p>
            <p className="text-xl font-bold wrap-break-word">{home ? soldToday(home) : '…'}</p>
          </div>
        </div>
        {home && home.cash !== null && (
          <p className="flex items-baseline justify-between gap-3 rounded-2xl bg-on-brand/15 px-3.5 py-2.5 text-sm">
            <span className="opacity-80">Qo'limdagi naqd (topshirilmagan)</span>
            <span className="text-base font-bold whitespace-nowrap">{formatMoney(home.cash)}</span>
          </p>
        )}
      </header>

      <main className="flex-1 space-y-3 px-5 pt-5 pb-4">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="text-lg font-bold">Bugun kimlarga sotdim</h1>
          {home && <span className="text-[13px] text-muted">Jami {formatMoney(grandTotal / 100)}</span>}
        </div>

        <LoadStatus loading={home === undefined} failed={failed} onRetry={reload} />
        {home?.sales.length === 0 && <p className="card text-sm text-muted">Bugun hali savdo yo'q. "Yangi sotuv" tugmasini bosing.</p>}

        {home?.sales.map((sale) => {
          const status = saleStatus(sale.payment_status, sale.payment_method)
          const quantity = sale.items.map((i) => `${formatNumber(Number(i.quantity))} ${i.product.unit}`).join(', ')
          return (
            <button
              key={sale.id}
              type="button"
              onClick={() => setOpenId(sale.id)}
              className="flex min-h-16 w-full items-center justify-between gap-2 rounded-2xl border border-line bg-surface p-4 text-left hover:bg-canvas"
            >
              <span className="min-w-0 space-y-1">
                <span className="block text-[17px] font-bold wrap-break-word">{sale.store.name}</span>
                <span className="block text-sm text-muted">
                  {formatTime(sale.created_at)} · {quantity} · {formatMoney(Number(sale.total_amount))}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className={clsx('tag font-semibold', status.className)}>{status.label}</span>
                <ChevronRight className="size-4.5 text-muted" aria-hidden />
              </span>
            </button>
          )
        })}
      </main>

      <nav className="sticky bottom-0 flex gap-3 border-t border-line bg-surface px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        {hasReceipt ? (
          <Link to="/receipt" className="btn btn-secondary min-h-12 flex-1 text-[15px] font-semibold">
            <Receipt className="size-4.5" aria-hidden />
            Oxirgi chek
          </Link>
        ) : (
          <span className="btn btn-secondary min-h-12 flex-1 text-[15px] font-semibold opacity-60" aria-disabled="true">
            <Receipt className="size-4.5" aria-hidden />
            Oxirgi chek
          </span>
        )}
        <Link to="/sale" className="btn btn-primary min-h-12 flex-1 text-[15px] font-semibold">
          <Plus className="size-4.5" aria-hidden />
          Yangi sotuv
        </Link>
      </nav>

      {openSale && home && <SaleDialog sale={openSale} home={home} onClose={() => setOpenId(null)} />}
    </div>
  )
}
