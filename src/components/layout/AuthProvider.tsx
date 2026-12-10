import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'
import { syncServerClock } from '../../lib/time'
import { AuthContext, type AuthState } from '../../hooks/authContext'

function friendlyAuthError(message: string): string {
  if (/anonymous sign-ins are disabled/i.test(message)) {
    return 'Anonymous sign-ins are disabled for this Supabase project. Enable them in Authentication → Sign In / Providers → Anonymous Sign-Ins.'
  }
  if (/failed to fetch|network/i.test(message)) {
    return 'Cannot reach Supabase. Check your internet connection and VITE_SUPABASE_URL.'
  }
  if (/invalid api key|apikey|jwt/i.test(message)) {
    return 'Supabase rejected the API key. Check VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.'
  }
  return message
}

/**
 * Every visitor gets an anonymous Supabase user. The session is persisted in
 * localStorage, so refreshing the page keeps the same user id (and thus the
 * same seat, host status, memes and votes).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthState['status']>('loading')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function init() {
      try {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
        if (sessionError) throw sessionError
        let current = sessionData.session?.user ?? null

        if (!current) {
          const { data, error: signInError } = await supabase.auth.signInAnonymously()
          if (signInError) throw signInError
          current = data.user
        }
        if (!current) throw new Error('Could not create an anonymous session.')
        await syncServerClock()
        if (cancelled) return
        setUser(current)
        setError(null)
        setStatus('ready')
      } catch (err) {
        if (cancelled) return
        setError(friendlyAuthError(err instanceof Error ? err.message : String(err)))
        setStatus('error')
      }
    }

    void init()

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return
      if (session?.user) setUser(session.user)
      if (event === 'SIGNED_OUT') {
        setUser(null)
        setStatus('loading')
        setAttempt((a) => a + 1) // sign in again anonymously
      }
    })

    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
    }
  }, [attempt])

  const retry = useCallback(() => {
    setStatus('loading')
    setAttempt((a) => a + 1)
  }, [])

  const value = useMemo<AuthState>(() => ({ user, status, error, retry }), [user, status, error, retry])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
