import { useCallback, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import clsx from 'clsx'
import { MapPin, Pencil, Phone } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { LoadStatus } from '../../components/LoadStatus'
import { PageHeader } from '../../components/PageHeader'
import { formatDateTime, parseDecimal } from '../../lib/format'
import {
  fetchStoreDetails,
  formatMoney,
  mapUrl,
  recordDebtPayment,
  setOpeningDebt,
} from '../../lib/stores'
import type { StoreDetails } from '../../lib/stores'
import { useLoad } from '../../lib/useLoad'

const METHODS = { cash: 'Naqd', card: 'Karta', transfer: "O'tkazma" } as const

function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Eski qarzni yig'ish. requestId forma ochiq turganda o'zgarmaydi, shuning uchun qayta urinish to'lovni ikki marta yozmaydi. */
function PaymentForm({ storeId, debt, onDone }: { storeId: string; debt: number; onDone: (saved: boolean) => void }) {
  const [requestId] = useState(() => crypto.randomUUID())
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<'cash' | 'card'>('cash')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState<Parameters<typeof recordDebtPayment>[0] | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    let payment = pending
    if (!payment) {
      const value = parseDecimal(amount)
      if (value === null || value <= 0) return setError("Summani to'g'ri kiriting, masalan: 150000")
      if (value > debt) return setError(`To'lov qarzdan ko'p bo'lmasin: qarz ${formatMoney(debt)}.`)
      payment = { requestId, storeId, amount: value, method, note }
    }

    setBusy(true)
    const result = await recordDebtPayment(payment)
    setBusy(false)
    if (result.status === 'saved') return onDone(true)
    if (result.status === 'unknown') return setPending(payment)
    setPending(null)
    setError(result.message)
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl bg-brand-soft p-4">
      <fieldset disabled={busy || pending !== null} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
        <label className="block min-w-0">
          <span className="field-label">Summa (so'm)</span>
          <input
            required
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoComplete="off"
            className="input"
          />
        </label>
        <label className="block min-w-0">
          <span className="field-label">Usuli</span>
          <select value={method} onChange={(e) => setMethod(e.target.value as 'cash' | 'card')} className="input">
            <option value="cash">Naqd</option>
            <option value="card">Karta</option>
          </select>
        </label>
        <label className="block min-w-0 sm:col-span-2">
          <span className="field-label">Izoh (ixtiyoriy)</span>
          <input maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="input" />
        </label>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {pending && !busy && (
        <p role="alert" className="text-sm text-danger">
          Natija noma'lum: to'lov saqlangan bo'lishi mumkin. Internetni tekshirib, "Qayta urinish"ni bosing, to'lov
          ikki marta yozilmaydi.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="btn btn-primary">
          {busy ? 'Saqlanmoqda...' : pending ? 'Qayta urinish' : "To'lovni saqlash"}
        </button>
        {/* Natija noma'lum bo'lsa ham yopish mumkin: sahifa yangilanadi va to'lov tarixda ko'rinadi */}
        <button type="button" disabled={busy} onClick={() => onDone(pending !== null)} className="btn btn-secondary">
          Yopish
        </button>
      </div>
    </form>
  )
}

function OpeningDebtForm({ details, onDone }: { details: StoreDetails; onDone: (saved: boolean) => void }) {
  const { store, openingDebt } = details
  const [amount, setAmount] = useState(openingDebt ? String(openingDebt.amount) : '')
  const [note, setNote] = useState(openingDebt?.note ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Eski qarz to'g'ridan-to'g'ri total_debt ga yozilgan bo'lsa, uni yana kiritish ikki marta hisoblaydi
  const warnDouble = !openingDebt && store.total_debt > 0

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    const value = parseDecimal(amount)
    if (value === null) return setError("Summani to'g'ri kiriting. Eski qarz bo'lmasa, 0 yozing.")

    setBusy(true)
    const result = await setOpeningDebt(store.id, value, note)
    setBusy(false)
    if (result.status === 'saved') return onDone(true)
    // Bir xil summani qayta yuborish xavfsiz, shuning uchun noma'lum natijada qayta urinish mumkin
    setError(result.status === 'rejected' ? result.message : "Natija noma'lum. Internetni tekshirib, qayta saqlang.")
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl bg-canvas p-4">
      <p className="text-[13px] text-muted">
        Tizimdan oldin qolgan qarzning <b className="font-medium text-ink">to'liq summasini</b> yozing. Uni tuzatsangiz,
        umumiy qarz faqat farqiga o'zgaradi.
      </p>
      {warnDouble && (
        <p className="text-[13px] text-warn">
          Bu do'konda hozir {formatMoney(store.total_debt)} qarz bor. Eski qarz unga allaqachon kiritilgan bo'lsa, uni bu
          yerga yana yozmang, aks holda qarz ikki marta hisoblanadi.
        </p>
      )}
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        <label className="block min-w-0">
          <span className="field-label">Eski qarz (so'm)</span>
          <input
            required
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoComplete="off"
            className="input"
          />
        </label>
        <label className="block min-w-0">
          <span className="field-label">Izoh (ixtiyoriy)</span>
          <input maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="input" />
        </label>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="btn btn-primary">
          {busy ? 'Saqlanmoqda...' : 'Saqlash'}
        </button>
        <button type="button" disabled={busy} onClick={() => onDone(false)} className="btn btn-secondary">
          Bekor qilish
        </button>
      </div>
    </form>
  )
}

function StoreView({ details, reload }: { details: StoreDetails; reload: () => void }) {
  const { store, openingDebt, payments, orders } = details
  const [panel, setPanel] = useState<'none' | 'payment' | 'opening'>('none')

  const close = (saved: boolean) => {
    setPanel('none')
    if (saved) reload()
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={store.name}
        subtitle={store.is_active ? undefined : "Nofaol do'kon"}
        back={{ to: '/stores', label: "Do'konlar" }}
      >
        <Link to={`/stores/${store.id}/edit`} className="btn btn-secondary">
          <Pencil className="size-4" aria-hidden />
          Tahrirlash
        </Link>
      </PageHeader>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Section title="Ma'lumot">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Egasi</dt>
              <dd className="text-right wrap-break-word">{store.owner_name ?? '—'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Telefon</dt>
              <dd className="text-right">
                {store.phone ? (
                  <a href={`tel:${store.phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1.5 text-brand">
                    <Phone className="size-3.5" aria-hidden />
                    {store.phone}
                  </a>
                ) : (
                  '—'
                )}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Manzil</dt>
              <dd className="text-right wrap-break-word">{store.address ?? '—'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Joylashuv</dt>
              <dd className="text-right">
                {store.lat != null && store.lng != null ? (
                  <a
                    href={mapUrl(store.lat, store.lng)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-brand"
                  >
                    <MapPin className="size-3.5" aria-hidden />
                    Xaritada ko'rish
                  </a>
                ) : (
                  <span className="text-muted">Kiritilmagan</span>
                )}
              </dd>
            </div>
          </dl>
        </Section>

        <Section title="Qarz">
          <p className={clsx('text-3xl font-semibold tracking-tight', store.total_debt > 0 && 'text-danger')}>
            {formatMoney(store.total_debt)}
          </p>
          <p className="text-[13px] text-muted">
            {openingDebt
              ? `Tizimdan oldingi qarz ${formatMoney(openingDebt.amount)} deb kiritilgan. To'lovlar umumiy qarzdan ayiriladi.`
              : 'Tizimdan oldingi qarz kiritilmagan'}
          </p>
          {panel === 'payment' && <PaymentForm storeId={store.id} debt={store.total_debt} onDone={close} />}
          {panel === 'opening' && <OpeningDebtForm details={details} onDone={close} />}
          {panel === 'none' && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPanel('payment')}
                disabled={store.total_debt <= 0}
                className="btn btn-primary"
              >
                To'lov qabul qilish
              </button>
              <button type="button" onClick={() => setPanel('opening')} className="btn btn-secondary">
                {openingDebt ? 'Eski qarzni tuzatish' : 'Eski qarzni kiritish'}
              </button>
            </div>
          )}
        </Section>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Section title="So'nggi to'lovlar">
          {payments.length === 0 ? (
            <p className="text-sm text-muted">Hali to'lov yo'q.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {payments.map((payment) => (
                <li key={payment.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">{formatMoney(payment.amount)}</p>
                    <p className="text-[13px] text-muted wrap-break-word">
                      {METHODS[payment.payment_method]}
                      {payment.receiver && ` · ${payment.receiver.full_name}`}
                      {payment.note && ` · ${payment.note}`}
                    </p>
                  </div>
                  <span className="text-[13px] text-muted">{formatDateTime(payment.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="So'nggi savdolar">
          {orders.length === 0 ? (
            <p className="text-sm text-muted">Hali savdo yo'q. Savdoni kuryer o'z ilovasidan yozadi.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {orders.map((order) => (
                <li key={order.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">{formatMoney(order.total_amount)}</p>
                    <p className="text-[13px] text-muted">
                      {order.courier?.full_name ?? 'Kuryer'}
                      {order.debt_amount > 0 && ` · qarzga: ${formatMoney(order.debt_amount)}`}
                    </p>
                  </div>
                  <span className="text-[13px] text-muted">{formatDateTime(order.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  )
}

export function StorePage() {
  const { id = '' } = useParams()
  const load = useCallback(() => fetchStoreDetails(id), [id])
  const { data, failed, reload } = useLoad(load)

  if (data === undefined) return <LoadStatus loading failed={failed} onRetry={reload} />
  if (data === null) return <p className="card text-sm text-muted">Do'kon topilmadi.</p>
  return (
    <>
      {failed && <LoadStatus loading={false} failed onRetry={reload} />}
      <StoreView details={data} reload={reload} />
    </>
  )
}
