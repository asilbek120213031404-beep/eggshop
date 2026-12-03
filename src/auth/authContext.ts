import { createContext, useContext } from 'react'

export type UserRole = 'owner' | 'courier'

export interface Profile {
  /** users.id: courier_id va created_by ustunlariga shu yoziladi, auth ID emas */
  id: string
  login_id: string | null
  full_name: string
  phone: string
  role: UserRole
  is_on_shift: boolean
  is_active: boolean
}

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'error'; retry: () => void }
  | { status: 'noAccess' }
  | { status: 'ready'; profile: Profile }

export const AuthContext = createContext<AuthState>({ status: 'loading' })

export function useAuth(): AuthState {
  return useContext(AuthContext)
}
