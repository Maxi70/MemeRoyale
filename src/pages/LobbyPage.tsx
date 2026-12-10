import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { toast } from 'sonner'
import { Check, Clock, Copy, DoorOpen, Link2, MonitorPlay, Play, Swords, Users } from 'lucide-react'
import { PlayerGrid } from '../components/game/PlayerGrid'
import { Spinner } from '../components/common/Spinner'
import { useGameState } from '../hooks/roomContext'
import { GAME_DEFAULTS } from '../lib/constants'
import { joinUrl } from '../lib/utils'
import { leaveRoom } from '../services/roomService'
import { startGame } from '../services/gameService'
import { toGameError } from '../services/rpc'


export function LobbyPage() {
  const { room, players, online, isHost, host, userId, applyRoom } = useGameState()
  const navigate = useNavigate()
  const [starting, setStarting] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)

  const enough = players.length >= GAME_DEFAULTS.minPlayers
  const onlineCount = players.filter((p) => online.has(p.user_id)).length

  async function copy(kind: 'code' | 'link') {
    try {
      await navigator.clipboard.writeText(kind === 'code' ? room.code : joinUrl(room.code))
      setCopied(kind)
      toast.success(kind === 'code' ? 'Room code copied' : 'Invite link copied')
      setTimeout(() => setCopied(null), 1800)
    } catch {
      toast.error('Could not copy. Long-press the code instead.')
    }
  }

  async function handleStart() {
    setStarting(true)
    try {
      applyRoom(await startGame(room.id))
    } catch (err) {
      toast.error(toGameError(err).message)
    } finally {
      setStarting(false)
    }
  }

  async function handleLeave() {
    setLeaving(true)
    try {
      await leaveRoom(room.id)
      navigate('/')
    } catch (err) {
      toast.error(toGameError(err).message)
      setLeaving(false)
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="space-y-5">
        <div className="card relative overflow-hidden p-6 text-center sm:p-8">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-96 -translate-x-1/2 rounded-full bg-primary/25 blur-3xl" />
          <p className="label relative">Room code</p>
          <button
            onClick={() => copy('code')}
            className="group relative mx-auto mt-1 flex items-center gap-3 rounded-2xl px-4 py-2 transition hover:bg-white/5"
            title="Copy room code"
          >
            <span className="font-mono text-5xl font-black tracking-[0.3em] text-ink sm:text-7xl neon-text">{room.code}</span>
            {copied === 'code' ? <Check className="text-lime" /> : <Copy className="text-muted group-hover:text-ink" />}
          </button>
          <h1 className="display relative mt-5 text-2xl text-violet-200 sm:text-3xl">
            Waiting for the meme warriors<span className="inline-block w-8 animate-pulse text-left">...</span>
          </h1>
          <div className="relative mt-4 flex flex-wrap justify-center gap-2 text-xs">
            <span className="chip border-line bg-bg2 text-muted">
              <Swords size={12} /> {room.total_rounds} rounds
            </span>
            <span className="chip border-line bg-bg2 text-muted">
              <Clock size={12} /> {room.create_seconds}s create · {room.vote_seconds}s vote
            </span>
            <span className="chip border-line bg-bg2 text-muted">
              <Users size={12} /> max {room.max_players}
            </span>
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="display text-2xl">
              Players <span className="text-cyan">{players.length}</span>
              <span className="text-muted">/{room.max_players}</span>
            </h2>
            <span className="chip border-lime/40 bg-lime/10 text-lime">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime" /> {onlineCount} online
            </span>
          </div>
          <PlayerGrid players={players} hostId={room.host_user_id} online={online} meId={userId} />
          {!enough && (
            <p className="mt-4 rounded-xl border border-dashed border-line p-4 text-center text-sm text-muted">
              You need at least {GAME_DEFAULTS.minPlayers} players. Share the code or the QR!
            </p>
          )}
        </div>
      </section>

      <aside className="space-y-5">
        <div className="card flex flex-col items-center p-5">
          <p className="label mb-3">Scan to join</p>
          <div className="rounded-2xl bg-white p-3 shadow-[0_0_40px_-10px_rgb(168_85_247/0.9)]">
            <QRCodeSVG value={joinUrl(room.code)} size={190} level="M" bgColor="#ffffff" fgColor="#0b0a12" />
          </div>
          <button onClick={() => copy('link')} className="btn-ghost mt-4 w-full py-2.5 text-sm">
            {copied === 'link' ? <Check size={16} className="text-lime" /> : <Link2 size={16} />} Copy invite link
          </button>
        </div>

        {isHost ? (
          <div className="card space-y-3 p-5">
            <p className="text-sm text-muted">You are the host. Start when everyone is in.</p>
            <button
              className="btn-primary hidden w-full py-4 text-lg lg:flex"
              disabled={!enough || starting}
              onClick={handleStart}
            >
              {starting ? <Spinner /> : <Play size={20} className="fill-current" />} Start game
            </button>
            <a
              href={`/room/${room.code}/screen`}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost w-full py-2.5 text-sm"
            >
              <MonitorPlay size={16} /> Open projector mode
            </a>
          </div>
        ) : (
          <div className="card p-5 text-center">
            <Spinner className="mx-auto mb-2 text-violet" />
            <p className="font-semibold">Waiting for {host?.nickname ?? 'the host'} to start…</p>
            <p className="mt-1 text-sm text-muted">Stretch your fingers. Prepare your humor.</p>
          </div>
        )}

        <button onClick={handleLeave} disabled={leaving} className="btn-ghost w-full py-2.5 text-sm text-muted">
          {leaving ? <Spinner size={16} /> : <DoorOpen size={16} />} Leave room
        </button>
      </aside>

      {/* Mobile sticky start */}
      {isHost && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/90 p-3 backdrop-blur lg:hidden">
          <button className="btn-primary w-full py-4 text-lg" disabled={!enough || starting} onClick={handleStart}>
            {starting ? <Spinner /> : <Play size={20} className="fill-current" />}
            {enough ? 'Start game' : `Need ${GAME_DEFAULTS.minPlayers - players.length} more player`}
          </button>
        </div>
      )}
    </div>
  )
}
