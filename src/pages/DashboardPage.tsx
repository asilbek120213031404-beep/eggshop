import type { ReactNode } from 'react'
import clsx from 'clsx'
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LoadStatus } from '../components/LoadStatus'
import { PageHeader } from '../components/PageHeader'
import { fetchDashboard } from '../lib/dashboard'
import type { DashboardData } from '../lib/dashboard'
import { formatDateTime, formatNumber, formatTime, formatTodayLong, formatUnitTotals, tashkentDayStart } from '../lib/format'
import { formatMoney } from '../lib/stores'
import { useLoad } from '../lib/useLoad'
import { DOC_LABELS } from '../lib/warehouse'

function Stat({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="card min-w-0">
      <p className="text-[13px] text-muted">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight wrap-break-word">{value}</p>
      {note && <p className="mt-1 text-[13px] text-muted">{note}</p>}
    </div>
  )
}

function Panel({ title, link, children }: { title: string; link?: { to: string; label: string }; children: ReactNode }) {
  return (
    <section className="card min-w-0 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {link && (
          <Link to={link.to} className="text-[13px] font-medium text-brand">
            {link.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

function Dashboard({ data }: { data: DashboardData }) {
  const { products, todayLogs, couriers, salesToday, storesDebt, recentDocs } = data
  const ofType = (type: string) => todayLogs.filter((log) => log.type === type)
  const broken = ofType('return_broken').reduce((total, log) => total + log.quantity, 0)
  const onShift = couriers.filter((courier) => courier.is_on_shift).length
  const stock = formatUnitTotals(
    products.filter((product) => product.is_active).map(({ unit, stock: quantity }) => ({ unit, quantity })),
  )
  const empty = products.filter((product) => product.is_active && product.stock <= 0)

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Ombordagi qoldiq"
          value={stock}
          note={empty.length ? `Tugagan: ${empty.map((product) => product.name).join(', ')}` : 'Barcha faol mahsulotlar'}
        />
        <Stat
          label="Bugun chiqdi"
          value={formatUnitTotals(ofType('out_to_courier'))}
          note={`${data.tripsToday} ta reysda kuryerlarga berildi`}
        />
        <Stat
          label="Bugun qaytdi"
          value={formatUnitTotals(ofType('return_good'))}
          note={broken > 0 ? `Yana ${formatNumber(broken)} dona singan` : 'Yaroqli mahsulot'}
        />
        <Stat
          label="Smenadagi kuryerlar"
          value={
            <>
              {onShift} <span className="text-base font-normal text-muted">/ {couriers.length}</span>
            </>
          }
          note="Faol kuryerlardan"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Stat
          label="Bugungi savdo"
          value={formatMoney(salesToday.total)}
          note={
            salesToday.count
              ? `${salesToday.count} ta savdo · to'landi ${formatMoney(salesToday.paid)} · qarzga ${formatMoney(salesToday.debt)}`
              : "Bugun hali savdo yo'q"
          }
        />
        <Link to="/stores" className="block rounded-2xl hover:ring-2 hover:ring-brand-soft">
          <Stat
            label="Do'konlarning umumiy qarzi"
            value={<span className={clsx(storesDebt.total > 0 && 'text-danger')}>{formatMoney(storesDebt.total)}</span>}
            note={`${storesDebt.debtors} ta qarzdor do'kon`}
          />
        </Link>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Kuryerlar" link={{ to: '/couriers', label: 'Hammasi' }}>
          {couriers.length === 0 ? (
            <p className="text-sm text-muted">Faol kuryer yo'q.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {couriers.map((courier) => (
                <li key={courier.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium wrap-break-word">{courier.full_name}</p>
                    <p className="text-[13px] text-muted">Bugun {courier.tripsToday} ta reys</p>
                  </div>
                  <span
                    className={clsx('tag', courier.is_on_shift ? 'bg-brand-soft text-brand' : 'bg-canvas text-muted')}
                  >
                    {courier.is_on_shift ? 'Smenada' : 'Smenada emas'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="So'nggi harakatlar" link={{ to: '/history', label: 'Tarix' }}>
          {recentDocs.length === 0 ? (
            <p className="text-sm text-muted">Hali harakat yo'q.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {recentDocs.slice(0, 6).map((doc) => (
                <li key={doc.id}>
                  <Link to={`/warehouse/docs/${doc.id}`} className="flex min-h-12 items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="wrap-break-word">
                        {DOC_LABELS[doc.type]}
                        {doc.courier && ` · ${doc.courier.full_name}`}
                      </p>
                      <p className="text-[13px] text-brand">{doc.doc_number}</p>
                    </div>
                    <span className="text-[13px] text-muted">{new Date(doc.created_at) >= tashkentDayStart() ? formatTime(doc.created_at) : formatDateTime(doc.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}

export function DashboardPage() {
  const { data, failed, reload } = useLoad(fetchDashboard)

  return (
    <div className="space-y-5">
      <PageHeader title="Boshqaruv paneli" subtitle={`${formatTodayLong()} · bugungi holat`}>
        <div className="flex flex-wrap gap-2">
          <Link to="/warehouse/in" className="btn btn-primary">
            <ArrowDownToLine className="size-4" aria-hidden />
            Kirim
          </Link>
          <Link to="/warehouse/out" className="btn btn-dark">
            <ArrowUpFromLine className="size-4" aria-hidden />
            Chiqim
          </Link>
        </div>
      </PageHeader>
      {data ? <Dashboard data={data} /> : <LoadStatus loading failed={failed} onRetry={reload} />}
      {data && failed && <LoadStatus loading={false} failed onRetry={reload} />}
    </div>
  )
}
