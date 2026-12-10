import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowRight, Crown, Database, LogIn, PenLine, Radio, Sparkles, Swords, Trophy, Users, Vote, Zap } from 'lucide-react'
import { Logo } from '../components/common/Logo'
import { Spinner } from '../components/common/Spinner'
import { AnimatedNumber } from '../components/common/AnimatedNumber'
import { MemeCanvas } from '../components/meme/MemeCanvas'
import { LANDING_MEMES, SAMPLE_CHALLENGES } from '../data/challenges'
import { useAuth } from '../hooks/useAuth'
import { GAME_DEFAULTS, NICKNAME_MAX, NICKNAME_MIN, STORAGE_KEYS } from '../lib/constants'
import { cn, normalizeCode } from '../lib/utils'
import { createRoom, getPublicStats, joinRoom, peekRoom } from '../services/roomService'
import { toGameError } from '../services/rpc'
import type { PublicStats } from '../types/database'

type Mode = 'create' | 'join'

export function HomePage() {
  const { code: codeParam } = useParams()
  const navigate = useNavigate()
  const { status: authStatus, error: authError, retry } = useAuth()

  const [mode, setMode] = useState<Mode>(codeParam ? 'join' : 'create')
  const [nickname, setNickname] = useState(() => localStorage.getItem(STORAGE_KEYS.nickname) ?? '')
  const [code, setCode] = useState(() => normalizeCode(codeParam ?? ''))
  const [rounds, setRounds] = useState<number>(GAME_DEFAULTS.totalRounds)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [stats, setStats] = useState<PublicStats | null>(null)

  useEffect(() => {
    if (authStatus !== 'ready') return
    getPublicStats().then(setStats).catch(() => setStats(null))
  }, [authStatus])

  // Invite link (/join/CODE): check the room up front. Members go straight in.
  useEffect(() => {
    const invite = normalizeCode(codeParam ?? '')
    if (authStatus !== 'ready' || invite.length !== 6) return
    let cancelled = false
    peekRoom(invite)
      .then((peek) => {
        if (cancelled) return
        if (!peek.exists) setFormError(`Room ${invite} does not exist. Double-check the code.`)
        else if (peek.is_member) navigate(`/room/${invite}`, { replace: true })
        else if (peek.phase !== 'lobby') setFormError('This game already started. Ask for the next one!')
        else if ((peek.player_count ?? 0) >= (peek.max_players ?? 20)) setFormError('This room is full.')
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [authStatus, codeParam, navigate])

  const trimmed = nickname.trim()
  const nicknameValid = trimmed.length >= NICKNAME_MIN && trimmed.length <= NICKNAME_MAX
  const codeValid = code.length === 6
  const canSubmit = authStatus === 'ready' && nicknameValid && (mode === 'create' || codeValid) && !busy

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    setBusy(true)
    setFormError(null)
    try {
      localStorage.setItem(STORAGE_KEYS.nickname, trimmed)
      const room =
        mode === 'create' ? await createRoom(trimmed, { totalRounds: rounds }) : await joinRoom(code, trimmed)
      toast.success(mode === 'create' ? 'Arena created. Summon your warriors!' : 'You entered the arena!')
      navigate(`/room/${room.code}`)
    } catch (err) {
      const message = toGameError(err).message
      setFormError(message)
      toast.error(message)
    } finally {
      setBusy(false)
    }
  }

  function openJoin() {
    setMode('join')
    document.getElementById('play')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => document.getElementById('room-code')?.focus(), 350)
  }

  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      <div className="pointer-events-none absolute inset-0 grid-bg" />

      {/* Nav */}
      <nav className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <div className="flex items-center gap-2">
          <a href="#how" className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-muted transition hover:text-ink sm:block">
            How it works
          </a>
          <button onClick={openJoin} className="btn-ghost px-4 py-2 text-sm">
            <LogIn size={16} /> Join
          </button>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative z-10 mx-auto grid max-w-6xl items-center gap-10 px-5 pt-4 pb-16 lg:grid-cols-[1.05fr_1fr] lg:pt-10">
        <div className="animate-rise">
          <span className="chip mb-5 border-lime/40 bg-lime/10 text-lime">
            <Radio size={12} className="animate-pulse" /> Live multiplayer meme battles
          </span>
          <h1 className="display text-[clamp(3.2rem,11vw,7rem)] leading-[0.92]">
            Who&apos;s the
            <br />
            <span className="gradient-text neon-text">Meme King?</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted">
            Get a dev disaster, craft the funniest meme before the timer dies, then vote live. Most laughs wins the crown.
          </p>
          <p className="display mt-3 text-xl tracking-wider text-violet-300">
            Create memes. Destroy egos. Become the Meme King.
          </p>

          {/* Play card */}
          <form id="play" onSubmit={handleSubmit} className="card mt-8 max-w-lg p-5 sm:p-6">
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-bg2 p-1" role="tablist">
              {(['create', 'join'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => {
                    setMode(m)
                    setFormError(null)
                  }}
                  className={cn(
                    'rounded-lg py-2.5 text-sm font-bold tracking-wider uppercase transition',
                    mode === m ? 'bg-primary text-white shadow-[0_0_20px_-6px_rgb(139_92_246/0.9)]' : 'text-muted hover:text-ink',
                  )}
                >
                  {m === 'create' ? 'Create a game' : 'Join a game'}
                </button>
              ))}
            </div>

            <div className="grid gap-4">
              <div>
                <label htmlFor="nickname" className="label">
                  Your nickname
                </label>
                <input
                  id="nickname"
                  className="input text-lg font-semibold"
                  placeholder="e.g. NullPointerNinja"
                  value={nickname}
                  maxLength={NICKNAME_MAX}
                  autoComplete="nickname"
                  onChange={(e) => setNickname(e.target.value)}
                />
              </div>

              {mode === 'join' ? (
                <div>
                  <label htmlFor="room-code" className="label">
                    Room code
                  </label>
                  <input
                    id="room-code"
                    className="input text-center font-mono text-2xl font-bold tracking-[0.5em] uppercase"
                    placeholder="ABC123"
                    value={code}
                    inputMode="text"
                    autoCapitalize="characters"
                    autoComplete="off"
                    onChange={(e) => setCode(normalizeCode(e.target.value))}
                  />
                </div>
              ) : (
                <div>
                  <span className="label">Rounds</span>
                  <div className="grid grid-cols-3 gap-2">
                    {[3, 5, 7].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRounds(n)}
                        className={cn(
                          'rounded-xl border py-2 font-display text-xl transition',
                          rounds === n ? 'border-cyan bg-cyan/10 text-cyan' : 'border-line bg-bg2 text-muted hover:text-ink',
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {formError && (
                <p className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-rose-200" role="alert">
                  {formError}
                </p>
              )}
              {authStatus === 'error' && (
                <div className="rounded-lg border border-gold/40 bg-gold/10 px-3 py-2 text-sm text-amber-100" role="alert">
                  {authError}{' '}
                  <button type="button" onClick={retry} className="font-bold underline">
                    Retry
                  </button>
                </div>
              )}

              <button type="submit" className={cn(mode === 'create' ? 'btn-primary' : 'btn-lime', 'py-4 text-lg')} disabled={!canSubmit}>
                {busy || authStatus === 'loading' ? (
                  <Spinner />
                ) : mode === 'create' ? (
                  <Swords size={20} />
                ) : (
                  <ArrowRight size={20} />
                )}
                {authStatus === 'loading' ? 'Warming up…' : mode === 'create' ? 'Create a game' : 'Enter the arena'}
              </button>
              <p className="text-center text-xs text-muted">No email. No password. Just vibes.</p>
            </div>
          </form>
        </div>

        {/* Meme collage */}
        <div className="relative hidden h-[560px] lg:block" aria-hidden>
          {[
            { m: LANDING_MEMES[0], cls: 'left-4 top-6 w-64', r: '-7deg', d: '0s' },
            { m: LANDING_MEMES[2], cls: 'right-0 top-0 w-60', r: '6deg', d: '1.2s' },
            { m: LANDING_MEMES[1], cls: 'left-28 top-56 w-72 z-10', r: '-2deg', d: '0.6s' },
            { m: LANDING_MEMES[3], cls: 'right-2 bottom-2 w-56', r: '8deg', d: '1.8s' },
          ].map(({ m, cls, r, d }, i) => (
            <div
              key={i}
              className={cn('absolute animate-float rounded-2xl border border-line bg-card p-2 shadow-2xl', cls)}
              style={{ ['--r' as string]: r, animationDelay: d }}
            >
              <MemeCanvas meme={m} />
            </div>
          ))}
          <div className="absolute top-44 left-0 z-20 animate-pop rounded-full bg-gold px-4 py-2 font-display text-bg shadow-lg [animation-delay:0.8s]">
            <Crown size={16} className="mr-1 inline" /> +100 PTS
          </div>
        </div>
      </section>

      {/* Marquee */}
      <section className="relative z-10 border-y border-line/60 bg-bg2/60 py-6" aria-label="Meme templates preview">
        <div className="flex w-max animate-marquee gap-4 hover:[animation-play-state:paused]">
          {[...LANDING_MEMES, ...LANDING_MEMES].map((m, i) => (
            <div key={i} className="w-44 shrink-0 rounded-xl border border-line bg-card p-1.5 sm:w-52">
              <MemeCanvas meme={m} />
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="relative z-10 mx-auto max-w-6xl px-5 py-20">
        <h2 className="display mb-2 text-center text-4xl sm:text-5xl">
          Three steps to <span className="gold-text">glory</span>
        </h2>
        <p className="mb-12 text-center text-muted">Rounds of 60 seconds. Zero mercy. Works on any phone.</p>
        <div className="grid gap-5 md:grid-cols-3">
          {[
            { icon: Zap, color: '#22D3EE', title: 'Get the challenge', text: 'Everyone receives the same painfully relatable dev situation.' },
            { icon: PenLine, color: '#A855F7', title: 'Craft your meme', text: 'Pick a template, write top and bottom captions. Beat the clock.' },
            { icon: Vote, color: '#A3E635', title: 'Vote & conquer', text: 'Anonymous voting, live results. 100 points per vote. Crown the king.' },
          ].map((step, i) => (
            <div key={step.title} className="card group relative overflow-hidden p-6 transition hover:-translate-y-1">
              <span className="absolute top-3 right-4 font-display text-7xl text-white/5">{i + 1}</span>
              <span
                className="mb-4 inline-flex rounded-xl p-3"
                style={{ background: `${step.color}1f`, color: step.color, boxShadow: `0 0 30px -10px ${step.color}` }}
              >
                <step.icon size={26} />
              </span>
              <h3 className="display mb-2 text-2xl">{step.title}</h3>
              <p className="text-muted">{step.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 grid gap-5 lg:grid-cols-[1fr_1.1fr]">
          <div className="card p-6">
            <p className="label mb-4 flex items-center gap-2">
              <Sparkles size={14} className="text-gold" /> Sample challenges
            </p>
            <ul className="space-y-3">
              {SAMPLE_CHALLENGES.map((c) => (
                <li key={c} className="flex gap-3 text-sm sm:text-base">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-violet" />
                  {c}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              { icon: Swords, label: 'Games played', value: stats?.games },
              { icon: Users, label: 'Meme warriors', value: stats?.players },
              { icon: PenLine, label: 'Memes created', value: stats?.memes },
              { icon: Trophy, label: 'Votes cast', value: stats?.votes },
            ].map((s) => (
              <div key={s.label} className="card flex flex-col justify-between p-5">
                <s.icon size={22} className="text-cyan" />
                <div>
                  <p className="font-display text-4xl sm:text-5xl">
                    {s.value === undefined ? <span className="skeleton inline-block h-10 w-20" /> : <AnimatedNumber value={s.value} />}
                  </p>
                  <p className="text-xs font-bold tracking-widest text-muted uppercase">{s.label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-line/60 py-8 text-center text-sm text-muted">
        <p className="flex items-center justify-center gap-2">
          <Database size={14} className="text-lime" /> Powered by Supabase Auth · Postgres · Realtime
        </p>
        <p className="mt-1 opacity-70">Your humor is your only weapon.</p>
      </footer>
    </div>
  )
}
