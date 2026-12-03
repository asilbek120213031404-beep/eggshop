import clsx from 'clsx'
import { Menu } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { MORE_NAV, MORE_PATH, OWNER_NAV } from './ownerNav'

const bottomLinkClass = (active: boolean) =>
  clsx(
    'flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs',
    active ? 'font-medium text-brand' : 'text-muted',
  )

/** Kompyuterda yon menyu, telefonda pastki menyu */
export function OwnerLayout({ fullName }: { fullName: string }) {
  const { pathname } = useLocation()
  const moreActive = pathname === MORE_PATH || MORE_NAV.some((item) => pathname === item.path || pathname.startsWith(item.path + '/'))

  return (
    <div className="min-h-svh md:flex">
      <aside className="sticky top-0 hidden h-svh w-58 shrink-0 flex-col gap-1 overflow-y-auto border-r border-line bg-surface px-4 py-6 md:flex print:hidden">
        <div className="px-3 pb-5">
          <Logo />
        </div>
        <nav aria-label="Asosiy menyu" className="flex flex-col gap-1">
          {OWNER_NAV.map(({ path, label, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) =>
                clsx(
                  'flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-sm',
                  isActive ? 'bg-brand-soft font-medium text-brand' : 'text-muted hover:bg-canvas',
                )
              }
            >
              <Icon className="size-4.5 shrink-0" aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto rounded-xl border border-line p-3 text-[13px]">
          <p className="font-semibold break-words">{fullName}</p>
          <p className="text-muted">Ega</p>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 pt-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:px-8 md:py-7 print:p-0">
        <Outlet />
      </main>

      <nav
        aria-label="Pastki menyu"
        className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
      >
        {OWNER_NAV.filter((item) => item.shortLabel).map(({ path, shortLabel, icon: Icon }) => (
          <NavLink key={path} to={path} className={({ isActive }) => bottomLinkClass(isActive)}>
            <Icon className="size-5" aria-hidden />
            {shortLabel}
          </NavLink>
        ))}
        <Link
          to={MORE_PATH}
          aria-current={moreActive ? 'page' : undefined}
          className={bottomLinkClass(moreActive)}
        >
          <Menu className="size-5" aria-hidden />
          Yana
        </Link>
      </nav>
    </div>
  )
}
