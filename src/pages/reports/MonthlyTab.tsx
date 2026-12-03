import { useState } from 'react'
import clsx from 'clsx'
import { LoadStatus } from '../../components/LoadStatus'
import { formatNumber } from '../../lib/format'
import { fetchMonthlyReport, monthLabel } from '../../lib/reports'
import type { MonthProduct, MonthReport } from '../../lib/reports'
import { formatMoney } from '../../lib/stores'
import { useLoad } from '../../lib/useLoad'
import type { Sheet } from '../../lib/xlsx'
import { cell, change, headCell, headLeft, money, quantity } from './reportUtils'
import { ExcelButton, MonthPicker, Panel, Stat } from './ui'

function ProductsTable({ products }: { products: MonthProduct[] }) {
  if (products.length === 0) return <p className="text-sm text-muted">Bu oyda tovar harakati bo'lmagan.</p>
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full min-w-170 text-sm">
        <thead className="border-b border-line text-[13px] text-muted">
          <tr>
            <th className={clsx(headLeft, 'pl-5')}>Mahsulot</th>
            <th className={headCell}>Kirim</th>
            <th className={headCell}>Kuryerlarga</th>
            <th className={headCell}>Sotildi</th>
            <th className={headCell}>Summa</th>
            <th className={headCell}>Yaroqli qaytdi</th>
            <th className={clsx(headCell, 'pr-5')}>Singan</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {products.map((p) => {
            const broken = p.returned_broken + p.exchange_broken
            return (
              <tr key={p.product_id}>
                <td className="py-2.5 pr-3 pl-5 font-medium wrap-break-word">{p.name}</td>
                <td className={cell}>{quantity(p.stock_in, p.unit)}</td>
                <td className={cell}>{quantity(p.to_couriers, p.unit)}</td>
                <td className={clsx(cell, 'font-semibold')}>{quantity(p.sold, p.unit)}</td>
                <td className={cell}>{p.sales_total ? formatMoney(p.sales_total) : '—'}</td>
                <td className={cell}>{quantity(p.returned_good, p.unit)}</td>
                <td className={clsx(cell, 'pr-5')}>
                  {p.unit === 'fletka' && (broken || p.exchange_good) ? (
                    <span title="Do'kondan olingan · omborga topshirilgan · almashtirib berilgan butun">
                      {formatNumber(p.exchange_broken)} / {formatNumber(p.returned_broken)} / {formatNumber(p.exchange_good)} dona
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {products.some((p) => p.unit === 'fletka') && (
        <p className="px-5 pt-2 text-xs text-muted">
          Singan: do'kondan olingan / omborga topshirilgan / o'rniga berilgan butun tuxum, donada.
        </p>
      )}
    </div>
  )
}

function PeopleTable({ report }: { report: MonthReport }) {
  if (report.couriers.length === 0) return <p className="text-sm text-muted">Bu oyda sotuv yoki to'lov bo'lmagan.</p>
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full min-w-140 text-sm">
        <thead className="border-b border-line text-[13px] text-muted">
          <tr>
            <th className={clsx(headLeft, 'pl-5')}>Kim</th>
            <th className={headCell}>Sotuvlar</th>
            <th className={headCell}>Do'konlar</th>
            <th className={headCell}>Sotuv summasi</th>
            <th className={headCell}>Qabul qilgan pul</th>
            <th className={clsx(headCell, 'pr-5')}>Qarzga</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {report.couriers.map((c) => (
            <tr key={c.user_id}>
              <td className="py-2.5 pr-3 pl-5 font-medium wrap-break-word">
                {c.full_name}
                {c.role === 'owner' && <span className="ml-1.5 text-xs font-normal text-muted">(Ega)</span>}
              </td>
              <td className={cell}>{c.orders || '—'}</td>
              <td className={cell}>{c.stores || '—'}</td>
              <td className={clsx(cell, 'font-semibold')}>{c.sales_total ? formatMoney(c.sales_total) : '—'}</td>
              <td className={cell}>{c.collected ? formatMoney(c.collected) : '—'}</td>
              <td className={clsx(cell, 'pr-5', c.debt_added > 0 && 'text-danger')}>
                {c.debt_added ? formatMoney(c.debt_added) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function YearTable({ months, selected, onSelect }: { months: MonthReport[]; selected: string; onSelect: (m: string) => void }) {
  const max = Math.max(...months.map((m) => m.sales_total), 1)
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full min-w-140 text-sm">
        <thead className="border-b border-line text-[13px] text-muted">
          <tr>
            <th className={clsx(headLeft, 'pl-5')}>Oy</th>
            <th className={headLeft}>Sotuv summasi</th>
            <th className={headCell}>Tushum</th>
            <th className={headCell}>Qarzga yozildi</th>
            <th className={clsx(headCell, 'pr-5')}>Qarz to'landi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {months.map((m) => {
            const collected = m.collected_cash + m.collected_card + m.collected_transfer
            return (
              <tr
                key={m.month}
                onClick={() => onSelect(m.month)}
                className={clsx('cursor-pointer hover:bg-canvas', m.month === selected && 'bg-brand-soft')}
              >
                <td className="py-2.5 pr-3 pl-5 font-medium whitespace-nowrap">
                  <button type="button" className="text-left" onClick={() => onSelect(m.month)}>
                    {monthLabel(m.month)}
                  </button>
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-24 shrink-0 overflow-hidden rounded-full bg-canvas">
                      <div className="h-full bg-brand" style={{ width: `${(m.sales_total / max) * 100}%` }} />
                    </div>
                    <span className="whitespace-nowrap">{m.sales_total ? formatMoney(m.sales_total) : '—'}</span>
                  </div>
                </td>
                <td className={cell}>{collected ? formatMoney(collected) : '—'}</td>
                <td className={clsx(cell, m.debt_added > 0 && 'text-danger')}>{m.debt_added ? formatMoney(m.debt_added) : '—'}</td>
                <td className={clsx(cell, 'pr-5')}>{m.debt_paid ? formatMoney(m.debt_paid) : '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** Excel: 12 oy, tanlangan oyning mahsulotlari va kuryerlari */
function monthlySheets(months: MonthReport[], report: MonthReport): Sheet[] {
  const label = monthLabel(report.month)
  return [
    {
      name: 'Oxirgi 12 oy',
      rows: [
        ['Oy', "Sotuvlar soni", "Do'konlar", "Sotuv summasi (so'm)", "Naqd (so'm)", "Karta (so'm)", "O'tkazma (so'm)", "Jami tushum (so'm)", "Qarzga yozildi (so'm)", "Qarz to'landi (so'm)", "Yangi do'konlar"],
        ...months.map((m) => [
          monthLabel(m.month),
          m.orders,
          m.stores_served,
          money(m.sales_total),
          money(m.collected_cash),
          money(m.collected_card),
          money(m.collected_transfer),
          money(m.collected_cash + m.collected_card + m.collected_transfer),
          money(m.debt_added),
          money(m.debt_paid),
          m.new_stores,
        ]),
      ],
    },
    {
      name: `Mahsulotlar ${label}`,
      rows: [
        ['Mahsulot', 'Birlik', 'Kirim', 'Kuryerlarga', 'Sotildi', "Summa (so'm)", 'Yaroqli qaytdi', "Do'kondan singan (dona)", 'Omborga singan (dona)', 'Almashtirib berilgan (dona)'],
        ...report.products.map((p) => [
          p.name, p.unit, p.stock_in, p.to_couriers, p.sold, money(p.sales_total), p.returned_good,
          p.exchange_broken, p.returned_broken, p.exchange_good,
        ]),
      ],
    },
    {
      name: `Kuryerlar ${label}`,
      rows: [
        ['Kim', 'Sotuvlar', "Do'konlar", "Sotuv summasi (so'm)", "Qabul qilgan pul (so'm)", "Qarzga (so'm)"],
        ...report.couriers.map((c) => [
          c.role === 'owner' ? `${c.full_name} (Ega)` : c.full_name,
          c.orders, c.stores, money(c.sales_total), money(c.collected), money(c.debt_added),
        ]),
      ],
    },
  ]
}

function MonthlyReport({ months }: { months: MonthReport[] }) {
  const [selected, setSelected] = useState(months[0].month)
  const index = months.findIndex((m) => m.month === selected)
  const report = months[index]
  const previous = months[index + 1]
  const collected = report.collected_cash + report.collected_card + report.collected_transfer
  const prevCollected = previous && previous.collected_cash + previous.collected_card + previous.collected_transfer
  const methods = [
    report.collected_cash && `naqd ${formatMoney(report.collected_cash)}`,
    report.collected_card && `karta ${formatMoney(report.collected_card)}`,
    report.collected_transfer && `o'tkazma ${formatMoney(report.collected_transfer)}`,
  ].filter(Boolean)
  const debtChange = report.debt_added - report.debt_paid

  return (
    <div className="space-y-4">
      <MonthPicker months={months.map((m) => m.month)} value={selected} onChange={setSelected} />
      <div>
        <ExcelButton fileName={`Hisobot ${report.month}`} sheets={() => monthlySheets(months, report)} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Sotuv summasi" value={formatMoney(report.sales_total)} note={change(report.sales_total, previous?.sales_total)} />
        <Stat
          label="Tushum (qo'lga kelgan pul)"
          value={formatMoney(collected)}
          note={methods.length ? methods.join(' · ') : change(collected, prevCollected)}
        />
        <Stat
          label="Qarz"
          value={
            <span className={clsx(debtChange > 0 && 'text-danger')}>
              {debtChange > 0 ? '+' : ''}
              {formatMoney(debtChange)}
            </span>
          }
          note={`Qarzga yozildi ${formatMoney(report.debt_added)} · to'landi ${formatMoney(report.debt_paid)}`}
        />
        <Stat
          label="Sotuvlar"
          value={`${report.orders} ta`}
          note={`${report.stores_served} ta do'konga${report.new_stores ? ` · ${report.new_stores} ta yangi do'kon` : ''}`}
        />
      </div>

      <Panel title={`Mahsulotlar · ${monthLabel(selected)}`}>
        <ProductsTable products={report.products} />
      </Panel>

      <Panel title={`Kuryerlar · ${monthLabel(selected)}`}>
        <PeopleTable report={report} />
      </Panel>

      <Panel title="Oxirgi 12 oy">
        <YearTable months={months} selected={selected} onSelect={setSelected} />
      </Panel>
    </div>
  )
}

export function MonthlyTab() {
  const { data, failed, reload } = useLoad(fetchMonthlyReport)
  if (!data) return <LoadStatus loading failed={failed} onRetry={reload} />
  return <MonthlyReport months={data} />
}

