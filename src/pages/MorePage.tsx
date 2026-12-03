import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { MORE_NAV } from '../layout/ownerNav'

/** Telefondagi pastki menyuga sig'magan bo'limlar */
export function MorePage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Yana" />
      <ul className="card divide-y divide-line py-1">
        {MORE_NAV.map(({ path, label, icon: Icon }) => (
          <li key={path}>
            <Link to={path} className="flex min-h-14 items-center gap-3 text-sm">
              <Icon className="size-5 text-muted" aria-hidden />
              <span className="flex-1">{label}</span>
              <ChevronRight className="size-4 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
