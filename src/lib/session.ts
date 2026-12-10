import type { User } from '@supabase/supabase-js'
import { supabase } from './supabase'

let pending: Promise<User> | null = null

/**
 * Returns the current user, signing in anonymously if needed. Concurrent
 * callers (e.g. React StrictMode mounting twice) share a single sign-in, so
 * a browser never ends up with two anonymous users fighting over the session.
 */
export function ensureAnonymousSession(): Promise<User> {
  if (!pending) {
    pending = (async () => {
      const { data, error } = await supabase.auth.getSession()
      if (error) throw error
      if (data.session?.user) return data.session.user
      const res = await supabase.auth.signInAnonymously()
      if (res.error) throw res.error
      if (!res.data.user) throw new Error('Could not create an anonymous session.')
      return res.data.user
    })()
    // Allow a retry after a failure (e.g. anonymous sign-ins disabled).
    pending.catch(() => {
      pending = null
    })
  }
  return pending
}

/** Forget the cached sign-in so the next call checks the session again. */
export function resetSessionCache(): void {
  pending = null
}
