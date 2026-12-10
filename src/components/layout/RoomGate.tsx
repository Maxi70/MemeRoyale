import type { ReactNode } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { AlertTriangle, Ghost, RefreshCw } from 'lucide-react'
import { useAutoAdvance, useGame } from '../../hooks/useGame'
import { RoomContext } from '../../hooks/roomContext'
import { useRoom } from '../../hooks/useRoom'
import { useUserId } from '../../hooks/useAuth'
import { FullScreenMessage } from '../common/FullScreenMessage'
import { Logo } from '../common/Logo'
import { Spinner } from '../common/Spinner'

export function RoomLoading({ label = 'Entering the arena…' }: { label?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-5">
      <Logo size="md" className="animate-pulse" />
      <div className="flex items-center gap-3 text-muted">
        <Spinner /> {label}
      </div>
      <div className="grid w-full max-w-md gap-3">
        <div className="skeleton h-24" />
        <div className="skeleton h-14" />
        <div className="skeleton h-14" />
      </div>
    </div>
  )
}

/** Loads a room (DB + Realtime) and exposes it through RoomContext. */
export function RoomGate({ code, children }: { code: string; children: ReactNode }) {
  const userId = useUserId()
  const roomState = useRoom(code, userId)
  const game = useGame(roomState, userId)
  useAutoAdvance(game)

  const { status, error, reload } = roomState

  if (status === 'not-member') return <Navigate to={`/join/${code}`} replace />

  if (status === 'not-found') {
    return (
      <FullScreenMessage
        icon={<Ghost size={44} className="text-violet" />}
        title="Room not found"
        actions={
          <Link to="/" className="btn-primary">
            Back home
          </Link>
        }
      >
        No arena with code <span className="font-mono font-bold text-ink">{code}</span>. Double-check the code or create a
        new game.
      </FullScreenMessage>
    )
  }

  if (status === 'error' && !game) {
    return (
      <FullScreenMessage
        icon={<AlertTriangle size={44} className="text-gold" />}
        title="Something broke"
        actions={
          <>
            <button className="btn-primary" onClick={() => void reload()}>
              <RefreshCw size={16} /> Try again
            </button>
            <Link to="/" className="btn-ghost">
              Home
            </Link>
          </>
        }
      >
        {error ?? 'We could not load this room.'}
      </FullScreenMessage>
    )
  }

  if (!game) return <RoomLoading />

  return <RoomContext.Provider value={game}>{children}</RoomContext.Provider>
}
