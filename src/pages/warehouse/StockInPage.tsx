import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { LoadStatus } from '../../components/LoadStatus'
import { PageHeader } from '../../components/PageHeader'
import { parseDecimal } from '../../lib/format'
import { useLoad } from '../../lib/useLoad'
import {
  fetchProducts,
  formatQuantity,
  MAX_QUANTITY,
  PRODUCT_UNITS,
  productKey,
  saveStockIn,
} from '../../lib/warehouse'
import type { Product, ProductUnit, StockInItem } from '../../lib/warehouse'
import { DocSaveFooter } from './DocSaveFooter'
import { useDocSave } from './useDocSave'

interface Row {
  key: string
  name: string
  quantity: string
  /** Quyidagilar faqat yangi mahsulot uchun */
  unit: ProductUnit
  itemsPerUnit: string
  price: string
}

const newRow = (): Row => ({
  key: crypto.randomUUID(),
  name: '',
  quantity: '',
  unit: 'fletka',
  itemsPerUnit: '30',
  price: '',
})

/**
 * Qatorlarni tekshiradi: xato bo'lsa, uning matnini, aks holda yuboriladigan qatorlarni qaytaradi.
 * Bir xil nomli qatorlar bitta qatorga qo'shiladi.
 */
function readRows(rows: Row[], byKey: Map<string, Product>): string | StockInItem[] {
  // Miqdorlar 2 xonali kasr, shuning uchun yuzdan birlarda butun son bilan qo'shiladi
  const items = new Map<string, StockInItem & { cents: number }>()

  for (const row of rows) {
    const name = row.name.trim().replace(/\s+/g, ' ')
    if (!name) return 'Har bir qatorda mahsulot nomini yozing.'
    if (name.length > 100) return 'Mahsulot nomi 100 belgidan oshmasin.'

    const key = productKey(name)
    const existing = byKey.get(key)
    const earlier = items.get(key)
    const unit = existing?.unit ?? earlier?.newProduct?.unit ?? row.unit

    const quantity = parseDecimal(row.quantity)
    if (quantity === null || quantity <= 0) return `${name}: miqdorni to'g'ri kiriting, masalan: 100`
    if (unit === 'dona' && !Number.isInteger(quantity)) return `${name}: dona butun son bo'lsin.`

    if (earlier) {
      earlier.cents += Math.round(quantity * 100)
      continue
    }

    let newProduct: StockInItem['newProduct']
    if (!existing) {
      const itemsPerUnit = Number(row.itemsPerUnit)
      if (unit === 'fletka' && (!Number.isInteger(itemsPerUnit) || itemsPerUnit < 2 || itemsPerUnit > 1000)) {
        return `${name}: 1 fletkadagi tuxum soni 2 dan 1000 gacha bo'lsin.`
      }
      const price = parseDecimal(row.price)
      if (price === null) return `${name}: sotuv narxini kiriting, masalan: 40000`
      newProduct = { unit, items_per_unit: unit === 'fletka' ? itemsPerUnit : 1, default_price: price }
    }

    items.set(key, { name, quantity, newProduct, cents: Math.round(quantity * 100) })
  }

  const result: StockInItem[] = []
  for (const { name, newProduct, cents } of items.values()) {
    if (cents > MAX_QUANTITY * 100) return `${name}: miqdor juda katta.`
    result.push({ name, quantity: cents / 100, newProduct })
  }
  return result
}

interface RowFieldsProps {
  row: Row
  existing: Product | undefined
  listId: string
  onChange: (changes: Partial<Row>) => void
  onRemove?: () => void
}

function RowFields({ row, existing, listId, onChange, onRemove }: RowFieldsProps) {
  const isNew = row.name.trim() !== '' && !existing
  const unit = existing?.unit ?? (isNew ? row.unit : undefined)

  return (
    <li className="space-y-3 py-4">
      <div className="flex items-end gap-3">
        <label className="block min-w-0 flex-[2]">
          <span className="field-label">Mahsulot nomi</span>
          <input
            required
            maxLength={100}
            list={listId}
            value={row.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="Masalan: Tuxum"
            autoComplete="off"
            className="input"
          />
        </label>
        <label className="block min-w-0 flex-1">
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
            className="btn btn-secondary min-h-12 shrink-0 px-3.5"
          >
            <Trash2 className="size-4" aria-hidden />
          </button>
        )}
      </div>

      {existing && (
        <p className="text-[13px] text-muted">
          Omborda bor: <b className="font-medium text-ink">{formatQuantity(existing.stock, existing.unit)}</b>.
          Miqdor shunga qo'shiladi.
          {!existing.is_active && ' Mahsulot nofaol edi, kirimdan keyin yana faol bo\'ladi.'}
        </p>
      )}

      {isNew && (
        <div className="space-y-3 rounded-xl bg-brand-soft p-4">
          <p className="text-[13px] font-medium text-brand">
            Yangi mahsulot. Birligini tekshiring: keyin uni o'zgartirib bo'lmaydi.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block min-w-0">
              <span className="field-label">Birligi</span>
              <select
                value={row.unit}
                onChange={(e) => onChange({ unit: e.target.value as ProductUnit })}
                className="input"
              >
                {PRODUCT_UNITS.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            {row.unit === 'fletka' && (
              <label className="block min-w-0">
                <span className="field-label">1 fletkada nechta tuxum</span>
                <input
                  required
                  inputMode="numeric"
                  value={row.itemsPerUnit}
                  onChange={(e) => onChange({ itemsPerUnit: e.target.value })}
                  className="input"
                />
              </label>
            )}
            <label className="block min-w-0">
              <span className="field-label">Sotuv narxi (1 {row.unit}, so'm)</span>
              <input
                required
                inputMode="decimal"
                value={row.price}
                onChange={(e) => onChange({ price: e.target.value })}
                placeholder="Masalan: 40000"
                autoComplete="off"
                className="input"
              />
            </label>
          </div>
        </div>
      )}
    </li>
  )
}

function StockInForm() {
  const listId = useId()
  const products = useLoad(fetchProducts)
  // Forma ochiq turganda o'zgarmaydi: shu sabab takroriy so'rov ikkinchi chek yaratmaydi
  const [requestId] = useState(() => crypto.randomUUID())
  const [rows, setRows] = useState<Row[]>(() => [newRow()])
  const [note, setNote] = useState('')
  const { busy, error, setError, pending, send, locked } = useDocSave((code) => {
    if (code === 'UNIT_MISMATCH') products.reload()
  })

  if (!products.data) {
    return <LoadStatus loading failed={products.failed} onRetry={products.reload} />
  }

  const byKey = new Map(products.data.map((product) => [productKey(product.name), product]))

  function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return void send(pending)

    const items = readRows(rows, byKey)
    if (typeof items === 'string') return setError(items)
    void send(() => saveStockIn(requestId, items, note))
  }

  return (
    <form onSubmit={submit} className="card max-w-3xl space-y-4">
      <datalist id={listId}>
        {products.data.map((product) => (
          <option key={product.id} value={product.name} />
        ))}
      </datalist>

      <fieldset disabled={locked} className="min-w-0 space-y-4">
        <div>
          <ul className="divide-y divide-line border-b border-line">
            {rows.map((row) => (
              <RowFields
                key={row.key}
                row={row}
                existing={byKey.get(productKey(row.name))}
                listId={listId}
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

        <label className="block">
          <span className="field-label">Izoh (ixtiyoriy)</span>
          <input
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Masalan: yetkazuvchi nomi"
            autoComplete="off"
            className="input"
          />
        </label>
      </fieldset>

      <DocSaveFooter busy={busy} error={error} pending={pending !== null} submitLabel="Kirimni saqlash" />
    </form>
  )
}

export function StockInPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Kirim"
        subtitle="Omborga kelgan mahsulot. Nomi bir xil bo'lsa, miqdor bor mahsulotga qo'shiladi."
        back={{ to: '/warehouse', label: 'Ombor' }}
      />
      <StockInForm />
    </div>
  )
}
