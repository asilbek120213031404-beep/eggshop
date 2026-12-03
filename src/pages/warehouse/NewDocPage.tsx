import { useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LoadStatus } from '../../components/LoadStatus'
import { PageHeader } from '../../components/PageHeader'
import { parseDecimal } from '../../lib/format'
import { useLoad } from '../../lib/useLoad'
import {
  DOC_LABELS,
  fetchCourierOptions,
  fetchProducts,
  formatQuantity,
  MAX_QUANTITY,
  saveDoc,
} from '../../lib/warehouse'
import type { NewDocItem, Product } from '../../lib/warehouse'
import { DocSaveFooter } from './DocSaveFooter'
import { useDocSave } from './useDocSave'

/** Kirim alohida sahifada (StockInPage): u mahsulot nomi bilan yoziladi */
type CourierDocType = 'out' | 'return'

const SUBTITLES: Record<CourierDocType, string> = {
  out: "Kuryerga berilgan yuk. Har bir yuk olish alohida chek va bitta reys bo'ladi.",
  return: 'Kuryer omborga qaytargan yaroqli va singan mahsulot',
}

interface Row {
  key: string
  productId: string
  quantity: string
  broken: boolean
}

const newRow = (): Row => ({
  key: crypto.randomUUID(),
  productId: '',
  quantity: '',
  broken: false,
})

/** Qatorlarni tekshiradi: xato bo'lsa, uning matnini, aks holda yuboriladigan qatorlarni qaytaradi */
function readRows(rows: Row[], products: Product[], type: CourierDocType): string | NewDocItem[] {
  const items: NewDocItem[] = []

  for (const row of rows) {
    const product = products.find((item) => item.id === row.productId)
    if (!product) return 'Har bir qatorda mahsulotni tanlang.'

    const quantity = parseDecimal(row.quantity)
    if (quantity === null || quantity <= 0 || quantity > MAX_QUANTITY) {
      return `${product.name}: miqdorni to'g'ri kiriting.`
    }
    if ((row.broken || product.unit === 'dona') && !Number.isInteger(quantity)) {
      return `${product.name}: dona butun son bo'lsin.`
    }
    if (type === 'out' && quantity > product.stock) {
      return `${product.name}: omborda faqat ${formatQuantity(product.stock, product.unit)} bor.`
    }
    if (items.some((item) => item.product_id === product.id && item.broken === row.broken)) {
      return `${product.name} ikki marta kiritilgan. Miqdorni bitta qatorga yozing.`
    }
    items.push({ product_id: product.id, quantity, broken: row.broken })
  }

  return items
}

interface RowFieldsProps {
  row: Row
  type: CourierDocType
  products: Product[]
  onChange: (changes: Partial<Row>) => void
  onRemove?: () => void
}

function RowFields({ row, type, products, onChange, onRemove }: RowFieldsProps) {
  const product = products.find((item) => item.id === row.productId)
  const unit = row.broken ? 'dona' : product?.unit

  function selectProduct(productId: string) {
    const selected = products.find((item) => item.id === productId)
    // Singan miqdor donada yoziladi, kg'dagi mahsulotda bunday hisob yo'q
    onChange({ productId, broken: row.broken && selected?.unit !== 'kg' })
  }

  return (
    <li className="flex flex-wrap items-end gap-3 py-4">
      <label className="block min-w-0 flex-[2] basis-full sm:basis-52">
        <span className="field-label">Mahsulot</span>
        <select
          required
          value={row.productId}
          onChange={(e) => selectProduct(e.target.value)}
          className="input"
        >
          <option value="">Tanlang</option>
          {products.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
              {type === 'out' && ` (${formatQuantity(item.stock, item.unit)} bor)`}
              {!item.is_active && ' (nofaol)'}
            </option>
          ))}
        </select>
      </label>
      {type === 'return' && (
        <label className="block min-w-0 flex-1 basis-28">
          <span className="field-label">Holati</span>
          <select
            value={row.broken ? 'broken' : 'good'}
            onChange={(e) => onChange({ broken: e.target.value === 'broken' })}
            className="input"
          >
            <option value="good">Yaroqli</option>
            <option value="broken" disabled={product?.unit === 'kg'}>
              Singan
            </option>
          </select>
        </label>
      )}
      <label className="block min-w-0 flex-1 basis-28">
        <span className="field-label">Miqdori{unit && ` (${unit})`}</span>
        <input
          required
          inputMode="decimal"
          value={row.quantity}
          onChange={(e) => onChange({ quantity: e.target.value })}
          autoComplete="off"
          className="input"
        />
      </label>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Qatorni olib tashlash"
          className="btn btn-secondary min-h-12 px-3.5"
        >
          <Trash2 className="size-4" aria-hidden />
        </button>
      )}
    </li>
  )
}

function DocForm({ type }: { type: CourierDocType }) {
  const products = useLoad(fetchProducts)
  const couriers = useLoad(fetchCourierOptions)
  // Forma ochiq turganda o'zgarmaydi: shu sabab takroriy so'rov ikkinchi chek yaratmaydi
  const [requestId] = useState(() => crypto.randomUUID())
  const [rows, setRows] = useState<Row[]>(() => [newRow()])
  const [courierId, setCourierId] = useState('')
  const [note, setNote] = useState('')
  const { busy, error, setError, pending, send, locked } = useDocSave((code) => {
    if (code === 'INSUFFICIENT_STOCK') products.reload()
  })

  // Nofaol mahsulot va bloklangan kuryerdan faqat qaytarib olish mumkin
  const productOptions = products.data?.filter((item) => item.is_active || type === 'return')
  const courierOptions = couriers.data?.filter((item) => item.is_active || type === 'return')

  function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return void send(pending)
    if (!productOptions) return

    const items = readRows(rows, productOptions, type)
    if (typeof items === 'string') return setError(items)

    const doc = {
      requestId,
      type,
      items,
      courierId,
      // Foydalanuvchi so'rovi bilan chiqim formasida mijoz ismi so'ralmaydi (2026-12-02)
      customerName: '',
      note,
    }
    void send(() => saveDoc(doc))
  }

  if (!productOptions || !courierOptions) {
    return (
      <LoadStatus
        loading
        failed={products.failed || couriers.failed}
        onRetry={() => {
          products.reload()
          couriers.reload()
        }}
      />
    )
  }

  if (productOptions.length === 0) {
    return (
      <p className="card text-sm text-muted">
        Omborda mahsulot yo'q.{' '}
        <Link to="/warehouse/in" className="font-medium text-brand underline">
          Avval kirim qiling
        </Link>
      </p>
    )
  }

  if (courierOptions.length === 0) {
    return (
      <p className="card text-sm text-muted">
        Faol kuryer yo'q.{' '}
        <Link to="/couriers" className="font-medium text-brand underline">
          Kuryerlar sahifasini ochish
        </Link>
      </p>
    )
  }

  return (
    <form onSubmit={submit} className="card max-w-3xl space-y-4">
      <fieldset disabled={locked} className="min-w-0 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block min-w-0">
            <span className="field-label">Kuryer</span>
            <select
              required
              value={courierId}
              onChange={(e) => setCourierId(e.target.value)}
              className="input"
            >
              <option value="">Tanlang</option>
              {courierOptions.map((courier) => (
                <option key={courier.id} value={courier.id}>
                  {courier.full_name}
                  {!courier.is_active && ' (bloklangan)'}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div>
          <ul className="divide-y divide-line border-y border-line">
            {rows.map((row) => (
              <RowFields
                key={row.key}
                row={row}
                type={type}
                products={productOptions}
                onChange={(changes) =>
                  setRows((current) =>
                    current.map((item) => (item.key === row.key ? { ...item, ...changes } : item)),
                  )
                }
                onRemove={
                  rows.length > 1
                    ? () => setRows((current) => current.filter((item) => item.key !== row.key))
                    : undefined
                }
              />
            ))}
          </ul>
          <button
            type="button"
            onClick={() => setRows((current) => [...current, newRow()])}
            className="btn btn-secondary mt-4"
          >
            <Plus className="size-4" aria-hidden />
            Yana mahsulot
          </button>
        </div>

        {type === 'return' && (
          <p className="text-[13px] text-muted">
            Singan tuxum donada yoziladi va ombor qoldig'iga qo'shilmaydi.
          </p>
        )}

        <label className="block">
          <span className="field-label">Izoh (ixtiyoriy)</span>
          <input
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            autoComplete="off"
            className="input"
          />
        </label>
      </fieldset>

      <DocSaveFooter busy={busy} error={error} pending={pending !== null} submitLabel="Chekni saqlash" />
    </form>
  )
}

export function NewDocPage({ type }: { type: CourierDocType }) {
  return (
    <div className="space-y-5">
      <PageHeader title={DOC_LABELS[type]} subtitle={SUBTITLES[type]} back={{ to: '/warehouse', label: 'Ombor' }} />
      {/* key: boshqa turga o'tilganda forma va requestId yangilanadi */}
      <DocForm key={type} type={type} />
    </div>
  )
}
