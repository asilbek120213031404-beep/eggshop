import { useState } from 'react'
import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { LoadStatus } from '../../components/LoadStatus'
import { formatDate, formatNumber } from '../../lib/format'
import { daysBetween, fetchDebtors, tashkentDay, tashkentToday } from '../../lib/reports'
import type { Debtor } from '../../lib/reports'
import { formatMoney } from '../../lib/stores'
import { useLoad } from '../../lib/useLoad'
import type { Sheet } from '../../lib/xlsx'
import { cell, headCell, headLeft, money } from './reportUtils'
import { ExcelButton, Stat } from './ui'

type Sort = 'debt' | 'age'

const BUCKETS = [
  { key: 'd0_30', label: '0–30 kun', color: 'bg-brand' },
  { key: 'd31_60', label: '31–60 kun', color: 'bg-warn' },
  { key: 'd61_90', label: '61–90 kun', color: 'bg-danger/60' },
  { key: 'd90', label: '90+ kun', color: 'bg-danger' },
] as const

/** "12 kun oldin", "bugun", "hech qachon" */
function ago(iso: string | null, today: string): string {
  if (!iso) return 'hech qachon'
  const days = daysBetween(tashkentDay(iso), today)
  if (days <= 0) return 'bugun'
  if (days === 1) return 'kecha'
  return `${days} kun oldin`
}

function ageDays(d: Debtor, today: string): number {
  return d.oldest_unpaid_at ? daysBetween(tashkentDay(d.oldest_unpaid_at), today) : 0
}

function debtorSheets(debtors: Debtor[], today: string): Sheet[] {
  return [
    {
      name: 'Qarzdorlar',
      rows: [
        ["Do'kon", 'Egasi', 'Telefon', 'Manzil', "Jami qarz (so'm)", "0–30 kun (so'm)", "31–60 kun (so'm)", "61–90 kun (so'm)", "90+ kun (so'm)", "Eng eski to'lanmagan qarz (kun)", "Oxirgi to'lov", 'Oxirgi sotuv', 'Holati'],
        ...debtors.map((d) => [
          d.name,
          d.owner_name,
          d.phone,
          d.address,
          money(d.total_debt),
          money(d.d0_30),
          money(d.d31_60),
          money(d.d61_90),
          money(d.d90),
          ageDays(d, today),
          d.last_payment_at ? formatDate(d.last_payment_at) : 'hech qachon',
          d.last_order_at ? formatDate(d.last_order_at) : '',
          d.is_active ? 'Faol' : 'Nofaol',
        ]),
      ],
    },
  ]
}

function AgeBar({ debtor }: { debtor: Debtor }) {
  return (
    <div className="flex h-2 w-full min-w-20 overflow-hidden rounded-full bg-canvas" aria-hidden>
      {BUCKETS.map(({ key, color }) =>
        debtor[key] > 0 ? <div key={key} className={color} style={{ width: `${(debtor[key] / debtor.total_debt) * 100}%` }} /> : null,
      )}
    </div>
  )
}

export function DebtorsTab() {
  const { data, failed, reload } = useLoad(fetchDebtors)
  const [sort, setSort] = useState<Sort>('debt')
  const [oldOnly, setOldOnly] = useState(false)
  const today = tashkentToday()

  if (!data) return <LoadStatus loading failed={failed} onRetry={reload} />

  const sum = (pick: (d: Debtor) => number) => data.reduce((t, d) => t + Math.round(pick(d) * 100), 0) / 100
  const total = sum((d) => d.total_debt)
  const old = sum((d) => d.d31_60 + d.d61_90 + d.d90)
  const veryOld = sum((d) => d.d90)
  const noPayment30 = data.filter((d) => !d.last_payment_at || daysBetween(tashkentDay(d.last_payment_at), today) > 30).length

  const rows = data
    .filter((d) => !oldOnly || d.d31_60 + d.d61_90 + d.d90 > 0)
    .toSorted((a, b) => (sort === 'debt' ? b.total_debt - a.total_debt : ageDays(b, today) - ageDays(a, today)))

  return (
    <div className="space-y-4">
      <div>
        <ExcelButton fileName={`Qarzdorlar ${today}`} sheets={() => debtorSheets(rows, today)} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Jami qarz" value={<span className={clsx(total > 0 && 'text-danger')}>{formatMoney(total)}</span>} note={`${data.length} ta qarzdor do'kon`} />
        <Stat label="30 kundan eski qarz" value={formatMoney(old)} note={total ? `Jami qarzning ${Math.round((old / total) * 100)}%` : undefined} />
        <Stat label="90 kundan eski qarz" value={<span className={clsx(veryOld > 0 && 'text-danger')}>{formatMoney(veryOld)}</span>} note="Undirish qiyinlashadi" />
        <Stat label="30 kundan beri to'lamagan" value={`${noPayment30} ta`} note="Yoki hech qachon to'lamagan do'konlar" />
      </div>

      <section className="card min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 className="mr-auto text-[15px] font-semibold">Qarzdor do'konlar</h2>
          <label className="inline-flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" checked={oldOnly} onChange={(e) => setOldOnly(e.target.checked)} className="size-4 accent-brand" />
            Faqat 30 kundan eski qarzi borlar
          </label>
          <label className="inline-flex items-center gap-2 text-sm">
            <span className="text-muted">Tartib:</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="input min-h-10 w-auto py-1">
              <option value="debt">Qarz miqdori</option>
              <option value="age">Qarz yoshi</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
          {BUCKETS.map(({ key, label, color }) => (
            <span key={key} className="inline-flex items-center gap-1.5">
              <span className={clsx('size-3 rounded-sm', color)} /> {label}
            </span>
          ))}
        </div>

        {rows.length === 0 ? (
          <p className="text-sm text-muted">{data.length ? "Bu shartga mos do'kon yo'q." : "Qarzdor do'kon yo'q."}</p>
        ) : (
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-200 text-sm">
              <thead className="border-b border-line text-[13px] text-muted">
                <tr>
                  <th className={`${headLeft} pl-5`}>Do'kon</th>
                  <th className={headCell}>Jami qarz</th>
                  <th className={`${headLeft} w-32`}>Qarz yoshi</th>
                  {BUCKETS.map(({ key, label }) => (
                    <th key={key} className={headCell}>
                      {label}
                    </th>
                  ))}
                  <th className={`${headCell} pr-5`}>Oxirgi to'lov</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2.5 pr-3 pl-5">
                      <Link to={`/stores/${d.id}`} className="font-medium text-brand hover:underline">
                        {d.name}
                      </Link>
                      <p className="text-[13px] text-muted">
                        {[d.owner_name, d.phone].filter(Boolean).join(' · ') || '—'}
                        {!d.is_active && ' · nofaol'}
                      </p>
                    </td>
                    <td className={clsx(cell, 'font-semibold text-danger')}>{formatMoney(d.total_debt)}</td>
                    <td className="px-3 py-2.5">
                      <AgeBar debtor={d} />
                      <p className="mt-1 text-xs text-muted">{ageDays(d, today)} kun</p>
                    </td>
                    {BUCKETS.map(({ key }) => (
                      <td key={key} className={clsx(cell, key === 'd90' && d[key] > 0 && 'font-semibold text-danger')}>
                        {d[key] ? formatNumber(d[key]) : '—'}
                      </td>
                    ))}
                    <td className={`${cell} pr-5`}>
                      <span className={clsx((!d.last_payment_at || daysBetween(tashkentDay(d.last_payment_at), today) > 30) && 'text-danger')}>
                        {ago(d.last_payment_at, today)}
                      </span>
                      {d.last_order_at && <p className="text-xs text-muted">sotuv: {ago(d.last_order_at, today)}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-xs text-muted">
        Qarz yoshi: to'lovlar avval eng eski qarzni yopadi deb hisoblanadi, qolgan qarz — eng so'nggi sotuvlardan. "Qarz yoshi"
        ustunida to'lanmagan eng eski qarz necha kunligi ko'rsatilgan.
      </p>
    </div>
  )
}
