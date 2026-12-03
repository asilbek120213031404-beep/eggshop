import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { AuthContext } from './authContext'
import type { AuthState, Profile } from './authContext'

interface ProfileResult {
  userId: string
  profile: Profile | null
  failed: boolean
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // undefined: sessiya hali tekshirilmagan, null: kirilmagan
  const [userId, setUserId] = useState<string | null | undefined>(undefined)
  const [result, setResult] = useState<ProfileResult | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // Bu callback ichida boshqa Supabase so'rovi kutilmaydi: auth qulflanib qolishi mumkin
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null)
      if (!session) setResult(null)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!userId) return
    let active = true

    async function loadProfile(authUserId: string) {
      const { data, error } = await supabase
        .from('users')
        .select('id, login_id, full_name, phone, role, is_on_shift, is_active')
        .eq('auth_user_id', authUserId)
        .maybeSingle<Profile>()

      if (error) console.error('Profilni olishda xato:', error.code, error.message)
      if (active) setResult({ userId: authUserId, profile: data, failed: error !== null })
    }

    void loadProfile(userId)
    return () => {
      active = false
    }
  }, [userId, attempt])

  function retry() {
    setResult(null)
    setAttempt((n) => n + 1)
  }

  let state: AuthState
  if (userId === undefined) {
    state = { status: 'loading' }
  } else if (userId === null) {
    state = { status: 'signedOut' }
  } else if (result?.userId !== userId) {
    state = { status: 'loading' }
  } else if (result.failed) {
    state = { status: 'error', retry }
  } else if (!result.profile?.is_active) {
    state = { status: 'noAccess' }
  } else {
    state = { status: 'ready', profile: result.profile }
  }

  return <AuthContext value={state}>{children}</AuthContext>
}
