import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { toast } from 'sonner'
import { ArrowRight, Crown, Flag, Gavel, Play, RotateCcw, Users } from 'lucide-react'
import { AnimatedNumber } from '../components/common/AnimatedNumber'
import { Avatar } from '../components/common/Avatar'
import { Countdown } from '../components/common/Countdown'
import { Logo } from '../components/common/Logo'
import { Spinner } from '../components/common/Spinner'
import { ChallengeCard } from '../components/game/ChallengeCard'
import { PlayerGrid } from '../components/game/PlayerGrid'
import { PlayerPodium } from '../components/leaderboard/PlayerPodium'
import { MemeCanvas } from '../components/meme/MemeCanvas'
import { RoomGate } from '../components/layout/RoomGate'
import { useGameState } from '../hooks/roomContext'
import { celebrate } from '../lib/confetti'
import { cn, joinUrl, normalizeCode, rankBy } from '../lib/utils'
import { finishRound, resetRoom, startGame, startNextRound, startVoting } from '../services/gameService'
import { fetchRoundResults, fetchVotingMemes } from '../services/memeService'
import { toGameError } from '../services/rpc'
import type { Meme, Round, VotingMeme } from '../types/database'

function BigStat({ value, total, label }: { value: number; total: number; label: string }) {
  return (
    <div className="text-center">
      <p className="font-display text-8xl leading-none">
        <span className="text-lime">{value}</span>
        <span className="text-muted">/{total}</span>
      </p>
      <p className="mt-2 text-xl font-bold tracking-[0.25em] text-muted uppercase">{label}</p>
    </div>
  )
}

function ScreenLobby() {
  const { room, players, online } = useGameState()
  const url = joinUrl(room.code)
  return (
    <div className="grid h-full grid-cols-[auto_1fr] items-center gap-14">
      <div className="flex flex-col items-center">
        <div className="rounded-3xl bg-white p-5 shadow-[0_0_80px_-10px_rgb(168_85_247/0.9)]">
          <QRCodeSVG value={url} size={330} level="M" fgColor="#0b0a12" />
        </div>
        <p className="mt-6 text-2xl text-muted">{url.replace(/^https?:\/\//, '')}</p>
        <p className="mt-2 font-mono text-8xl font-black tracking-[0.25em] neon-text">{room.code}</p>
      </div>
      <div className="min-w-0">
        <h1 className="display mb-2 text-7xl">
          Waiting for the <span className="gradient-text">meme warriors</span>
          <span className="animate-pulse">...</span>
        </h1>
        <p className="mb-8 flex items-center gap-3 text-3xl text-muted">
          <Users size={32} className="text-cyan" /> {players.length} joined
        </p>
        <PlayerGrid players={players} hostId={room.host_user_id} online={online} big />
      </div>
    </div>
  )
}

function ScreenCreating({ round }: { round: Round }) {
  const { room, players } = useGameState()
  return (
    <div className="flex h-full flex-col justify-center gap-12">
      <ChallengeCard prompt={round.prompt_text} round={round.round_number} big />
      <div className="flex items-center justify-around">
        <Countdown deadline={round.deadline} total={room.create_seconds} size={220} />
        <BigStat value={round.submissions_count} total={players.length} label="Memes submitted" />
      </div>
      <p className="display text-center text-4xl text-violet-300">Grab your phone. Create your meme. Now.</p>
    </div>
  )
}

function ScreenVoting({ round }: { round: Round }) {
  const { room, eligible } = useGameState()
  const [memes, setMemes] = useState<VotingMeme[]>([])
  useEffect(() => {
    fetchVotingMemes(round.id).then(setMemes).catch(() => setMemes([]))
  }, [round.id])
  const cols = memes.length <= 2 ? 'grid-cols-2' : memes.length <= 6 ? 'grid-cols-3' : 'grid-cols-4'
  return (
    <div className="flex h-full flex-col gap-6">
      <div className="flex items-center gap-8">
        <Countdown deadline={round.deadline} total={room.vote_seconds} size={130} />
        <div className="min-w-0 flex-1">
          <h1 className="display text-6xl">Vote on your phone!</h1>
          <p className="truncate text-2xl text-muted">{round.prompt_text}</p>
        </div>
        <BigStat value={round.votes_count} total={eligible} label="Votes" />
      </div>
      <div className={cn('mx-auto grid w-full max-w-[1500px] flex-1 content-start gap-5', cols)}>
        {memes.map((m, i) => (
          <div key={m.id} className="card relative animate-pop p-2" style={{ animationDelay: `${i * 90}ms` }}>
            <MemeCanvas meme={m} />
            <span className="absolute -top-3 -left-3 z-10 rounded-full border border-line bg-primary px-3 py-1 font-display text-2xl shadow-lg">#{i + 1}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function ScreenResults({ round }: { round: Round }) {
  const { players } = useGameState()
  const [memes, setMemes] = useState<Meme[] | null>(null)
  const fired = useRef(false)
  useEffect(() => {
    fetchRoundResults(round.id).then(setMemes).catch(() => setMemes([]))
  }, [round.id, round.points_awarded])
  const ranked = useMemo(() => rankBy(memes ?? [], (m) => m.vote_count), [memes])
  const winners = useMemo(() => ranked.filter((m) => m.rank === 1 && m.vote_count > 0), [ranked])
  const standings = useMemo(() => rankBy(players, (p) => p.score).slice(0, 6), [players])
  const byId = useMemo(() => new Map(players.map((p) => [p.user_id, p])), [players])

  useEffect(() => {
    if (!fired.current && winners.length > 0) {
      fired.current = true
      celebrate(3000)
    }
  }, [winners])

  return (
    <div className="grid h-full grid-cols-[1fr_480px] gap-10">
      <div className="flex flex-col items-center justify-center">
        {memes && winners.length === 0 && <p className="display text-6xl text-muted">No winner this round</p>}
        {winners.length > 0 && (
          <>
            <h1 className="display gold-text mb-8 text-7xl">The Meme King of this round!</h1>
            <div className="flex gap-8">
              {winners.slice(0, 2).map((w) => {
                const a = byId.get(w.user_id)
                return (
                  <div key={w.id} className="w-[min(520px,55vh)] animate-pop">
                    <div className="animate-glow rounded-3xl bg-card p-3">
                      <MemeCanvas meme={w} />
                    </div>
                    <div className="mt-4 flex items-center justify-center gap-4">
                      {a && <Avatar name={a.nickname} color={a.avatar_color} size={64} />}
                      <p className="display text-5xl">{a?.nickname}</p>
                      <p className="font-display text-4xl text-gold">{w.vote_count} votes</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>
      <div className="card self-center p-6">
        <h2 className="display mb-5 text-4xl">Standings</h2>
        <ol className="space-y-3">
          {standings.map((p) => (
            <li key={p.id} className="flex items-center gap-4 rounded-2xl bg-bg2/70 p-3">
              <span className="w-8 font-display text-3xl text-muted">{p.rank}</span>
              <Avatar name={p.nickname} color={p.avatar_color} size={48} />
              <span className="min-w-0 flex-1 truncate text-2xl font-bold">{p.nickname}</span>
              <span className="font-display text-4xl">
                <AnimatedNumber value={p.score} />
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

function ScreenFinished() {
  const { players } = useGameState()
  const ranked = useMemo(() => rankBy(players, (p) => p.score), [players])
  const champs = ranked.filter((p) => p.rank === 1)
  useEffect(() => {
    celebrate(5000)
  }, [])
  return (
    <div className="flex h-full flex-col items-center justify-center gap-10">
      <div className="text-center">
        <Crown className="mx-auto animate-float fill-gold text-gold" size={90} />
        <h1 className="display gold-text text-8xl">Meme Royale Champion</h1>
        <p className="display mt-3 text-7xl">{champs.map((c) => c.nickname).join(' & ')}</p>
      </div>
      <PlayerPodium players={ranked} big />
    </div>
  )
}

/** Small host-only control strip so the game can be run from the projected laptop. */
function HostControls() {
  const { room, currentRound, isHost, players, applyRoom, applyRound } = useGameState()
  const [busy, setBusy] = useState(false)
  if (!isHost) return null

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } catch (err) {
      toast.error(toGameError(err).message)
    } finally {
      setBusy(false)
    }
  }

  let button = null
  if (room.phase === 'lobby')
    button = (
      <button className="btn-primary" disabled={busy || players.length < 2} onClick={() => run(async () => applyRoom(await startGame(room.id)))}>
        <Play size={18} /> Start game
      </button>
    )
  else if (room.phase === 'creating' && currentRound)
    button = (
      <button className="btn-ghost" disabled={busy} onClick={() => run(async () => applyRound(await startVoting(currentRound.id)))}>
        <Gavel size={18} /> Start voting
      </button>
    )
  else if (room.phase === 'voting' && currentRound)
    button = (
      <button className="btn-ghost" disabled={busy} onClick={() => run(async () => applyRound(await finishRound(currentRound.id)))}>
        <Gavel size={18} /> Close voting
      </button>
    )
  else if (room.phase === 'results')
    button = (
      <button className="btn-primary" disabled={busy} onClick={() => run(async () => applyRoom(await startNextRound(room.id)))}>
        {room.current_round >= room.total_rounds ? <Flag size={18} /> : <ArrowRight size={18} />}
        {room.current_round >= room.total_rounds ? 'Final leaderboard' : 'Next round'}
      </button>
    )
  else if (room.phase === 'finished')
    button = (
      <button className="btn-primary" disabled={busy} onClick={() => run(async () => applyRoom(await resetRoom(room.id)))}>
        <RotateCcw size={18} /> Play again
      </button>
    )

  return (
    <div className="fixed right-6 bottom-6 z-30 flex items-center gap-3 rounded-2xl border border-line bg-bg/85 p-2 opacity-40 backdrop-blur transition hover:opacity-100">
      {busy && <Spinner className="ml-2" />}
      {button}
    </div>
  )
}

function ScreenView() {
  const { room, currentRound } = useGameState()
  let view
  if (room.phase === 'lobby') view = <ScreenLobby />
  else if (room.phase === 'finished') view = <ScreenFinished />
  else if (!currentRound) view = <Spinner size={48} className="m-auto" />
  else if (room.phase === 'creating') view = <ScreenCreating round={currentRound} />
  else if (room.phase === 'voting') view = <ScreenVoting round={currentRound} />
  else view = <ScreenResults round={currentRound} />

  return (
    <div className="flex min-h-dvh flex-col p-8 xl:p-12">
      <header className="mb-8 flex items-center justify-between">
        <Logo size="lg" />
        <div className="flex items-center gap-4 text-2xl">
          {room.phase !== 'lobby' && room.phase !== 'finished' && (
            <span className="chip border-primary/40 bg-primary/10 px-4 py-2 text-xl text-violet-200">
              Round {room.current_round}/{room.total_rounds}
            </span>
          )}
          <span className="chip border-line bg-bg2 px-4 py-2 font-mono text-xl tracking-[0.25em]">{room.code}</span>
        </div>
      </header>
      <main key={`${room.current_round}:${room.phase}`} className="flex-1 animate-rise">
        {view}
      </main>
      <HostControls />
    </div>
  )
}

export function ScreenPage() {
  const { code: raw = '' } = useParams()
  const code = normalizeCode(raw)
  if (code.length !== 6) return <Navigate to="/" replace />
  return (
    <RoomGate code={code}>
      <ScreenView />
    </RoomGate>
  )
}
