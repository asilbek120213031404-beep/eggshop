import { useState } from 'react'
import clsx from 'clsx'
import { ChevronRight, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LoadStatus } from '../../components/LoadStatus'
import { PageHeader } from '../../components/PageHeader'
import { fetchStores, formatMoney } from '../../lib/stores'
import type { Store } from '../../lib/stores'
import { useLoad } from '../../lib/useLoad'

const FILTERS = { all: 'Hammasi', debtors: 'Qarzdorlar', inactive: 'Nofaol' } as const
type Filter = keyof typeof FILTERS

function matches(store: Store, filter: Filter): boolean {
  if (filter === 'inactive') return !store.is_active
  return store.is_active && (filter === 'all' || store.total_debt > 0)
}

function StoreRow({ store }: { store: Store }) {
  const contact = [store.owner_name, store.phone].filter(Boolean).join(' · ')
  return (
    <li>
      <Link to={`/stores/${store.id}`} className="flex min-h-16 items-center gap-3 py-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold wrap-break-word">{store.name}</p>
          {contact && <p className="text-[13px] text-muted wrap-break-word">{contact}</p>}
          {store.address && <p className="text-[13px] text-muted wrap-break-word">{store.address}</p>}
        </div>
        <div className="shrink-0 text-right">
          {store.total_debt > 0 ? (
            <>
              <p className="text-xs text-muted">Qarzi</p>
              <p className="font-semibold text-danger">{formatMoney(store.total_debt)}</p>
            </>
          ) : (
            <p className="text-[13px] text-muted">Qarzi yo'q</p>
          )}
        </div>
        <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
      </Link>
    </li>
  )
}

export function StoresPage() {
  const stores = useLoad(fetchStores)
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')

  const query = search.trim().toLowerCase()
  const visible = stores.data?.filter(
    (store) =>
      matches(store, filter) &&
      [store.name, store.owner_name, store.phone, store.address].some((text) =>
        text?.toLowerCase().includes(query),
      ),
  )
  const totalDebt = stores.data?.reduce((sum, store) => sum + Math.round(store.total_debt * 100), 0) ?? 0
  const debtors = stores.data?.filter((store) => store.total_debt > 0).length ?? 0

  return (
    <div className="space-y-5">
      <PageHeader title="Do'konlar" subtitle="Mijoz do'konlar va ularning qarzi">
        <Link to="/stores/new" className="btn btn-primary">
          <Plus className="size-4" aria-hidden />
          Do'kon qo'shish
        </Link>
      </PageHeader>

      {stores.data && stores.data.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="card">
            <p className="text-[13px] text-muted">Do'konlarning umumiy qarzi</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{formatMoney(totalDebt / 100)}</p>
          </div>
          <div className="card">
            <p className="text-[13px] text-muted">Qarzdor do'konlar</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">
              {debtors} <span className="text-base font-normal text-muted">/ {stores.data.length}</span>
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {(Object.keys(FILTERS) as Filter[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={clsx(
              'min-h-11 rounded-full border px-3.5 text-[13px]',
              filter === key ? 'border-ink bg-ink text-on-ink' : 'border-line bg-surface',
            )}
          >
            {FILTERS[key]}
          </button>
        ))}
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Nomi, egasi yoki telefon"
          aria-label="Do'kon qidirish"
          className="min-h-11 min-w-0 flex-1 basis-48 rounded-full border border-line bg-surface px-4 text-base sm:max-w-72 md:text-sm"
        />
      </div>

      <LoadStatus loading={!stores.data} failed={stores.failed} onRetry={stores.reload} />
      {stores.data?.length === 0 && (
        <p className="card text-sm text-muted">Hali do'kon yo'q. "Do'kon qo'shish" ni bosing.</p>
      )}
      {stores.data && stores.data.length > 0 && visible?.length === 0 && (
        <p className="card text-sm text-muted">Mos do'kon topilmadi.</p>
      )}
      {visible && visible.length > 0 && (
        <ul className="card divide-y divide-line py-1">
          {visible.map((store) => (
            <StoreRow key={store.id} store={store} />
          ))}
        </ul>
      )}
    </div>
  )
}
