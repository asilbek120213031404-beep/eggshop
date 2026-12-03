import { Link } from 'react-router-dom'

interface DocSaveFooterProps {
  busy: boolean
  error: string
  pending: boolean
  submitLabel: string
}

export function DocSaveFooter({ busy, error, pending, submitLabel }: DocSaveFooterProps) {
  return (
    <>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {pending && !busy && (
        <p role="alert" className="text-sm text-danger">
          Natija noma'lum: chek saqlangan bo'lishi mumkin. Internetni tekshirib, "Qayta urinish"ni bosing,
          chek ikki marta yozilmaydi. Sahifadan chiqsangiz, yangi chek yozishdan oldin "So'nggi cheklar"ni
          tekshiring.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="btn btn-primary min-h-12 flex-1 sm:flex-none">
          {busy ? 'Saqlanmoqda...' : pending ? 'Qayta urinish' : submitLabel}
        </button>
        <Link to="/warehouse" className="btn btn-secondary min-h-12">
          {pending ? 'Omborga qaytish' : 'Bekor qilish'}
        </Link>
      </div>
      <p className="text-[13px] text-muted">
        Saqlashdan oldin tekshiring: chekni keyin tahrirlab yoki o'chirib bo'lmaydi.
      </p>
    </>
  )
}
