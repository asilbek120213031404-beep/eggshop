interface LoadStatusProps {
  loading: boolean
  failed: boolean
  onRetry: () => void
}

/** "Yuklanmoqda..." yoki xato va "Qayta urinish" tugmasi */
export function LoadStatus({ loading, failed, onRetry }: LoadStatusProps) {
  if (failed) {
    return (
      <p role="alert" className="text-sm text-danger">
        Ma'lumotni yuklab bo'lmadi.{' '}
        <button type="button" onClick={onRetry} className="font-medium underline">
          Qayta urinish
        </button>
      </p>
    )
  }
  return loading ? <p className="text-sm text-muted">Yuklanmoqda...</p> : null
}
