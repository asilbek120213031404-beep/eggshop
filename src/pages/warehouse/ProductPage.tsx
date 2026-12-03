import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { LoadStatus } from '../../components/LoadStatus'
import { PageHeader } from '../../components/PageHeader'
import { parseDecimal } from '../../lib/format'
import { supabase } from '../../lib/supabase'
import { useLoad } from '../../lib/useLoad'
import { fetchProducts, formatQuantity, isDefiniteError } from '../../lib/warehouse'
import type { Product } from '../../lib/warehouse'

/** Mahsulotni tahrirlash. Yangi mahsulot kirim formasida ochiladi. */
function ProductForm({ product }: { product: Product }) {
  const navigate = useNavigate()
  const [name, setName] = useState(product.name)
  const [itemsPerUnit, setItemsPerUnit] = useState(String(product.items_per_unit))
  const [price, setPrice] = useState(String(product.default_price))
  const [isActive, setIsActive] = useState(product.is_active)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Birlik o'zgarsa, eski miqdorlarning ma'nosi buziladi. Faqat fletkadagi soni
  // kiritilmagan eski mahsulotni tuzatish mumkin, aks holda baza uni saqlamaydi.
  const fixItems = product.unit === 'fletka' && product.items_per_unit <= 1

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')

    const items = Number(itemsPerUnit)
    const priceValue = parseDecimal(price)

    if (!name.trim()) return setError('Mahsulot nomini kiriting.')
    if (fixItems && (!Number.isInteger(items) || items < 2 || items > 1000)) {
      return setError("Bitta fletkadagi tuxum soni 2 dan 1000 gacha butun son bo'lsin.")
    }
    if (priceValue === null) return setError("Narxni to'g'ri kiriting, masalan: 40000")

    const values = { name: name.trim(), default_price: priceValue, is_active: isActive }

    setBusy(true)
    const { error: saveError } = await supabase
      .from('products')
      .update(fixItems ? { ...values, items_per_unit: items } : values)
      .eq('id', product.id)
      .select('id')
      .single()
    setBusy(false)

    if (!saveError) return navigate('/warehouse')

    console.error('Mahsulotni saqlashda xato:', saveError.code, saveError.message)
    if (saveError.code === '23505') return setError("Bu nomli mahsulot bor. Boshqa nom yozing.")
    setError(
      isDefiniteError(saveError.code)
        ? "Mahsulot saqlanmadi. Sahifani yangilab, qayta urining."
        : "Natija noma'lum. Ombor sahifasida mahsulotni tekshiring.",
    )
  }

  return (
    <form onSubmit={submit} className="card max-w-xl">
      <fieldset disabled={busy} className="space-y-4">
        <p className="text-sm">
          Omborda: <b className="font-semibold">{formatQuantity(product.stock, product.unit)}</b>
          <span className="text-muted"> · birligi o'zgartirilmaydi</span>
        </p>
        <label className="block">
          <span className="field-label">Nomi</span>
          <input
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input"
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="field-label">Sotuv narxi (1 {product.unit}, so'm)</span>
            <input
              required
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="input"
            />
          </label>
          {product.unit === 'fletka' && (
            <label className="block">
              <span className="field-label">1 fletkada nechta tuxum</span>
              <input
                required
                inputMode="numeric"
                value={itemsPerUnit}
                onChange={(e) => setItemsPerUnit(e.target.value)}
                disabled={!fixItems}
                className="input"
              />
            </label>
          )}
        </div>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="size-5 accent-brand"
          />
          Faol (chiqim va savdoda ko'rinadi)
        </label>

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary">
            {busy ? 'Saqlanmoqda...' : 'Saqlash'}
          </button>
          <Link to="/warehouse" className="btn btn-secondary">
            Bekor qilish
          </Link>
        </div>
      </fieldset>
    </form>
  )
}

export function EditProductPage() {
  const { id } = useParams()
  const { data, failed, reload } = useLoad(fetchProducts)
  const product = data?.find((item) => item.id === id)

  return (
    <div className="space-y-5">
      <PageHeader title="Mahsulotni tahrirlash" back={{ to: '/warehouse', label: 'Ombor' }} />
      <LoadStatus loading={!data} failed={failed} onRetry={reload} />
      {data && !product && <p className="card text-sm text-muted">Mahsulot topilmadi.</p>}
      {product && <ProductForm key={product.id} product={product} />}
    </div>
  )
}
