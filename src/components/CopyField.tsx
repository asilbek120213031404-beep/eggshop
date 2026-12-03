import { useEffect, useId, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import clsx from 'clsx'

interface CopyFieldProps {
  label: string
  value: string
  hideLabel?: boolean
  /** Uzun qiymat: tor ekranda maydon to'liq kenglikda, tugma pastda */
  stacked?: boolean
}

/** Faqat o'qiladigan qiymat va "Nusxa olish" tugmasi */
export function CopyField({ label, value, hideLabel = false, stacked = false }: CopyFieldProps) {
  const id = useId()
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    if (status !== 'copied') return
    const timer = setTimeout(() => setStatus('idle'), 2000)
    return () => clearTimeout(timer)
  }, [status])

  async function copy() {
    try {
      // Clipboard faqat HTTPS yoki localhost'da ishlaydi
      await navigator.clipboard.writeText(value)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }

  return (
    <div>
      <label
        htmlFor={id}
        className={clsx(hideLabel ? 'sr-only' : 'field-label')}
      >
        {label}
      </label>
      <div className={clsx('flex gap-2', stacked && 'flex-col sm:flex-row')}>
        <input
          id={id}
          readOnly
          value={value}
          onFocus={(e) => e.currentTarget.select()}
          className="input bg-canvas font-mono"
        />
        <button
          type="button"
          onClick={copy}
          aria-label={`${label}: nusxa olish`}
          className={clsx('btn btn-secondary shrink-0', stacked && 'self-start')}
        >
          {status === 'copied' ? (
            <Check className="size-4 text-brand" aria-hidden />
          ) : (
            <Copy className="size-4" aria-hidden />
          )}
          {status === 'copied' ? 'Nusxa olindi' : 'Nusxa olish'}
        </button>
      </div>
      <p role="status" className={clsx(status === 'failed' ? 'mt-1 text-sm text-danger' : 'sr-only')}>
        {status === 'failed' && "Nusxa olinmadi. Matnni belgilab, qo'lda nusxa oling."}
        {status === 'copied' && 'Nusxa olindi'}
      </p>
    </div>
  )
}
