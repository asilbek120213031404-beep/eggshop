import { useEffect, useRef, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import type { Profile } from '../../auth/authContext'
import { sendLocation, setShift } from '../../lib/courier'
import { SettingsPage } from '../SettingsPage'
import { CourierContext } from './courierContext'
import type { GpsStatus } from './courierContext'
import { CourierHomePage } from './CourierHomePage'
import { NewStorePage } from './NewStorePage'
import { PickStorePage } from './PickStorePage'
import { ReceiptPage } from './ReceiptPage'
import { SalePage } from './SalePage'

// GPS bazaga ko'pi bilan shuncha vaqtda bir marta yoziladi
const GPS_INTERVAL_MS = 60_000
// Bundan yomon aniqlikdagi (metr) joylashuv yuborilmaydi
const MAX_ACCURACY_M = 150

/** Smena davomida, ilova ochiq turganda joylashuvni yuboradi */
function useGpsTracking(courierId: string, active: boolean): GpsStatus {
  const [status, setStatus] = useState<GpsStatus>('waiting')
  const lastSent = useRef(0)
  const supported = 'geolocation' in navigator

  useEffect(() => {
    if (!active || !supported) return
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setStatus('on')
        // GPS o'rniga Wi-Fi/IP bo'yicha taxminiy joylashuv (bir necha km xato) yuborilmaydi
        if (position.coords.accuracy > MAX_ACCURACY_M) return
        const now = Date.now()
        if (now - lastSent.current < GPS_INTERVAL_MS) return
        lastSent.current = now
        void sendLocation(courierId, position.coords)
      },
      (error) => setStatus(error.code === error.PERMISSION_DENIED ? 'denied' : 'waiting'),
      { enableHighAccuracy: true, maximumAge: 30_000 },
    )
    return () => {
      navigator.geolocation.clearWatch(watchId)
      setStatus('waiting')
    }
  }, [courierId, active, supported])

  if (!active) return 'off'
  return supported ? status : 'unsupported'
}

export function CourierApp({ profile }: { profile: Profile }) {
  const [onShift, setOnShift] = useState(profile.is_on_shift)
  const [shiftBusy, setShiftBusy] = useState(false)
  const [shiftError, setShiftError] = useState('')
  const gps = useGpsTracking(profile.id, onShift)

  async function toggleShift() {
    if (onShift && !window.confirm('Ish kunini tugatasizmi? Joylashuv yuborilishi to\'xtaydi.')) return
    setShiftBusy(true)
    setShiftError('')
    const ok = await setShift(!onShift)
    setShiftBusy(false)
    if (ok) setOnShift(!onShift)
    else setShiftError("Ish kuni holatini o'zgartirib bo'lmadi. Internetni tekshirib, qayta urining.")
  }

  return (
    <CourierContext value={{ profile, onShift, shiftBusy, shiftError, toggleShift, gps }}>
      <div className="mx-auto min-h-svh w-full max-w-lg">
        <Routes>
          <Route path="/" element={<CourierHomePage />} />
          <Route path="/sale" element={<PickStorePage />} />
          <Route path="/sale/new-store" element={<NewStorePage />} />
          <Route path="/sale/:storeId" element={<SalePage />} />
          <Route path="/receipt" element={<ReceiptPage />} />
          <Route
            path="/settings"
            element={
              <div className="px-4 py-5">
                <SettingsPage profile={profile} back={{ to: '/', label: 'Bosh sahifa' }} />
              </div>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </CourierContext>
  )
}
