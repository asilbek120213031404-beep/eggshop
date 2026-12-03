import type { ReactNode } from 'react'
import clsx from 'clsx'
import { FileSpreadsheet } from 'lucide-react'
import { monthLabel } from '../../lib/reports'
import { downloadXlsx } from '../../lib/xlsx'
import type { Sheet } from '../../lib/xlsx'

// Hisobot bo'limlari uchun umumiy qismlar

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="card min-w-0">
      <p className="text-[13px] text-muted">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight wrap-break-word">{value}</p>
      {note && <p className="mt-1 text-[13px] text-muted">{note}</p>}
    </div>
  )
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card min-w-0 space-y-3">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {children}
    </section>
  )
}

/** Oylar tanlovi: yangisi chapda */
export function MonthPicker({ months, value, onChange }: { months: string[]; value: string; onChange: (m: string) => void }) {
  return (
    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="Oy">
      {months.map((month) => (
        <button
          key={month}
          type="button"
          role="radio"
          aria-checked={month === value}
          onClick={() => onChange(month)}
          className={clsx(
            'min-h-10 shrink-0 rounded-full border px-3.5 text-sm whitespace-nowrap',
            month === value ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface hover:bg-canvas',
          )}
        >
          {monthLabel(month)}
        </button>
      ))}
    </div>
  )
}

/** "Excel" tugmasi: bosilganda varaqlarni yig'ib, .xlsx yuklab beradi */
export function ExcelButton({ fileName, sheets, disabled }: { fileName: string; sheets: () => Sheet[]; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => downloadXlsx(fileName, sheets())}
      className="btn btn-secondary"
    >
      <FileSpreadsheet className="size-4 text-brand" aria-hidden />
      Excel'ga yuklab olish
    </button>
  )
}

