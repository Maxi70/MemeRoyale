import type { ReactNode } from 'react'
import { KeyRound, RefreshCw } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { FullScreenMessage } from '../common/FullScreenMessage'
import { RoomLoading } from './RoomGate'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, error, retry } = useAuth()
  if (status === 'loading') return <RoomLoading label="Creating your anonymous session…" />
  if (status === 'error') {
    return (
      <FullScreenMessage
        icon={<KeyRound size={44} className="text-gold" />}
        title="Could not sign you in"
        actions={
          <button className="btn-primary" onClick={retry}>
            <RefreshCw size={16} /> Retry
          </button>
        }
      >
        {error}
      </FullScreenMessage>
    )
  }
  return <>{children}</>
}
