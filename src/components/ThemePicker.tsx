import { useState } from 'react'
import clsx from 'clsx'
import { Monitor, Moon, Sun } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { getThemeChoice, setThemeChoice } from '../lib/theme'
import type { ThemeChoice } from '../lib/theme'

const OPTIONS: { value: ThemeChoice; label: string; icon: LucideIcon }[] = [
  { value: 'system', label: 'Tizim', icon: Monitor },
  { value: 'light', label: "Yorug'", icon: Sun },
  { value: 'dark', label: "Qorong'i", icon: Moon },
]

export function ThemePicker() {
  const [choice, setChoice] = useState(getThemeChoice)

  return (
    <div role="radiogroup" aria-label="Mavzu" className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-canvas p-1">
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={choice === value}
          onClick={() => {
            setThemeChoice(value)
            setChoice(value)
          }}
          className={clsx(
            'inline-flex min-h-11 items-center gap-2 rounded-[10px] px-3.5 text-sm',
            choice === value ? 'bg-surface font-medium text-ink shadow-sm' : 'text-muted hover:text-ink',
          )}
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </button>
      ))}
    </div>
  )
}
