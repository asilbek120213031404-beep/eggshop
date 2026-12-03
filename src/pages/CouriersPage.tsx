import { useEffect, useState } from 'react'
import clsx from 'clsx'
import { Plus } from 'lucide-react'
import { CopyField } from '../components/CopyField'
import { GpsSetup } from '../components/GpsSetup'
import { NewCourierForm } from '../components/NewCourierForm'
import { PageHeader } from '../components/PageHeader'
import { fetchGpsStatus, type GpsDeviceStatus } from '../lib/gps'
import { supabase } from '../lib/supabase'

interface Courier {
  id: string
  login_id: string | null
  full_name: string
  phone: string
  is_on_shift: boolean
  is_active: boolean
}

function StatusTag({ courier }: { courier: Courier }) {
  if (!courier.is_active) return <span className="tag bg-danger-soft text-danger">Bloklangan</span>
  return (
    <span
      className={clsx('tag', courier.is_on_shift ? 'bg-brand-soft text-brand' : 'bg-canvas text-muted')}
    >
      {courier.is_on_shift ? 'Smenada' : 'Smenada emas'}
    </span>
  )
}

export function CouriersPage() {
  const [couriers, setCouriers] = useState<Courier[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  // undefined: yuklanmoqda yoki xato, null: 18_bosqich.sql qo'llanmagan
  const [gps, setGps] = useState<Map<string, GpsDeviceStatus> | null | undefined>(undefined)
  const [gpsKey, setGpsKey] = useState(0)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let active = true

    async function load() {
      const { data, error } = await supabase
        .from('users')
        .select('id, login_id, full_name, phone, is_on_shift, is_active')
        .eq('role', 'courier')
        .order('created_at', { ascending: false })
        .overrideTypes<Courier[], { merge: false }>()

      if (!active) return
      if (error) console.error("Kuryerlar ro'yxatini olishda xato:", error.code, error.message)
      else setCouriers(data)
      setLoadFailed(error !== null)
    }

    void load()
    return () => {
      active = false
    }
  }, [reloadKey])

  // GPS holati alohida yuklanadi va har daqiqada yangilanadi: xato bo'lsa ham kuryerlar ro'yxati ko'rinadi
  useEffect(() => {
    let active = true
    const load = () =>
      fetchGpsStatus().then(
        (data) => {
          if (!active) return
          setGps(data)
          setNow(Date.now())
        },
        (e: unknown) => {
          console.error('GPS holatini olishda xato:', e)
          if (active) setGps(undefined)
        },
      )
    void load()
    const timer = setInterval(load, 60_000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [gpsKey, reloadKey])

  const reload = () => setReloadKey((n) => n + 1)
  const reloadGps = () => setGpsKey((n) => n + 1)

  return (
    <div className="space-y-5">
      <PageHeader title="Kuryerlar" subtitle="Kuryerlar ro'yxati, kirish ID'si, smena va GPS holati">
        {!formOpen && (
          <button type="button" onClick={() => setFormOpen(true)} className="btn btn-primary">
            <Plus className="size-4" aria-hidden />
            Kuryer qo'shish
          </button>
        )}
      </PageHeader>

      {loadFailed && (
        <p role="alert" className="text-sm text-danger">
          Ro'yxatni yangilab bo'lmadi.{' '}
          <button type="button" onClick={reload} className="font-medium underline">
            Qayta urinish
          </button>
        </p>
      )}

      {gps === null && (
        <p className="text-[13px] text-muted">
          Fonda GPS (Traccar Client) uchun supabase/18_bosqich.sql bazada hali qo'llanmagan.
        </p>
      )}

      <div className={clsx('grid items-start gap-4', formOpen && 'xl:grid-cols-[minmax(0,1fr)_24rem]')}>
        {formOpen && (
          <div className="min-w-0 xl:order-2">
            <NewCourierForm onAttempted={reload} onClose={() => setFormOpen(false)} />
          </div>
        )}

        {!couriers && !loadFailed && <p className="text-sm text-muted">Yuklanmoqda...</p>}
        {couriers?.length === 0 && <p className="card text-sm text-muted">Hali kuryer yo'q.</p>}
        {couriers && couriers.length > 0 && (
          // Ustunlar ekranga emas, ro'yxat kengligiga qarab ajraladi (forma ochilganda u torayadi)
          <ul className="card @container min-w-0 divide-y divide-line py-1">
            {couriers.map((courier) => (
              <li key={courier.id} className="space-y-3 py-4 text-sm">
                <div className="grid gap-3 @2xl:grid-cols-[minmax(0,1fr)_8rem_18rem] @2xl:items-center">
                  <div className="min-w-0">
                    <p className="font-semibold wrap-break-word">{courier.full_name}</p>
                    <p className="text-[13px] text-muted">{courier.phone}</p>
                  </div>
                  <div>
                    <StatusTag courier={courier} />
                  </div>
                  {courier.login_id ? (
                    <CopyField label={`${courier.full_name}: kuryer ID`} value={courier.login_id} hideLabel />
                  ) : (
                    <p className="text-[13px] text-muted">Kuryer ID berilmagan</p>
                  )}
                </div>
                {gps && (
                  <GpsSetup courier={courier} status={gps.get(courier.id)} now={now} onChanged={reloadGps} />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
