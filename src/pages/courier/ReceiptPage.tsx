import type { ReactNode } from 'react'
import { Home, Printer } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { BRAND_NAME } from '../../lib/brand'
import { loadLastReceipt } from '../../lib/courier'
import { formatDateTime, formatNumber } from '../../lib/format'
import { METHOD_LABELS } from './saleStatus'

function Line({ label, children, bold }: { label: string; children: ReactNode; bold?: boolean }) {
  return (
    <div className={bold ? 'flex justify-between gap-3 font-bold' : 'flex justify-between gap-3'}>
      <span className="min-w-0 wrap-break-word">{label}</span>
      <span className="shrink-0 text-right">{children}</span>
    </div>
  )
}

const Divider = () => <div className="border-t-2 border-dashed border-line-strong" />

export function ReceiptPage() {
  const receipt = loadLastReceipt()
  const fresh = (useLocation().state as { fresh?: boolean } | null)?.fresh === true

  if (!receipt) {
    return (
      <div className="space-y-4 px-4 py-5">
        <p className="card text-sm text-muted">Bu telefonda hali chek yo'q.</p>
        <Link to="/" className="btn btn-secondary w-full">
          Bosh sahifa
        </Link>
      </div>
    )
  }

  const paid = receipt.paidForSale + receipt.paidForDebt
  const hasExchange = receipt.broken > 0 || receipt.good > 0

  return (
    <div className="flex min-h-svh flex-col">
      <div className="space-y-0.5 px-5 pt-6 pb-2 print:hidden">
        <h1 className="text-[22px] font-bold">{fresh ? 'Saqlandi, chek tayyor' : 'Oxirgi chek'}</h1>
        <p className="text-sm text-muted">Printer telefonga ulangan bo'lsa, "Chop etish" ni bosing.</p>
        {receipt.warning && (
          <p role="alert" className="mt-2 rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">
            {receipt.warning}
          </p>
        )}
      </div>

      <div className="flex flex-1 justify-center px-5 py-3 print:p-0">
        <article className="h-fit w-full max-w-72 space-y-2.5 border border-line bg-surface px-4.5 py-5 font-mono text-[13px] leading-normal print:max-w-none print:border-0 print:p-0">
          <div className="flex flex-col text-center">
            <span className="text-xs">{BRAND_NAME}</span>
            <span className="text-[15px] font-bold uppercase wrap-break-word">{receipt.storeName}</span>
            {receipt.customerName && <span className="wrap-break-word">Mijoz: {receipt.customerName}</span>}
            <span>{formatDateTime(receipt.createdAt)}</span>
            <span className="wrap-break-word">Kuryer: {receipt.courierName}</span>
          </div>

          {receipt.lines.length > 0 && (
            <>
              <Divider />
              <div>
                {receipt.lines.map((line) => (
                  <div key={line.name} className="py-0.5">
                    <p className="wrap-break-word">{line.name}</p>
                    <Line label={`${formatNumber(line.quantity)} ${line.unit} × ${formatNumber(line.price)}`}>{formatNumber(line.total)}</Line>
                  </div>
                ))}
                <Line label="Jami" bold>
                  {formatNumber(receipt.total)}
                </Line>
              </div>
            </>
          )}

          {hasExchange && (
            <>
              <Divider />
              <div>
                <Line label="Singan olindi">{receipt.broken} ta</Line>
                <Line label="Butun berildi">{receipt.good} ta</Line>
              </div>
            </>
          )}

          <Divider />
          <div>
            {receipt.oldDebt !== null && <Line label="Oldingi qarz">{formatNumber(receipt.oldDebt)}</Line>}
            <Line label={`To'ladi${paid > 0 && receipt.method ? ` (${METHOD_LABELS[receipt.method]})` : ''}`}>{formatNumber(paid)}</Line>
            {receipt.paidForDebt > 0 && <Line label=" shundan qarzga">{formatNumber(receipt.paidForDebt)}</Line>}
            {receipt.debtAdded > 0 && <Line label="Qarzga yozildi">{formatNumber(receipt.debtAdded)}</Line>}
            {receipt.newDebt !== null && (
              <div className="text-sm">
                <Line label="Yangi qarz" bold>
                  {formatNumber(receipt.newDebt)}
                </Line>
              </div>
            )}
          </div>

          <Divider />
          <p className="text-center">Rahmat!</p>
        </article>
      </div>

      <div className="sticky bottom-0 space-y-2.5 border-t border-line bg-surface px-5 pt-3.5 pb-[calc(1rem+env(safe-area-inset-bottom))] print:hidden">
        <button type="button" onClick={() => window.print()} className="btn btn-primary min-h-13 w-full text-base font-semibold">
          <Printer className="size-5" aria-hidden />
          Chop etish
        </button>
        <Link to={fresh ? '/sale' : '/'} className="btn btn-secondary min-h-12 w-full text-[15px] font-semibold">
          {fresh ? "Keyingi do'konga o'tish" : (
            <>
              <Home className="size-4.5" aria-hidden />
              Bosh sahifa
            </>
          )}
        </Link>
        {fresh && (
          <Link to="/" className="btn min-h-11 w-full text-muted">
            Bosh sahifa
          </Link>
        )}
      </div>
    </div>
  )
}
