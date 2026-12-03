import { useState } from 'react'
import clsx from 'clsx'
import { BatteryLow, MapPin, X } from 'lucide-react'
import { CopyField } from './CopyField'
import { GPS_SERVER_URL, createGpsCode, revokeGpsCode, type GpsDeviceStatus } from '../lib/gps'
import { agoText } from '../lib/map'
import { formatDateTime } from '../lib/format'

/** Smenadagi kuryerdan shuncha daqiqa signal kelmasa ogohlantiriladi (Traccar oralig'i 60 s tavsiya qilinadi) */
const SILENT_MINUTES = 10

interface GpsSetupProps {
  courier: {
    id: string
    full_name: string
    is_on_shift: boolean
    is_active: boolean
  }
  status: GpsDeviceStatus | undefined
  /** Holat oxirgi marta yuklangan payt (ms) */
  now: number
  onChanged: () => void
}

function StatusLine({ status, onShift, now }: { status: GpsDeviceStatus | undefined; onShift: boolean; now: number }) {
  if (!status) return <span className="text-muted">GPS ilova ulanmagan</span>
  if (!status.last_seen_at) return <span className="text-warn">Kod berilgan, hali signal kelmagan</span>

  const minutes = (now - Date.parse(status.last_seen_at)) / 60_000
  const ago = agoText(status.last_seen_at, now) ?? formatDateTime(status.last_seen_at)
  const silent = onShift && minutes >= SILENT_MINUTES
  const lowBattery = status.last_battery !== null && status.last_battery <= 15
  return (
    <span className={clsx(silent ? 'text-warn' : 'text-muted')}>
      Oxirgi GPS signal: {ago}
      {status.last_battery !== null && (
        <span className={clsx(lowBattery && 'text-danger')}>
          {' · '}
          {lowBattery && <BatteryLow className="inline size-3.5 align-[-2px]" aria-hidden />} batareya{' '}
          {status.last_battery}%
        </span>
      )}
      {silent && ' · smenada, lekin signal kelmayapti'}
    </span>
  )
}

function Instructions({ code, name }: { code: string; name: string }) {
  return (
    <div className="space-y-3 rounded-lg border border-line bg-canvas p-3">
      <p className="text-[13px] font-medium text-warn">
        Kod faqat hozir ko'rsatiladi. Kuryer telefoniga yozib bo'lgach, bu oynani yoping.
      </p>
      <CopyField label={`${name}: Device identifier (GPS kod)`} value={code} stacked />
      <CopyField label="Server URL" value={GPS_SERVER_URL} stacked />
      <ol className="list-decimal space-y-1 pl-5 text-[13px] text-muted">
        <li>
          Kuryer telefoniga <b className="text-ink">Traccar Client</b> ilovasini o'rnating (Play Market yoki App Store,
          bepul).
        </li>
        <li>
          Ilovada <b className="text-ink">Device identifier</b> va <b className="text-ink">Server URL</b> ga yuqoridagi
          qiymatlarni yozing.
        </li>
        <li>
          <b className="text-ink">Frequency</b> (oraliq) = 60, <b className="text-ink">Distance</b> = 0,{' '}
          <b className="text-ink">Location accuracy</b> = High, <b className="text-ink">Offline buffering</b> yoqilgan.
        </li>
        <li>
          Joylashuv ruxsatida <b className="text-ink">"Har doim ruxsat berish"</b> (Allow all the time) ni tanlang.
        </li>
        <li>
          Telefon sozlamalarida Traccar uchun <b className="text-ink">batareya tejashni o'chiring</b> (Unrestricted /
          Cheklovsiz). Xiaomi, Redmi, Poco: yana <b className="text-ink">Avtozapusk</b> ni yoqing; Samsung: "Uxlab
          yotgan ilovalar" ro'yxatidan chiqaring.
        </li>
        <li>
          Ilovadagi <b className="text-ink">Service status</b> tugmasini yoqing. Bir daqiqadan so'ng shu yerda "Oxirgi
          GPS signal" chiqadi.
        </li>
      </ol>
      <p className="text-[13px] text-muted">
        Joylashuv faqat kuryer ilovada smenani boshlagan paytdan tugatgunicha saqlanadi. Internet bo'lmasa, Traccar
        nuqtalarni yig'ib, keyin yuboradi.
      </p>
    </div>
  )
}

/** Kuryer qatoridagi GPS (Traccar Client) bo'limi: holat, kod yaratish va o'chirish */
export function GpsSetup({ courier, status, now, onChanged }: GpsSetupProps) {
  const [code, setCode] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<'replace' | 'revoke' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: 'create' | 'revoke') {
    setBusy(true)
    setError(null)
    try {
      if (action === 'create') setCode(await createGpsCode(courier.id))
      else await revokeGpsCode(courier.id)
      setConfirm(null)
    } catch (e) {
      console.error('GPS kod amalida xato:', e)
      setError(
        action === 'create' ? "Kod yaratilmadi. Qayta urinib ko'ring." : "Kod o'chirilmadi. Qayta urinib ko'ring.",
      )
    } finally {
      setBusy(false)
      // Natija noma'lum bo'lsa ham holat bazadan qayta o'qiladi
      onChanged()
    }
  }

  return (
    <div className="space-y-2 text-[13px]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <MapPin className="size-4 shrink-0 text-muted" aria-hidden />
        <StatusLine status={status} onShift={courier.is_on_shift} now={now} />
        {!code && !confirm && courier.is_active && (
          <span className="ml-auto flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => (status ? setConfirm('replace') : void run('create'))}
              className="btn btn-secondary py-1.5 text-[13px]"
            >
              {status ? 'Yangi GPS kod' : 'GPS kod berish'}
            </button>
            {status && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirm('revoke')}
                className="btn btn-secondary py-1.5 text-[13px] text-danger"
              >
                O'chirish
              </button>
            )}
          </span>
        )}
      </div>

      {confirm && (
        <div
          role="alertdialog"
          aria-label="Tasdiqlash"
          className="flex flex-wrap items-center gap-2 rounded-lg bg-warn-soft p-3"
        >
          <p className="min-w-0 flex-1">
            {confirm === 'replace'
              ? "Eski kod ishlamay qoladi: kuryer telefonidagi Traccar'ga yangi kodni yozish kerak bo'ladi."
              : "Kod o'chiriladi va bu kuryerning telefonidan GPS qabul qilinmaydi."}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(confirm === 'replace' ? 'create' : 'revoke')}
            className="btn btn-primary py-1.5 text-[13px]"
          >
            {confirm === 'replace' ? 'Yangi kod yaratish' : "Ha, o'chirish"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirm(null)}
            className="btn btn-secondary py-1.5 text-[13px]"
          >
            Bekor qilish
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}

      {code && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setCode(null)}
            aria-label="GPS sozlash oynasini yopish"
            className="absolute top-2 right-2 rounded p-1 text-muted hover:text-ink"
          >
            <X className="size-4" aria-hidden />
          </button>
          <Instructions code={code} name={courier.full_name} />
        </div>
      )}
    </div>
  )
}
