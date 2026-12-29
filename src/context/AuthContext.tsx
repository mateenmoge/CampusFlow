import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Profile } from '../lib/types'

interface AuthState {
  user: User | null
  profile: Profile | null
  profileError: string | null
  loading: boolean
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const Ctx = createContext<AuthState>({
  user: null,
  profile: null,
  profileError: null,
  loading: true,
  signOut: async () => {},
  refreshProfile: async () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const profileRequest = useRef(0)

  async function loadProfile(uid: string) {
    const requestId = ++profileRequest.current
    setProfileError(null)
    try {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', uid).single()
      if (requestId !== profileRequest.current) return
      if (error || !data) {
        setProfile(null)
        setProfileError(error?.message ?? 'Profile record was not found.')
        return
      }
      setProfile(data as Profile)
    } catch (error) {
      if (requestId !== profileRequest.current) return
      setProfile(null)
      setProfileError(error instanceof Error ? error.message : 'Profile could not be loaded.')
    }
  }

  useEffect(() => {
    const requestRef = profileRequest
    supabase.auth.getSession().then(async ({ data }) => {
      setUser(data.session?.user ?? null)
      if (data.session?.user) await loadProfile(data.session.user.id)
      else {
        profileRequest.current++
        setProfile(null)
        setProfileError(null)
      }
      setLoading(false)
    }).catch((error: unknown) => {
      profileRequest.current++
      setUser(null)
      setProfile(null)
      setProfileError(error instanceof Error ? error.message : 'Authentication state could not be loaded.')
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange(async (_e, session) => {
      setUser(session?.user ?? null)
      if (session?.user) await loadProfile(session.user.id)
      else {
        profileRequest.current++
        setProfile(null)
        setProfileError(null)
      }
      setLoading(false)
    })
    return () => {
      requestRef.current++
      sub.subscription.unsubscribe()
    }
  }, [])

  return (
    <Ctx.Provider value={{
      user, profile, profileError, loading,
      signOut: async () => {
        await supabase.auth.signOut()
        profileRequest.current++
        setProfileError(null)
        setProfile(null)
        setUser(null)
      },
      refreshProfile: async () => { if (user) await loadProfile(user.id) },
    }}>
      {children}
    </Ctx.Provider>
  )
}

export const useAuth = () => useContext(Ctx)
