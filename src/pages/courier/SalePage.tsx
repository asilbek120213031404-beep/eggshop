import { useCallback, useState } from 'react'
import type { ReactNode } from 'react'
import clsx from 'clsx'
import { ArrowLeft, Minus, Plus } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { LoadStatus } from '../../components/LoadStatus'
import { PageHeader } from '../../components/PageHeader'
import {
  checkIn,
  createExchange,
  createOrder,
  currentPosition,
  fetchSaleContext,
  fetchStoreDebt,
  formatStock,
  lineCents,
  payDebt,
  saveLastReceipt,
  toCents,
} from '../../lib/courier'
import type { CourierProduct, PaymentMethod, ReceiptData, SaleContext, StepResult } from '../../lib/courier'
import { formatNumber, parseDecimal } from '../../lib/format'
import { formatMoney } from '../../lib/stores'
import { useLoad } from '../../lib/useLoad'
import { useCourier } from './courierContext'

const money = (cents: number) => formatMoney(cents / 100)

/** Fletka va dona butun son, kg 2 xonali kasr */
function parseQuantity(text: string, product: CourierProduct): number | null {
  if (!text.trim()) return 0
  const value = parseDecimal(text)
  if (value === null || value > 100_000) return null
  if (product.unit !== 'kg' && !Number.isInteger(value)) return null
  return value
}

function parseCount(text: string): number | null {
  if (!text.trim()) return 0
  return /^\d{1,4}$/.test(text.trim()) ? Number(text.trim()) : null
}

function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="space-y-3.5 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold tracking-wide text-muted">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

function Stepper({
  value,
  onChange,
  unit,
  label,
  disabled,
  large,
}: {
  value: string
  onChange: (value: string) => void
  unit: string
  label: string
  disabled: boolean
  large?: boolean
}) {
  const step = (delta: number) => {
    const current = parseDecimal(value) ?? 0
    onChange(String(Math.max(0, Math.round(current) + delta)))
  }
  const buttonClass = clsx('flex shrink-0 items-center justify-center rounded-xl disabled:opacity-50', large ? 'size-13' : 'size-11')

  return (
    <div className="flex items-center justify-between gap-3">
      <button type="button" onClick={() => step(-1)} disabled={disabled} aria-label={`${label}: kamaytirish`} className={clsx(buttonClass, 'border border-line-strong bg-surface')}>
        <Minus className="size-5" aria-hidden />
      </button>
      <label className="flex min-w-0 items-baseline justify-center gap-2">
        <span className="sr-only">{label}</span>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          inputMode="decimal"
          placeholder="0"
          className={clsx(
            'w-full min-w-0 bg-transparent text-center font-bold outline-none disabled:opacity-60',
            large ? 'max-w-32 text-[44px] leading-tight' : 'max-w-20 text-2xl',
          )}
        />
        <span className="shrink-0 text-muted">{unit}</span>
      </label>
      <button type="button" onClick={() => step(1)} disabled={disabled} aria-label={`${label}: ko'paytirish`} className={clsx(buttonClass, 'bg-brand text-on-brand')}>
        <Plus className="size-5" aria-hidden />
      </button>
    </div>
  )
}

type StepName = 'order' | 'pay' | 'exchange'

function SaleForm({ ctx }: { ctx: SaleContext }) {
  const { profile } = useCourier()
  const navigate = useNavigate()
  const { store, products, prices, stock } = ctx
  const eggs = products.filter((p) => p.unit === 'fletka')

  const [quantities, setQuantities] = useState<Record<string, string>>({})
  // Narxni kuryer o'zi yozadi (17-bosqich). Boshida mahsulotning standart narxi turadi.
  const [priceTexts, setPriceTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries(products.map((p) => [p.id, String(prices.get(p.id) ?? '')])),
  )
  // Odatda almashtiriladigan tuxum: mashinada eng ko'p bo'lgani
  const [exchangeProductId, setExchangeProductId] = useState(
    () => eggs.toSorted((a, b) => (stock.get(b.id) ?? 0) * b.items_per_unit - (stock.get(a.id) ?? 0) * a.items_per_unit)[0]?.id ?? '',
  )
  const [broken, setBroken] = useState('')
  const [good, setGood] = useState('')
  const [goodTouched, setGoodTouched] = useState(false)
  const [paidText, setPaidText] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('cash')
  // So'rov ID'lari sahifa ochiq turganda o'zgarmaydi: qayta urinish ikki marta yozmaydi
  const [requestIds] = useState(() => ({ order: crypto.randomUUID(), pay: crypto.randomUUID(), exchange: crypto.randomUUID() }))
  const [done, setDone] = useState<StepName[]>([])
  const [busy, setBusy] = useState(false)
  const [unknown, setUnknown] = useState(false)
  const [error, setError] = useState('')
  const locked = busy || unknown || done.length > 0

  // Hisob tiyinda, butun son bilan
  // Mashinada bor mahsulotlar yuqorida
  const ordered = products.toSorted((a, b) => Number((stock.get(b.id) ?? 0) > 0) - Number((stock.get(a.id) ?? 0) > 0))
  const lines = ordered.map((product) => {
    const quantity = parseQuantity(quantities[product.id] ?? '', product)
    const parsed = parseDecimal(priceTexts[product.id] ?? '')
    const priceOk = parsed !== null && parsed > 0
    const price = priceOk ? parsed : 0
    return { product, quantity, price, priceOk, cents: quantity && priceOk ? lineCents(quantity, price) : 0 }
  })
  const badQuantity = lines.some((l) => l.quantity === null)
  const sold = lines.filter((l) => (l.quantity ?? 0) > 0)
  const badPrice = sold.filter((l) => !l.priceOk)
  const totalC = sold.reduce((sum, l) => sum + l.cents, 0)
  const oldDebtC = toCents(Math.max(0, store.total_debt))

  const paidValue = paidText.trim() ? parseDecimal(paidText) : 0
  const paidC = paidValue === null ? null : toCents(paidValue)
  const salePaidC = Math.min(paidC ?? 0, totalC)
  const debtPayC = Math.max(0, (paidC ?? 0) - totalC)
  const debtAddC = totalC - salePaidC
  const overpaid = debtPayC > oldDebtC
  const newDebtC = toCents(store.total_debt) + debtAddC - debtPayC

  const brokenCount = parseCount(broken)
  const goodCount = parseCount(good)
  const hasExchange = (brokenCount ?? 0) > 0 || (goodCount ?? 0) > 0

  /**
   * Mashinadagidan ko'p sotib bo'lmaydi (foydalanuvchi qarori, 2026-12-02). Fletkada donada
   * solishtiriladi: almashtirib berilgan butun tuxum ham shu tuxumdan ketadi.
   */
  function isOver(product: CourierProduct, quantity: number): boolean {
    const inCar = stock.get(product.id) ?? 0
    if (product.unit !== 'fletka') return toCents(quantity) > toCents(inCar)
    const given = product.id === exchangeProductId ? (goodCount ?? 0) : 0
    return Math.round(quantity * product.items_per_unit) + given > Math.round(inCar * product.items_per_unit)
  }
  const overStock = lines.filter((l) => isOver(l.product, l.quantity ?? 0))

  let status: { label: string; className: string } | null = null
  if (totalC > 0) {
    if (salePaidC >= totalC) status = { label: method === 'card' ? 'Karta' : 'Naqd', className: 'bg-brand-soft text-brand' }
    else if (salePaidC === 0) status = { label: 'Nasiya', className: 'bg-danger-soft text-danger' }
    else status = { label: 'Qisman', className: 'bg-warn-soft text-warn' }
  }

  function setQuantity(productId: string, value: string) {
    setQuantities((q) => ({ ...q, [productId]: value }))
  }

  function setPrice(productId: string, value: string) {
    setPriceTexts((p) => ({ ...p, [productId]: value }))
    // Eski "narxni tuzating" xabari tuzatilgandan keyin qolib ketmasin
    if (!unknown) setError('')
  }

  function setBrokenValue(value: string) {
    setBroken(value)
    // Odatda nechta singan olinsa, shuncha butun beriladi
    if (!goodTouched) setGood(value)
  }

  async function runStep(name: StepName): Promise<StepResult> {
    if (name === 'order') {
      return createOrder({
        requestId: requestIds.order,
        storeId: store.id,
        items: sold.map((l) => ({ product_id: l.product.id, quantity: l.quantity ?? 0, unit_price: l.price })),
        expectedTotal: totalC / 100,
        paid: salePaidC / 100,
        method: salePaidC > 0 ? method : null,
      })
    }
    if (name === 'pay') return payDebt({ requestId: requestIds.pay, storeId: store.id, amount: debtPayC / 100, method })
    return createExchange({
      requestId: requestIds.exchange,
      storeId: store.id,
      courierId: profile.id,
      productId: exchangeProductId,
      broken: brokenCount ?? 0,
      good: goodCount ?? 0,
    })
  }

  async function save() {
    setError('')
    if (badQuantity) return setError("Miqdorni to'g'ri kiriting. Fletka va dona butun son bo'ladi.")
    if (badPrice.length > 0)
      return setError(`Narxni to'g'ri yozing (0 dan katta, masalan 40000): ${badPrice.map((l) => l.product.name).join(', ')}.`)
    if (paidC === null) return setError("Berilgan pulni to'g'ri kiriting, masalan: 150000")
    if (brokenCount === null || goodCount === null) return setError('Singan va butun tuxum sonini butun son bilan kiriting.')
    if (overpaid) return setError(`Ortiqcha pul: tovar ${money(totalC)}, eski qarz ${money(oldDebtC)}. Berilgan pulni tekshiring.`)
    if (hasExchange && !exchangeProductId) return setError('Almashtiriladigan tuxum turini tanlang.')
    if (overStock.length > 0)
      return setError(`Mashinada buncha yo'q: ${overStock.map((l) => l.product.name).join(', ')}. Miqdorni kamaytiring.`)
    if (totalC === 0 && debtPayC === 0 && !hasExchange) return setError("Tovar miqdorini, to'lovni yoki singan tuxumni kiriting.")

    const steps: StepName[] = []
    if (totalC > 0) steps.push('order')
    if (debtPayC > 0) steps.push('pay')
    if (hasExchange) steps.push('exchange')

    setBusy(true)
    const saved = [...done]
    let warning: string | null = null
    for (const step of steps) {
      if (saved.includes(step)) continue
      const result = await runStep(step)
      if (result.status === 'saved') {
        saved.push(step)
        setDone([...saved])
        continue
      }
      if (result.status === 'unknown') {
        setBusy(false)
        setUnknown(true)
        setError("Javob kelmadi. Saqlangan bo'lishi mumkin: hech narsani o'zgartirmasdan \"Qayta yuborish\" ni bosing.")
        return
      }
      // Hech narsa saqlanmagan bo'lsa, kuryer formani tuzatadi
      if (saved.length === 0) {
        setBusy(false)
        setError(result.message)
        return
      }
      warning = `Bir qismi saqlanmadi: ${result.message}`
      break
    }

    const orderSaved = saved.includes('order')
    const paySaved = saved.includes('pay')
    const exchangeSaved = saved.includes('exchange')
    const debtAdded = orderSaved ? debtAddC : 0
    const debtPaid = paySaved ? debtPayC : 0
    const fresh = await fetchStoreDebt(store.id)
    const newDebt = fresh ?? (store.total_debt * 100 + debtAdded - debtPaid) / 100
    const oldDebt = (toCents(newDebt) - debtAdded + debtPaid) / 100

    // "Keldim" belgisi: joylashuv bo'lsa yoziladi, chekni kutib qolmaydi
    void currentPosition(5000).then((c) => c && checkIn(profile.id, store.id, c.latitude, c.longitude))

    const receipt: ReceiptData = {
      storeName: store.name,
      customerName: store.owner_name,
      courierName: profile.full_name,
      createdAt: new Date().toISOString(),
      lines: orderSaved
        ? sold.map((l) => ({ name: l.product.name, unit: l.product.unit, quantity: l.quantity ?? 0, price: l.price, total: l.cents / 100 }))
        : [],
      total: orderSaved ? totalC / 100 : 0,
      paidForSale: orderSaved ? salePaidC / 100 : 0,
      paidForDebt: debtPaid / 100,
      method: (orderSaved && salePaidC > 0) || paySaved ? method : null,
      debtAdded: debtAdded / 100,
      oldDebt,
      newDebt,
      broken: exchangeSaved ? (brokenCount ?? 0) : 0,
      good: exchangeSaved ? (goodCount ?? 0) : 0,
      warning,
    }
    saveLastReceipt(receipt)
    navigate('/receipt', { replace: true, state: { fresh: true } })
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="space-y-1 bg-brand px-5 pt-4 pb-5 text-on-brand">
        {!locked && (
          <Link to="/sale" className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-[10px] px-2 text-[15px] opacity-85 hover:bg-on-brand/15">
            <ArrowLeft className="size-4.5" aria-hidden />
            Orqaga
          </Link>
        )}
        <h1 className="text-2xl font-bold wrap-break-word">{store.name}</h1>
        {(store.address || store.owner_name) && (
          <p className="text-sm opacity-80 wrap-break-word">{[store.owner_name, store.address].filter(Boolean).join(' · ')}</p>
        )}
      </header>

      <main className="flex-1 space-y-3.5 px-4 pt-4 pb-4">
        <Section title="1. NECHTA TOVAR BERILDI">
          {products.length === 0 && <p className="text-sm text-muted">Faol mahsulot yo'q.</p>}
          {lines.map(({ product, quantity, priceOk }) => {
            const inCar = stock.get(product.id) ?? 0
            const over = isOver(product, quantity ?? 0)
            const storePrice = prices.get(product.id) ?? 0
            const priceText = priceTexts[product.id] ?? ''
            const changed = priceOk && parseDecimal(priceText) !== storePrice
            const priceInvalid = (quantity ?? 0) > 0 && !priceOk
            return (
              <div key={product.id} className="space-y-2 border-t border-line pt-3 first:border-t-0 first:pt-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                  <span className="font-semibold wrap-break-word">{product.name}</span>
                </div>
                <Stepper
                  value={quantities[product.id] ?? ''}
                  onChange={(v) => setQuantity(product.id, v)}
                  unit={product.unit}
                  label={product.name}
                  disabled={locked}
                  large={products.length === 1}
                />
                <label className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="w-26 shrink-0 text-[13px] text-muted">Narxi (1 {product.unit}):</span>
                  <span className="relative min-w-0 flex-1 basis-40">
                    <input
                      className={clsx('input pr-14', priceInvalid && 'border-danger')}
                      inputMode="decimal"
                      value={priceText}
                      onChange={(e) => setPrice(product.id, e.target.value)}
                      disabled={locked}
                      aria-label={`${product.name}: narxi, so'm`}
                      aria-invalid={priceInvalid || undefined}
                    />
                    <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm text-muted">so'm</span>
                  </span>
                </label>
                {(changed || priceInvalid) && (
                  <p className={clsx('text-[13px]', priceInvalid ? 'text-danger' : 'text-muted')}>
                    {priceInvalid ? "Narxni yozing (0 dan katta). " : ''}
                    Standart narx: {formatNumber(storePrice)} so'm
                    {changed && !locked && (
                      <button type="button" onClick={() => setPrice(product.id, String(storePrice))} className="ml-2 font-medium text-brand">
                        qaytarish
                      </button>
                    )}
                  </p>
                )}
                <p className={clsx('text-[13px]', over ? 'font-semibold text-danger' : 'text-muted')}>
                  {inCar < 0 ? (
                    <span className="font-semibold text-danger">
                      Mashinada: 0 (kamomad {formatStock(inCar, product).replace('−', '')} — ombordan olingandan ko'p sotilgan)
                    </span>
                  ) : (
                    <>Mashinada: {formatStock(inCar, product)}</>
                  )}
                  {over && inCar >= 0 && " — buncha yo'q, sotib bo'lmaydi"}
                </p>
              </div>
            )
          })}
        </Section>

        {eggs.length > 0 && (
          <Section title="2. SINGAN TUXUM ALMASHTIRISH">
            {eggs.length > 1 && (
              <label className="block">
                <span className="field-label">Tuxum turi</span>
                <select value={exchangeProductId} onChange={(e) => setExchangeProductId(e.target.value)} disabled={locked} className="input">
                  {eggs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1 rounded-xl bg-canvas p-3">
                <p className="text-[13px] text-muted">Singani oldim (dona)</p>
                <Stepper value={broken} onChange={setBrokenValue} unit="ta" label="Singan tuxum" disabled={locked} />
              </div>
              <div className="space-y-1 rounded-xl bg-canvas p-3">
                <p className="text-[13px] text-muted">Butun berdim (dona)</p>
                <Stepper
                  value={good}
                  onChange={(v) => {
                    setGoodTouched(true)
                    setGood(v)
                  }}
                  unit="ta"
                  label="Butun tuxum"
                  disabled={locked}
                />
              </div>
            </div>
            <p className="text-[13px] text-muted">Singan tuxum qarzga yozilmaydi.</p>
          </Section>
        )}

        <Section
          title={`${eggs.length > 0 ? 3 : 2}. MIJOZ QANCHA PUL BERDI?`}
          aside={status && <span className={clsx('tag font-semibold', status.className)}>{status.label}</span>}
        >
          <label className="flex h-15 items-center gap-2.5 rounded-xl border-2 border-brand px-3.5">
            <span className="sr-only">Mijoz bergan pul</span>
            <input
              value={paidText}
              onChange={(e) => setPaidText(e.target.value)}
              disabled={locked}
              inputMode="decimal"
              placeholder="0"
              className="min-w-0 flex-1 bg-transparent text-[26px] font-bold outline-none disabled:opacity-60"
            />
            <span className="text-[15px] text-muted">so'm</span>
          </label>

          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={locked || totalC === 0} onClick={() => setPaidText(String(totalC / 100))} className="btn btn-secondary flex-1 basis-36 font-semibold">
              Hammasini berdi
            </button>
            {oldDebtC > 0 && (
              <button type="button" disabled={locked} onClick={() => setPaidText(String((totalC + oldDebtC) / 100))} className="btn btn-secondary flex-1 basis-36 font-semibold">
                Qarzini ham to'ladi
              </button>
            )}
            <button type="button" disabled={locked} onClick={() => setPaidText('')} className="btn btn-secondary flex-1 basis-36 font-semibold">
              Hech narsa bermadi
            </button>
          </div>

          {(paidC ?? 0) > 0 && (
            <div role="radiogroup" aria-label="To'lov usuli" className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-canvas p-1">
              {(['cash', 'card'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={method === m}
                  disabled={locked}
                  onClick={() => setMethod(m)}
                  className={clsx('min-h-11 rounded-[10px] text-sm', method === m ? 'bg-surface font-semibold text-ink shadow-sm' : 'text-muted')}
                >
                  {m === 'cash' ? 'Naqd' : 'Karta'}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-2 rounded-xl bg-canvas px-3.5 py-3 text-[15px]">
            <div className="flex justify-between gap-3">
              <span className="text-muted">Tovar narxi (jami)</span>
              <span className="font-semibold">{money(totalC)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted">Mijoz berdi</span>
              <span className="font-semibold text-brand">{money(paidC ?? 0)}</span>
            </div>
            {debtPayC > 0 && (
              <div className="flex justify-between gap-3">
                <span className="text-muted">Shundan eski qarzga</span>
                <span className="font-semibold text-brand">{money(debtPayC)}</span>
              </div>
            )}
            <div className="flex justify-between gap-3 border-t border-line pt-2">
              <span className="font-semibold">Qarzga yoziladi</span>
              <span className={clsx('font-bold', debtAddC > 0 ? 'text-danger' : 'text-brand')}>{money(debtAddC)}</span>
            </div>
            <p className="text-[13px] text-muted">
              {overpaid
                ? `Eski qarz ${money(oldDebtC)}: berilgan pul undan ko'p.`
                : debtAddC > 0
                  ? `Qolgan pul ${store.name} nomiga qarz bo'lib yoziladi.`
                  : "Qarz qo'shilmaydi."}
            </p>
          </div>
        </Section>
      </main>

      <footer className="sticky bottom-0 space-y-2.5 border-t border-line bg-surface px-5 pt-3.5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-muted">Do'konning umumiy qarzi</p>
            <p className="text-[13px] text-muted">
              Hozir {money(toCents(store.total_debt))}
              {debtAddC > 0 && ` + ${money(debtAddC)}`}
              {debtPayC > 0 && ` − ${money(debtPayC)}`}
            </p>
          </div>
          <span className={clsx('shrink-0 text-lg font-bold', newDebtC > 0 ? 'text-danger' : 'text-brand')}>{money(newDebtC)}</span>
        </div>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button type="button" onClick={save} disabled={busy} className="btn btn-primary min-h-13 w-full text-base font-semibold">
          {busy ? 'Saqlanmoqda...' : unknown ? 'Qayta yuborish' : 'Saqlash va chek chiqarish'}
        </button>
      </footer>
    </div>
  )
}

export function SalePage() {
  const { storeId = '' } = useParams()
  const { profile } = useCourier()
  const load = useCallback(() => fetchSaleContext(profile.id, storeId), [profile.id, storeId])
  const { data: ctx, failed, reload } = useLoad(load)

  if (ctx) return <SaleForm ctx={ctx} />
  return (
    <div className="space-y-4 px-4 py-5">
      <PageHeader title="Sotuv" back={{ to: '/sale', label: "Do'konlar" }} />
      <LoadStatus loading={ctx === undefined} failed={failed} onRetry={reload} />
      {ctx === null && <p className="card text-sm text-muted">Do'kon topilmadi.</p>}
    </div>
  )
}
