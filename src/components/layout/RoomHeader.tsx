import { Link } from 'react-router-dom'
import { MonitorPlay, Users } from 'lucide-react'
import { useGameState } from '../../hooks/roomContext'
import { ConnectionBadge } from '../common/ConnectionBadge'
import { Logo } from '../common/Logo'

export function RoomHeader() {
  const { room, players, online, connection, isHost } = useGameState()
  const inGame = room.phase !== 'lobby' && room.phase !== 'finished'

  return (
    <header className="sticky top-0 z-30 border-b border-line/60 bg-bg/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5">
        <Link to="/" aria-label="MEME ROYALE home" className="shrink-0">
          <Logo size="sm" />
        </Link>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {inGame && (
            <span className="chip border-primary/40 bg-primary/10 text-violet-200">
              <span className="hidden sm:inline">Round </span><span className="sm:hidden">R</span>{room.current_round}/{room.total_rounds}
            </span>
          )}
          <span className="chip border-line bg-bg2 font-mono tracking-[0.2em] text-ink">{room.code}</span>
          <span className="chip border-cyan/30 bg-cyan/10 text-cyan" title={`${online.size} online now`}>
            <Users size={12} /> {players.length}
          </span>
          <ConnectionBadge state={connection} />
          {isHost && (
            <Link
              to={`/room/${room.code}/screen`}
              target="_blank"
              className="chip hidden border-line bg-bg2 text-muted transition hover:text-ink md:inline-flex"
              title="Open projector mode in a new tab"
            >
              <MonitorPlay size={12} /> Projector
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}
