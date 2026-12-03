import { useCallback, useState } from 'react'
import clsx from 'clsx'
import { Download } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LoadStatus } from '../components/LoadStatus'
import { PageHeader } from '../components/PageHeader'
import { formatDate, formatNumber, formatTime, tashkentDayStart } from '../lib/format'
import { useLoad } from '../lib/useLoad'
import { DOC_LABELS, fetchHistory, HISTORY_LIMIT } from '../lib/warehouse'
import type { HistoryDoc, HistoryItem, WarehouseDocType } from '../lib/warehouse'

const PERIODS = { today: 'Bugun', week: '7 kun', month: 'Shu oy' } as const
type Period = keyof typeof PERIODS

const TYPES: { value: WarehouseDocType | null; label: string }[] = [
  { value: null, label: 'Hammasi' },
  { value: 'in', label: 'Kirim' },
  { value: 'out', label: 'Chiqim' },
  { value: 'return', label: 'Qaytish' },
]

const TAGS: Record<WarehouseDocType, string> = {
  in: 'bg-brand-soft text-brand',
  out: 'bg-warn-soft text-warn',
  return: 'bg-canvas text-ink',
}

function periodStart(period: Period): Date {
  if (period === 'today') return tashkentDayStart()
  if (period === 'week') return tashkentDayStart(6)
  return tashkentDayStart(0, true)
}

const itemUnit = (item: HistoryItem) => (item.type === 'return_broken' ? 'dona singan' : item.product.unit)

function itemsText(items: HistoryItem[]): string {
  return items
    .toSorted((a, b) => a.product.name.localeCompare(b.product.name))
    .map((item) => `${item.product.name} ${formatNumber(item.quantity)} ${itemUnit(item)}`)
    .join(', ')
}

function who(doc: HistoryDoc): string {
  if (doc.type === 'in') return 'Yetkazuvchi → ombor'
  const courier = doc.courier?.full_name ?? 'Kuryer'
  if (doc.type === 'return') return `${courier} → ombor`
  return doc.customer_name ? `Ombor → ${courier} → ${doc.customer_name}` : `Ombor → ${courier}`
}

/** Excel uchun: har bir mahsulot alohida qator, ";" ajratuvchi, UTF-8 BOM bilan */
function downloadCsv(docs: HistoryDoc[], period: Period) {
  const cell = (value: string | number) => {
    const text = String(value)
    return /[;"\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }
  const rows = [['Sana', 'Vaqt', 'Chek', 'Turi', 'Kuryer', 'Mahsulot', 'Miqdor', 'Birlik']]
  for (const doc of docs.toReversed()) {
    for (const item of doc.items) {
      rows.push([
        formatDate(doc.created_at),
        formatTime(doc.created_at),
        doc.doc_number,
        DOC_LABELS[doc.type],
        doc.courier?.full_name ?? '',
        item.product.name,
        // Excel ruscha/o'zbekcha sozlamada kasrni vergul bilan o'qiydi
        String(item.quantity).replace('.', ','),
        itemUnit(item),
      ])
    }
  }
  const csv = '﻿' + rows.map((row) => row.map(cell).join(';')).join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `harakatlar-${PERIODS[period].toLowerCase().replace(' ', '-')}-${formatDate(new Date().toISOString())}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={clsx(
        'min-h-11 rounded-full border px-3.5 text-[13px]',
        active ? 'border-ink bg-ink text-on-ink' : 'border-line bg-surface',
      )}
    >
      {children}
    </button>
  )
}

/** Filtr o'zgarganda `key` bilan qayta ochiladi, shuning uchun eski natija ko'rinib qolmaydi */
function HistoryResults({ period, type }: { period: Period; type: WarehouseDocType | null }) {
  const load = useCallback(() => fetchHistory(periodStart(period), type), [period, type])
  const { data: docs, failed, reload } = useLoad(load)

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-muted">{docs ? `${docs.length} ta chek` : ''}</p>
        <button
          type="button"
          onClick={() => docs && downloadCsv(docs, period)}
          disabled={!docs?.length}
          className="btn btn-dark"
        >
          <Download className="size-4" aria-hidden />
          Excel'ga yuklab olish
        </button>
      </div>

      <LoadStatus loading={!docs} failed={failed} onRetry={reload} />
      {docs?.length === 0 && <p className="card text-sm text-muted">Bu davrda harakat yo'q.</p>}
      {docs && docs.length > 0 && <HistoryList docs={docs} period={period} />}
    </>
  )
}

export function HistoryPage() {
  const [period, setPeriod] = useState<Period>('today')
  const [type, setType] = useState<WarehouseDocType | null>(null)

  return (
    <div className="space-y-5">
      <PageHeader title="Harakatlar tarixi" subtitle="Kirim, chiqim va qaytishlar, har biri chek bilan" />

      <div className="flex flex-wrap gap-2">
        {(Object.keys(PERIODS) as Period[]).map((value) => (
          <Chip key={value} active={period === value} onClick={() => setPeriod(value)}>
            {PERIODS[value]}
          </Chip>
        ))}
        <span className="mx-1 hidden w-px bg-line sm:block" aria-hidden />
        {TYPES.map(({ value, label }) => (
          <Chip key={label} active={type === value} onClick={() => setType(value)}>
            {label}
          </Chip>
        ))}
      </div>

      <HistoryResults key={`${period}:${type}`} period={period} type={type} />
    </div>
  )
}

function HistoryList({ docs, period }: { docs: HistoryDoc[]; period: Period }) {
  return (
        <div className="card @container p-2">
          {/* Keng ekranda jadval, torida kartochkalar */}
          <ul className="divide-y divide-line">
            <li className="hidden px-3 py-2.5 text-[13px] text-muted @3xl:grid @3xl:grid-cols-[6.5rem_6rem_minmax(0,1fr)_minmax(0,16rem)_7.5rem] @3xl:gap-4">
              <span>Vaqt</span>
              <span>Turi</span>
              <span>Mahsulot</span>
              <span>Kim → qayerga</span>
              <span>Chek</span>
            </li>
            {docs.map((doc) => (
              <li
                key={doc.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-3 py-3 text-sm @3xl:grid-cols-[6.5rem_6rem_minmax(0,1fr)_minmax(0,16rem)_7.5rem] @3xl:items-center"
              >
                <span className="text-[13px] text-muted">
                  {period === 'today' ? formatTime(doc.created_at) : `${formatDate(doc.created_at)} ${formatTime(doc.created_at)}`}
                </span>
                <span className="justify-self-end @3xl:justify-self-start">
                  <span className={clsx('tag', TAGS[doc.type])}>{DOC_LABELS[doc.type]}</span>
                </span>
                <span className="col-span-2 wrap-break-word @3xl:col-span-1">{itemsText(doc.items)}</span>
                <span className="col-span-2 text-[13px] text-muted wrap-break-word @3xl:col-span-1 @3xl:text-sm @3xl:text-ink">
                  {who(doc)}
                </span>
                <Link to={`/warehouse/docs/${doc.id}`} className="col-span-2 font-medium text-brand @3xl:col-span-1">
                  {doc.doc_number}
                </Link>
              </li>
            ))}
          </ul>
          {docs.length === HISTORY_LIMIT && (
            <p className="px-3 py-2 text-[13px] text-muted">
              Faqat oxirgi {HISTORY_LIMIT} ta chek ko'rsatildi. Qisqaroq davrni tanlang.
            </p>
          )}
        </div>
  )
}
