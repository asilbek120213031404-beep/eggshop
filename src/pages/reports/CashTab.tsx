import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import clsx from 'clsx'
import { HandCoins } from 'lucide-react'
import { LoadStatus } from '../../components/LoadStatus'
import { formatDateTime, formatNumber, parseDecimal } from '../../lib/format'
import { dayLabel, fetchCashReport, monthLabel, recordCashHandover, tashkentDay, tashkentToday } from '../../lib/reports'
import type { CourierCash } from '../../lib/reports'
import { formatMoney } from '../../lib/stores'
import { useLoad } from '../../lib/useLoad'
import type { Cell, Sheet } from '../../lib/xlsx'
import { cell, headCell, headLeft, lastMonths, money } from './reportUtils'
import { ExcelButton, MonthPicker, Stat } from './ui'

/** Ega kuryerdan naqd pul qabul qiladi */
function HandoverForm({ courier, onDone, onClose }: { courier: CourierCash; onDone: () => void; onClose: () => void }) {
  // Bitta so'rov ID: internet uzilib, qayta yuborilsa ham pul ikki marta yozilmaydi
  const [requestId] = useState(() => crypto.randomUUID())
  const [amount, setAmount] = useState(String(courier.balance))
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const value = parseDecimal(amount)
    if (value === null || value <= 0) return setError('Summani to\'g\'ri yozing, masalan: 350 000')
    if (value > courier.balance) return setError(`Kuryer qo'lida ${formatMoney(courier.balance)} bor, undan ko'p bo'lmaydi.`)
    setBusy(true)
    setError(null)
    try {
      await recordCashHandover(requestId, courier.id, value, note)
      onDone()
      onClose()
    } catch (e) {
      console.error('Pul qabul qilishda xato:', e)
      setError(e instanceof Error ? e.message : "Saqlab bo'lmadi.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-line bg-canvas p-3">
      <label className="block">
        <span className="field-label">Qabul qilingan naqd pul, so'm</span>
        <input
          className="input"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          disabled={busy}
          autoFocus
        />
      </label>
      <label className="block">
        <span className="field-label">Izoh (ixtiyoriy)</span>
        <input className="input" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} disabled={busy} />
      </label>
      {error && (
        <p role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="btn btn-primary">
          {busy ? 'Saqlanmoqda...' : error ? 'Qayta yuborish' : 'Qabul qildim'}
        </button>
        <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary">
          Bekor qilish
        </button>
      </div>
    </form>
  )
}

function CashCard({ courier, month, onChanged }: { courier: CourierCash; month: string; onChanged: () => void }) {
  const [open, setOpen] = useState(false)
  const days = courier.days.filter((d) => d.day.startsWith(month))
  const handovers = courier.handovers.filter((h) => tashkentDay(h.created_at).startsWith(month))
  const total = (key: 'sale_cash' | 'debt_cash' | 'noncash' | 'handed') => days.reduce((t, d) => t + Math.round(d[key] * 100), 0) / 100

  return (
    <section className="card min-w-0 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold wrap-break-word">{courier.full_name}</h3>
          <p className="text-[13px] text-muted">
            {courier.login_id && `ID: ${courier.login_id}`}
            {!courier.is_active && ' · bloklangan'}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[13px] text-muted">Qo'lidagi naqd</p>
          <p className={clsx('text-xl font-semibold', courier.balance > 0 && 'text-warn')}>{formatMoney(courier.balance)}</p>
        </div>
      </div>

      {open ? (
        <HandoverForm courier={courier} onDone={onChanged} onClose={() => setOpen(false)} />
      ) : (
        <button type="button" onClick={() => setOpen(true)} disabled={courier.balance <= 0} className="btn btn-primary">
          <HandCoins className="size-4" aria-hidden />
          Pul qabul qilish
        </button>
      )}

      {days.length === 0 ? (
        <p className="text-sm text-muted">{monthLabel(month)} oyida pul harakati yo'q.</p>
      ) : (
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full min-w-120 text-sm">
            <thead className="border-b border-line text-[13px] text-muted">
              <tr>
                <th className={`${headLeft} pl-5`}>Kun</th>
                <th className={headCell}>Sotuvda naqd</th>
                <th className={headCell}>Qarzdan naqd</th>
                <th className={headCell}>Topshirdi</th>
                <th className={`${headCell} pr-5`} title="Karta va o'tkazma: kassaga kirmaydi">Karta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {days.toReversed().map((d) => (
                <tr key={d.day}>
                  <td className="py-2.5 pr-3 pl-5 whitespace-nowrap">{dayLabel(d.day)}</td>
                  <td className={cell}>{d.sale_cash ? formatNumber(d.sale_cash) : '—'}</td>
                  <td className={cell}>{d.debt_cash ? formatNumber(d.debt_cash) : '—'}</td>
                  <td className={clsx(cell, d.handed > 0 && 'font-semibold text-brand')}>{d.handed ? formatNumber(d.handed) : '—'}</td>
                  <td className={`${cell} pr-5 text-muted`}>{d.noncash ? formatNumber(d.noncash) : '—'}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-line font-semibold">
              <tr>
                <td className="py-2.5 pr-3 pl-5">Jami</td>
                <td className={cell}>{formatNumber(total('sale_cash'))}</td>
                <td className={cell}>{formatNumber(total('debt_cash'))}</td>
                <td className={cell}>{formatNumber(total('handed'))}</td>
                <td className={`${cell} pr-5 text-muted`}>{formatNumber(total('noncash'))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {handovers.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-brand">Topshirilgan pullar ({handovers.length})</summary>
          <ul className="mt-2 divide-y divide-line">
            {handovers.map((h) => (
              <li key={h.id} className="flex flex-wrap justify-between gap-x-3 py-2">
                <span>
                  <span className="font-medium">{formatMoney(h.amount)}</span>
                  {h.note && <span className="text-muted"> · {h.note}</span>}
                </span>
                <span className="text-muted">
                  {formatDateTime(h.created_at)} · {h.received_by}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

function cashSheets(couriers: CourierCash[], month: string): Sheet[] {
  const days: Cell[][] = [['Kuryer', 'Kun', "Sotuvda naqd (so'm)", "Qarzdan naqd (so'm)", "Topshirdi (so'm)", "Karta / o'tkazma (so'm)"]]
  const handovers: Cell[][] = [['Kuryer', 'Vaqt', "Summa (so'm)", 'Qabul qildi', 'Izoh']]
  for (const c of couriers) {
    for (const d of c.days.filter((x) => x.day.startsWith(month))) {
      days.push([c.full_name, d.day, money(d.sale_cash), money(d.debt_cash), money(d.handed), money(d.noncash)])
    }
    for (const h of c.handovers.filter((x) => tashkentDay(x.created_at).startsWith(month))) {
      handovers.push([c.full_name, formatDateTime(h.created_at), money(h.amount), h.received_by, h.note])
    }
  }
  return [
    { name: "Qo'lidagi naqd", rows: [['Kuryer', 'ID', "Qo'lidagi naqd (so'm)"], ...couriers.map((c) => [c.full_name, c.login_id, money(c.balance)])] },
    { name: `Kassa ${monthLabel(month)}`, rows: days },
    { name: 'Topshirilgan pullar', rows: handovers },
  ]
}

export function CashTab() {
  const today = tashkentToday()
  const months = lastMonths(today)
  const [month, setMonth] = useState(months[0])
  const from = `${months[11]}-01`
  const load = useCallback(() => fetchCashReport(from, today), [from, today])
  const { data, failed, reload } = useLoad(load)
  const totalCash = (data ?? []).reduce((t, c) => t + Math.round(c.balance * 100), 0) / 100

  return (
    <div className="space-y-4">
      <MonthPicker months={months} value={month} onChange={setMonth} />
      <div>
        <ExcelButton fileName={`Kassa ${month}`} disabled={!data} sheets={() => cashSheets(data ?? [], month)} />
      </div>
      {!data && <LoadStatus loading failed={failed} onRetry={reload} />}
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Stat
              label="Kuryerlar qo'lidagi jami naqd"
              value={<span className={clsx(totalCash > 0 && 'text-warn')}>{formatMoney(totalCash)}</span>}
              note="Hali sizga topshirilmagan naqd pul"
            />
          </div>
          {data.length === 0 && <p className="text-sm text-muted">Hali kuryer qo'shilmagan.</p>}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {data.map((courier) => (
              <CashCard key={courier.id} courier={courier} month={month} onChanged={reload} />
            ))}
          </div>
          {failed && <LoadStatus loading={false} failed onRetry={reload} />}
        </>
      )}
      <p className="text-xs text-muted">
        Qo'lidagi naqd = sotuvda va eski qarzdan olingan naqd pul − sizga topshirilgan pul. Karta va o'tkazma to'g'ridan-to'g'ri
        hisobga tushgani uchun kassaga kirmaydi.
      </p>
    </div>
  )
}
