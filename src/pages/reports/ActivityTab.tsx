import { useCallback, useState } from 'react'
import clsx from 'clsx'
import { LoadStatus } from '../../components/LoadStatus'
import { formatDate, formatTime } from '../../lib/format'
import { dayLabel, fetchCourierActivity, monthCalendar, monthLabel, saveDaysOff, tashkentToday, weekdayIndex } from '../../lib/reports'
import type { CourierActivity } from '../../lib/reports'
import { formatMoney } from '../../lib/stores'
import { useLoad } from '../../lib/useLoad'
import type { Cell, Sheet } from '../../lib/xlsx'
import { lastMonths, money } from './reportUtils'
import { ExcelButton, MonthPicker } from './ui'

const WEEKDAYS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']

function hours(minutes: number): string {
  if (minutes < 60) return `${minutes} daq`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} soat ${m} daq` : `${h} soat`
}

/** Haftalik dam olish kunlarini tanlash (Ega) */
function DaysOffEditor({ courier, onSaved, onClose }: { courier: CourierActivity; onSaved: () => void; onClose: () => void }) {
  const [days, setDays] = useState(courier.days_off)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toggle = (index: number) => setDays((current) => (current.includes(index) ? current.filter((d) => d !== index) : [...current, index]))

  async function save() {
    if (days.length > 6) return setError("Kamida bitta ish kuni bo'lishi kerak.")
    setBusy(true)
    setError(null)
    try {
      await saveDaysOff(courier.id, days)
      onSaved()
      onClose()
    } catch (e) {
      console.error("Dam olish kunlarini saqlab bo'lmadi:", e)
      setError("Saqlab bo'lmadi. Internetni tekshirib, qayta urining.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-line bg-canvas p-3">
      <p className="text-[13px] text-muted">Dam olish kunlarini belgilang:</p>
      <div className="flex flex-wrap gap-1.5">
        {WEEKDAYS.map((label, index) => (
          <button
            key={label}
            type="button"
            aria-pressed={days.includes(index)}
            onClick={() => toggle(index)}
            disabled={busy}
            className={clsx(
              'min-h-10 min-w-11 rounded-lg border px-2 text-sm font-medium',
              days.includes(index) ? 'border-warn bg-warn-soft text-warn' : 'border-line bg-surface',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={save} disabled={busy} className="btn btn-primary">
          {busy ? 'Saqlanmoqda...' : 'Saqlash'}
        </button>
        <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary">
          Bekor qilish
        </button>
      </div>
    </div>
  )
}

function CourierCard({ courier, month, today, onChanged }: { courier: CourierActivity; month: string; today: string; onChanged: () => void }) {
  const [editing, setEditing] = useState(false)
  const calendar = monthCalendar(courier, month, today)
  const worked = calendar.filter((d) => d.state === 'worked')
  const missed = calendar.filter((d) => d.state === 'missed')
  const offDays = calendar.filter((d) => d.state === 'off')
  const minutes = worked.reduce((total, d) => total + (d.info?.shift_minutes ?? 0), 0)
  const orders = worked.reduce((total, d) => total + (d.info?.orders ?? 0), 0)
  const offset = weekdayIndex(calendar[0].day)

  return (
    <section className="card min-w-0 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-semibold wrap-break-word">{courier.full_name}</h3>
          <p className="text-[13px] text-muted">
            {courier.login_id && `ID: ${courier.login_id} · `}
            Qo'shilgan: {formatDate(courier.created_at)}
          </p>
          <p className="text-[13px] text-muted">
            {courier.first_day ? (
              <>
                Ish boshlagan: <span className="font-medium text-ink">{dayLabel(courier.first_day)} {courier.first_day.slice(0, 4)}</span>
                {courier.last_day && courier.last_day !== today && ` · oxirgi marta: ${dayLabel(courier.last_day)}`}
              </>
            ) : (
              'Hali ishga chiqmagan'
            )}
          </p>
        </div>
        <span
          className={clsx(
            'tag shrink-0',
            !courier.is_active ? 'bg-danger-soft text-danger' : courier.is_on_shift ? 'bg-brand-soft text-brand' : 'bg-canvas text-muted',
          )}
        >
          {!courier.is_active ? 'Bloklangan' : courier.is_on_shift ? 'Hozir smenada' : 'Smenada emas'}
        </span>
      </div>

      {editing ? (
        <DaysOffEditor courier={courier} onSaved={onChanged} onClose={() => setEditing(false)} />
      ) : (
        <p className="text-[13px]">
          <span className="text-muted">Dam olish kunlari: </span>
          <span className="font-medium">
            {courier.days_off.length ? courier.days_off.toSorted((a, b) => a - b).map((d) => WEEKDAYS[d]).join(', ') : "belgilanmagan"}
          </span>{' '}
          <button type="button" onClick={() => setEditing(true)} className="ml-1 font-medium text-brand underline-offset-2 hover:underline">
            o'zgartirish
          </button>
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <p className="text-[13px] text-muted">Ishlagan kunlar</p>
          <p className="text-lg font-semibold">{worked.length}</p>
        </div>
        <div>
          <p className="text-[13px] text-muted">Ishga chiqmagan</p>
          <p className={clsx('text-lg font-semibold', missed.length > 0 && 'text-danger')}>
            {missed.length}
            {offDays.length > 0 && <span className="ml-1.5 text-xs font-normal text-muted">+ {offDays.length} dam olish</span>}
          </p>
        </div>
        <div>
          <p className="text-[13px] text-muted">Smenada jami</p>
          <p className="text-lg font-semibold">{minutes ? hours(minutes) : '—'}</p>
        </div>
        <div>
          <p className="text-[13px] text-muted">Sotuvlar</p>
          <p className="text-lg font-semibold">{orders} ta</p>
        </div>
      </div>

      <div className="max-w-sm">
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted">
          {WEEKDAYS.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: offset }, (_, i) => (
            <span key={`pad-${i}`} />
          ))}
          {calendar.map(({ day, state, info }) => (
            <span
              key={day}
              title={
                state === 'worked' && info
                  ? `${dayLabel(day)}: ${formatTime(info.first_at)}–${info.shift_open ? 'hozir' : formatTime(info.last_at)}` +
                    (info.shift_minutes ? `, smenada ${hours(info.shift_minutes)}` : '') +
                    `, ${info.orders} ta sotuv`
                  : state === 'missed'
                    ? `${dayLabel(day)}: ishga chiqmagan`
                    : state === 'off'
                      ? `${dayLabel(day)}: dam olish kuni`
                      : dayLabel(day)
              }
              className={clsx(
                'flex aspect-square items-center justify-center rounded-md text-xs',
                state === 'worked' && 'bg-brand font-semibold text-on-brand',
                state === 'missed' && 'bg-danger-soft font-semibold text-danger',
                state === 'off' && 'bg-warn-soft text-warn',
                state === 'none' && 'text-muted',
                day === today && 'ring-2 ring-ink',
              )}
            >
              {Number(day.slice(8))}
            </span>
          ))}
        </div>
      </div>

      {missed.length > 0 && (
        <p className="text-sm">
          <span className="text-muted">Ishga chiqmagan kunlar: </span>
          <span className="text-danger">{missed.map((d) => Number(d.day.slice(8))).join(', ')}</span>
        </p>
      )}

      {worked.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-brand">Kunlar bo'yicha batafsil</summary>
          <ul className="mt-2 divide-y divide-line">
            {worked.toReversed().map(({ day, info }) =>
              info ? (
                <li key={day} className="flex flex-wrap justify-between gap-x-3 py-2">
                  <span className="font-medium">{dayLabel(day)}</span>
                  <span className="text-muted">
                    {formatTime(info.first_at)}–{info.shift_open ? 'hozir' : formatTime(info.last_at)}
                    {info.shift_minutes > 0 && ` · smena ${hours(info.shift_minutes)}`}
                    {` · ${info.orders} ta sotuv`}
                    {info.sales_total > 0 && ` · ${formatMoney(info.sales_total)}`}
                  </span>
                </li>
              ) : null,
            )}
          </ul>
        </details>
      )}
    </section>
  )
}

/** Excel: tanlangan oy bo'yicha xulosa va kunlar */
function activitySheets(couriers: CourierActivity[], month: string, today: string): Sheet[] {
  const summary: Cell[][] = [
    ['Kuryer', 'ID', "Qo'shilgan", 'Ish boshlagan', 'Ishlagan kunlar', 'Ishga chiqmagan', 'Dam olish (kun)', 'Smenada (soat)', 'Sotuvlar', 'Ishga chiqmagan sanalar', 'Dam olish kunlari'],
  ]
  const days: Cell[][] = [['Kuryer', 'Sana', 'Holat', 'Boshladi', 'Tugatdi', 'Smenada (daqiqa)', 'Sotuvlar', "Sotuv summasi (so'm)"]]
  const stateLabel = { worked: 'Ishlagan', missed: 'Ishga chiqmagan', off: 'Dam olish', none: '' }
  for (const courier of couriers) {
    const calendar = monthCalendar(courier, month, today)
    const worked = calendar.filter((d) => d.state === 'worked')
    summary.push([
      courier.full_name,
      courier.login_id,
      formatDate(courier.created_at),
      courier.first_day ?? 'Hali ishga chiqmagan',
      worked.length,
      calendar.filter((d) => d.state === 'missed').length,
      calendar.filter((d) => d.state === 'off').length,
      Math.round((worked.reduce((t, d) => t + (d.info?.shift_minutes ?? 0), 0) / 60) * 10) / 10,
      worked.reduce((t, d) => t + (d.info?.orders ?? 0), 0),
      calendar.filter((d) => d.state === 'missed').map((d) => d.day).join(', '),
      courier.days_off.toSorted((a, b) => a - b).map((d) => WEEKDAYS[d]).join(', '),
    ])
    for (const { day, state, info } of calendar) {
      if (state === 'none') continue
      days.push([
        courier.full_name,
        day,
        stateLabel[state],
        info ? formatTime(info.first_at) : null,
        info ? (info.shift_open ? 'hozir' : formatTime(info.last_at)) : null,
        info?.shift_minutes ?? null,
        info?.orders ?? null,
        info ? money(info.sales_total) : null,
      ])
    }
  }
  return [
    { name: `Xulosa ${monthLabel(month)}`, rows: summary },
    { name: 'Kunlar', rows: days },
  ]
}

export function ActivityTab() {
  const today = tashkentToday()
  const months = lastMonths(today)
  const [month, setMonth] = useState(months[0])
  const from = `${months[11]}-01`
  const load = useCallback(() => fetchCourierActivity(from, today), [from, today])
  const { data, failed, reload } = useLoad(load)

  return (
    <div className="space-y-4">
      <MonthPicker months={months} value={month} onChange={setMonth} />
      <div>
        <ExcelButton fileName={`Kuryerlar faoliyati ${month}`} disabled={!data} sheets={() => activitySheets(data ?? [], month, today)} />
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-brand" /> ishga chiqqan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-danger-soft ring-1 ring-danger" /> ishga chiqmagan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-warn-soft ring-1 ring-warn" /> dam olish kuni
        </span>
      </div>
      {!data && <LoadStatus loading failed={failed} onRetry={reload} />}
      {data && data.length === 0 && <p className="text-sm text-muted">Hali kuryer qo'shilmagan.</p>}
      {data && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {data.map((courier) => (
            <CourierCard key={courier.id} courier={courier} month={month} today={today} onChanged={reload} />
          ))}
        </div>
      )}
      <p className="text-xs text-muted">
        Ishga chiqqan kun: shu kuni smenani boshlagan, sotuv yoki qarz to'lovi qabul qilgan, tuxum almashtirgan yoki
        ombordan yuk olgan / qaytargan. Hisob birinchi ish kunidan boshlanadi, bugun hali tugamagani uchun hisoblanmaydi. Dam olish kunlari
        hozirgi belgilanishga qarab ko'rsatiladi (o'tgan oylar uchun ham).
      </p>
    </div>
  )
}

