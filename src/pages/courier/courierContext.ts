import { createContext, useContext } from 'react'
import type { Profile } from '../../auth/authContext'

export type GpsStatus = 'off' | 'waiting' | 'on' | 'denied' | 'unsupported'

export interface CourierState {
  profile: Profile
  onShift: boolean
  shiftBusy: boolean
  shiftError: string
  toggleShift: () => void
  gps: GpsStatus
}

export const CourierContext = createContext<CourierState | null>(null)

export function useCourier(): CourierState {
  const value = useContext(CourierContext)
  if (!value) throw new Error('CourierContext topilmadi')
  return value
}
