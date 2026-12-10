import { useContext } from 'react'
import { AuthContext, type AuthState } from './authContext'

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}

/** For screens that only render once auth is ready. */
export function useUserId(): string {
  const { user } = useAuth()
  if (!user) throw new Error('useUserId requires an authenticated user')
  return user.id
}
