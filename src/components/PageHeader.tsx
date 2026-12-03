import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

interface PageHeaderProps {
  title: string
  subtitle?: string
  /** Ichki sahifalarda sarlavha ustidagi "orqaga" havolasi */
  back?: { to: string; label: string }
  /** O'ng tomondagi tugmalar */
  children?: ReactNode
}

export function PageHeader({ title, subtitle, back, children }: PageHeaderProps) {
  return (
    <div className="space-y-2">
      {back && (
        <Link
          to={back.to}
          className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-[10px] px-2 text-sm font-medium text-muted hover:bg-surface hover:text-ink print:hidden"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-2xl font-semibold tracking-tight wrap-break-word">{title}</h1>
          {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  )
}
