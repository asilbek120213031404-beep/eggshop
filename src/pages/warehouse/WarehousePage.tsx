import { useState } from 'react'
import clsx from 'clsx'
import { ArrowDownToLine, ArrowUpFromLine, ChevronRight, Undo2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LoadStatus } from '../../components/LoadStatus'
import { PageHeader } from '../../components/PageHeader'
import { formatDateTime, formatNumber } from '../../lib/format'
import { useLoad } from '../../lib/useLoad'
import { DOC_LABELS, fetchProducts, fetchRecentDocs, formatQuantity } from '../../lib/warehouse'
import type { Product, WarehouseDocSummary } from '../../lib/warehouse'

// Shundan ko'p mahsulot bo'lsa, qidiruv chiqadi
const SEARCH_FROM = 8

const ACTIONS: { to: string; label: string; hint: string; icon: LucideIcon; className: string }[] = [
  {
    to: '/warehouse/in',
    label: 'Kirim',
    hint: 'Omborga mahsulot keldi',
    icon: ArrowDownToLine,
    className: 'bg-brand text-on-brand hover:bg-brand-dark',
  },
  {
    to: '/warehouse/out',
    label: 'Chiqim',
    hint: 'Kuryerga yuk berish',
    icon: ArrowUpFromLine,
    className: 'bg-ink text-on-ink hover:bg-ink-hover',
  },
  {
    to: '/warehouse/return',
    label: 'Qaytarish',
    hint: 'Kuryer yukni qaytardi',
    icon: Undo2,
    className: 'border border-line bg-surface hover:bg-canvas',
  },
]

function ProductRow({ product }: { product: Product }) {
  return (
    <li>
      <Link
        to={`/warehouse/products/${product.id}`}
        aria-label={`${product.name}: ${formatQuantity(product.stock, product.unit)}. Tahrirlash`}
        className="flex min-h-16 items-center gap-3 py-3"
      >
        <div className="min-w-0 flex-1">
          <p className="font-semibold wrap-break-word">{product.name}</p>
          <p className="text-[13px] text-muted">
            {formatNumber(product.default_price)} so'm / {product.unit}
            {product.unit === 'fletka' && ` · ${product.items_per_unit} dona`}
            {!product.is_active && ' · nofaol'}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className={clsx('text-lg font-semibold', product.stock <= 0 && 'text-muted')}>
            {formatQuantity(product.stock, product.unit)}
          </p>
          {product.out_today > 0 && (
            <p className="text-[13px] text-muted">
              Bugun chiqdi: {formatNumber(product.out_today)}
            </p>
          )}
        </div>
        <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
      </Link>
    </li>
  )
}

function RecentDoc({ doc }: { doc: WarehouseDocSummary }) {
  const people = [doc.courier?.full_name, doc.customer_name].filter(Boolean).join(' → ')
  return (
    <li>
      <Link
        to={`/warehouse/docs/${doc.id}`}
        className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm"
      >
        <span className="font-medium text-brand">{doc.doc_number}</span>
        <span className={clsx('tag', doc.type === 'out' ? 'bg-warn-soft text-warn' : 'bg-brand-soft text-brand')}>
          {DOC_LABELS[doc.type]}
        </span>
        <span className="min-w-0 flex-1 basis-40 wrap-break-word">{people}</span>
        <span className="text-[13px] text-muted">{formatDateTime(doc.created_at)}</span>
      </Link>
    </li>
  )
}

export function WarehousePage() {
  const products = useLoad(fetchProducts)
  const docs = useLoad(fetchRecentDocs)
  const [search, setSearch] = useState('')
  const [showInactive, setShowInactive] = useState(false)

  const query = search.trim().toLowerCase()
  const active = products.data?.filter((product) => product.is_active) ?? []
  const inactive = products.data?.filter((product) => !product.is_active) ?? []
  const visible = [...active, ...(showInactive ? inactive : [])].filter((product) =>
    product.name.toLowerCase().includes(query),
  )

  return (
    <div className="space-y-6">
      <PageHeader title="Ombor" subtitle="Mahsulotlar va ombordagi qoldiq" />

      <div className="grid gap-3 sm:grid-cols-3">
        {ACTIONS.map(({ to, label, hint, icon: Icon, className }) => (
          <Link
            key={to}
            to={to}
            className={clsx('flex min-h-16 items-center gap-3 rounded-2xl px-4 py-3', className)}
          >
            <Icon className="size-6 shrink-0" aria-hidden />
            <span>
              <span className="block font-semibold">{label}</span>
              <span className="block text-[13px] opacity-80">{hint}</span>
            </span>
          </Link>
        ))}
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold">Omborda</h2>
          {products.data && products.data.length > SEARCH_FROM && (
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Qidirish"
              aria-label="Mahsulot qidirish"
              className="min-h-11 min-w-0 flex-1 basis-40 rounded-full border border-line bg-surface px-4 text-base sm:max-w-60 md:text-sm"
            />
          )}
        </div>
        <LoadStatus loading={!products.data} failed={products.failed} onRetry={products.reload} />
        {products.data?.length === 0 && (
          <p className="card text-sm text-muted">
            Ombor bo'sh. Mahsulot kelganda <b className="font-medium text-ink">"Kirim"</b> ni bosing: nomi va
            miqdorini yozasiz, mahsulot shu yerda paydo bo'ladi.
          </p>
        )}
        {products.data && products.data.length > 0 && visible.length === 0 && (
          <p className="card text-sm text-muted">
            {query ? 'Mos mahsulot topilmadi.' : "Faol mahsulot yo'q."}
          </p>
        )}
        {visible.length > 0 && (
          <ul className="card divide-y divide-line py-1">
            {visible.map((product) => (
              <ProductRow key={product.id} product={product} />
            ))}
          </ul>
        )}
        {inactive.length > 0 && (
          <button
            type="button"
            onClick={() => setShowInactive((value) => !value)}
            className="min-h-11 text-sm font-medium text-brand"
          >
            {showInactive ? 'Nofaol mahsulotlarni yashirish' : `Nofaol mahsulotlar (${inactive.length})`}
          </button>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-[15px] font-semibold">So'nggi cheklar</h2>
        <LoadStatus loading={!docs.data} failed={docs.failed} onRetry={docs.reload} />
        {docs.data?.length === 0 && <p className="card text-sm text-muted">Hali chek yo'q.</p>}
        {docs.data && docs.data.length > 0 && (
          <ul className="card divide-y divide-line py-1">
            {docs.data.map((doc) => (
              <RecentDoc key={doc.id} doc={doc} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
