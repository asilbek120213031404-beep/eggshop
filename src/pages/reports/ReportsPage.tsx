import clsx from 'clsx'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { ActivityTab } from './ActivityTab'
import { CashTab } from './CashTab'
import { DebtorsTab } from './DebtorsTab'
import { MonthlyTab } from './MonthlyTab'

const TABS = [
  { key: 'months', label: 'Oylik hisobot' },
  { key: 'couriers', label: 'Kuryerlar faoliyati' },
  { key: 'cash', label: 'Kassa' },
  { key: 'debtors', label: 'Qarzdorlar' },
] as const

type Tab = (typeof TABS)[number]['key']

export function ReportsPage() {
  // Bo'lim manzilda saqlanadi: sahifa yangilansa ham o'sha bo'lim ochiladi
  const [params, setParams] = useSearchParams()
  const tab: Tab = TABS.find((t) => t.key === params.get('tab'))?.key ?? 'months'

  return (
    <div className="space-y-5">
      <PageHeader title="Hisobotlar" subtitle="Oxirgi 12 oy · Toshkent vaqti bo'yicha" />
      <div className="-mx-1 overflow-x-auto px-1">
        <div className="inline-flex rounded-xl border border-line bg-surface p-1" role="tablist">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setParams(key === 'months' ? {} : { tab: key }, { replace: true })}
              className={clsx(
                'min-h-10 rounded-[9px] px-4 text-sm font-medium whitespace-nowrap',
                tab === key ? 'bg-brand text-on-brand' : 'text-muted hover:text-ink',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {tab === 'months' && <MonthlyTab />}
      {tab === 'couriers' && <ActivityTab />}
      {tab === 'cash' && <CashTab />}
      {tab === 'debtors' && <DebtorsTab />}
    </div>
  )
}
