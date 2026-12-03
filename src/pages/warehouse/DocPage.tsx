import { useCallback } from 'react'
import type { ReactNode } from 'react'
import { ArrowLeft, Printer } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { LoadStatus } from '../../components/LoadStatus'
import { BRAND_NAME } from '../../lib/brand'
import { formatDateTime, formatNumber } from '../../lib/format'
import { useLoad } from '../../lib/useLoad'
import { DOC_LABELS, fetchDoc } from '../../lib/warehouse'
import type { WarehouseDoc, WarehouseDocItem, WarehouseDocType } from '../../lib/warehouse'

const SIGNATURES: Record<WarehouseDocType, { from: string; to: string }> = {
  in: { from: 'yetkazuvchi', to: 'Ega' },
  out: { from: 'Ega', to: 'kuryer' },
  return: { from: 'kuryer', to: 'Ega' },
}

const isBroken = (item: WarehouseDocItem) => item.type === 'return_broken'
const itemUnit = (item: WarehouseDocItem) => (isBroken(item) ? 'dona singan' : item.product.unit)

/** Har bir birlik alohida jamlanadi: fletka, dona, kg va singan dona bir-biriga qo'shilmaydi */
function totalsByUnit(items: WarehouseDocItem[]): [unit: string, total: number][] {
  const totals = new Map<string, number>()
  for (const item of items) {
    const unit = itemUnit(item)
    // Miqdorlar 2 xonali kasr, shuning uchun yuzdan birlarda butun son bilan qo'shiladi
    totals.set(unit, (totals.get(unit) ?? 0) + Math.round(item.quantity * 100))
  }
  return Array.from(totals, ([unit, total]) => [unit, total / 100])
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-0.5 text-[13px]">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 text-right wrap-break-word">{children}</dd>
    </div>
  )
}

function Receipt({ doc }: { doc: WarehouseDoc }) {
  const { from, to } = SIGNATURES[doc.type]
  const items = doc.items.toSorted(
    (a, b) => a.product.name.localeCompare(b.product.name) || a.type.localeCompare(b.type),
  )

  return (
    <article className="w-full max-w-95 space-y-3.5 border border-line bg-surface px-7 py-8 print:mx-auto print:border-0 print:p-0">
      <p className="text-center text-lg font-semibold wrap-break-word">{BRAND_NAME}</p>
      <h1 className="border-y border-dashed border-line-strong py-2.5 text-center text-sm font-semibold tracking-wider uppercase">
        {DOC_LABELS[doc.type]} cheki
      </h1>

      <dl>
        <Line label="Chek raqami">№ {doc.doc_number}</Line>
        <Line label="Sana va vaqt">{formatDateTime(doc.created_at)}</Line>
        {doc.courier && <Line label="Kuryer">{doc.courier.full_name}</Line>}
        {doc.customer_name && <Line label="Mijoz">{doc.customer_name}</Line>}
        {doc.creator && <Line label="Ega">{doc.creator.full_name}</Line>}
      </dl>

      <div className="border-t border-dashed border-line-strong pt-2">
        <div className="flex justify-between text-[13px] text-muted" aria-hidden>
          <span>Mahsulot</span>
          <span>Miqdori</span>
        </div>
        <ul>
          {items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4 py-1.5 text-sm">
              <span className="min-w-0 wrap-break-word">{item.product.name}</span>
              <b className="shrink-0 font-semibold">
                {formatNumber(item.quantity)} {itemUnit(item)}
              </b>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex justify-between gap-4 border-t border-dashed border-line-strong pt-2 font-semibold">
        <span>Jami</span>
        <div className="text-right">
          {totalsByUnit(items).map(([unit, total]) => (
            <p key={unit}>
              {formatNumber(total)} {unit}
            </p>
          ))}
        </div>
      </div>

      {doc.note && <p className="text-[13px] wrap-break-word">Izoh: {doc.note}</p>}

      <div className="flex gap-4 pt-12 text-[13px] text-muted">
        <p className="flex-1 border-t border-ink pt-1.5">Topshirdi ({from})</p>
        <p className="flex-1 border-t border-ink pt-1.5">Qabul qildi ({to})</p>
      </div>

      {items.some(isBroken) && (
        <p className="text-[13px] text-muted">Singan tuxum ombor qoldig'iga qo'shilmadi.</p>
      )}
    </article>
  )
}

export function DocPage() {
  const { id = '' } = useParams()
  const load = useCallback(() => fetchDoc(id), [id])
  const { data: doc, failed, reload } = useLoad(load)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2 print:hidden">
        <Link to="/warehouse" className="btn btn-secondary">
          <ArrowLeft className="size-4" aria-hidden />
          Omborga qaytish
        </Link>
        {doc && (
          <button type="button" onClick={() => window.print()} className="btn btn-primary">
            <Printer className="size-4" aria-hidden />
            Chop etish
          </button>
        )}
      </div>
      <LoadStatus loading={doc === undefined} failed={failed} onRetry={reload} />
      {doc === null && <p className="card text-sm text-muted">Chek topilmadi.</p>}
      {doc && <Receipt doc={doc} />}
    </div>
  )
}
