import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ArrowRight, Crown, Flag, Ghost, Medal, ThumbsUp, Trophy } from 'lucide-react'
import { AnimatedNumber } from '../components/common/AnimatedNumber'
import { Avatar } from '../components/common/Avatar'
import { Spinner } from '../components/common/Spinner'
import { DownloadMemeButton } from '../components/meme/DownloadMemeButton'
import { MemeCanvas } from '../components/meme/MemeCanvas'
import { TOASTS } from '../data/messages'
import { useGameState } from '../hooks/roomContext'
import { celebrate } from '../lib/confetti'
import { cn, ordinal, pick, rankBy } from '../lib/utils'
import { startNextRound } from '../services/gameService'
import { fetchRoundResults } from '../services/memeService'
import { toGameError } from '../services/rpc'
import type { Meme, Round } from '../types/database'

const RANK_COLOR: Record<number, string> = { 1: '#FACC15', 2: '#CBD5E1', 3: '#FB923C' }

export function ResultsPage({ round }: { round: Round }) {
  const { room, players, userId, isHost, host, applyRoom } = useGameState()
  const [memes, setMemes] = useState<Meme[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [advancing, setAdvancing] = useState(false)
  const celebrated = useRef(false)

  useEffect(() => {
    let cancelled = false
    fetchRoundResults(round.id)
      .then((m) => !cancelled && setMemes(m))
      .catch((err) => !cancelled && setError(toGameError(err).message))
    return () => {
      cancelled = true
    }
  }, [round.id, round.points_awarded])

  const playerById = useMemo(() => new Map(players.map((p) => [p.user_id, p])), [players])
  const ranked = useMemo(() => rankBy(memes ?? [], (m) => m.vote_count), [memes])
  const winners = useMemo(() => ranked.filter((m) => m.rank === 1 && m.vote_count > 0), [ranked])
  const standings = useMemo(() => rankBy(players, (p) => p.score), [players])
  const isLastRound = room.current_round >= room.total_rounds

  useEffect(() => {
    if (celebrated.current || winners.length === 0) return
    celebrated.current = true
    celebrate()
    if (winners.some((w) => w.user_id === userId)) toast.success(pick(TOASTS.winner), { icon: '👑' })
  }, [winners, userId])

  async function next() {
    setAdvancing(true)
    try {
      applyRoom(await startNextRound(room.id))
    } catch (err) {
      toast.error(toGameError(err).message)
      setAdvancing(false)
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="space-y-5">
        <div className="text-center">
          <p className="label">Round {round.round_number} results</p>
          <p className="mx-auto max-w-2xl text-sm text-muted">{round.prompt_text}</p>
        </div>

        {error && <p className="card p-4 text-center text-rose-200">{error}</p>}
        {memes === null && !error && <div className="skeleton mx-auto aspect-square max-w-md" />}

        {memes && memes.length === 0 && (
          <div className="card p-10 text-center">
            <Ghost size={48} className="mx-auto mb-3 text-violet" />
            <p className="display text-3xl">No memes this round</p>
            <p className="text-muted">Nobody gets points. The arena is disappointed in all of you.</p>
          </div>
        )}

        {memes && memes.length > 0 && winners.length === 0 && (
          <p className="card p-4 text-center text-muted">No votes this round. Everybody gets participation points.</p>
        )}

        {/* Winner spotlight */}
        {winners.length > 0 && (
          <div className="text-center">
            <h1 className="display gold-text mb-5 text-4xl sm:text-6xl">
              {winners.length > 1 ? "It's a tie! Meme kings of this round!" : 'The Meme King of this round!'}
            </h1>
            <div className={cn('mx-auto grid gap-5', winners.length > 1 ? 'max-w-3xl sm:grid-cols-2' : 'max-w-md')}>
              {winners.map((w) => {
                const author = playerById.get(w.user_id)
                return (
                  <div key={w.id} className="relative animate-pop">
                    <Crown className="absolute -top-7 left-1/2 z-10 -translate-x-1/2 animate-float fill-gold text-gold" size={44} />
                    <div className="animate-glow rounded-2xl bg-card p-2.5">
                      <MemeCanvas meme={w} />
                      <div className="flex items-center gap-3 px-1.5 pt-3 pb-1">
                        {author && <Avatar name={author.nickname} color={author.avatar_color} size={42} />}
                        <div className="min-w-0 flex-1 text-left">
                          <p className="truncate text-lg font-bold">{author?.nickname ?? 'Mystery player'}</p>
                          <p className="text-sm text-gold">
                            {w.vote_count} vote{w.vote_count === 1 ? '' : 's'} · +{w.points} pts
                          </p>
                        </div>
                        <DownloadMemeButton meme={w} />
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* All memes */}
        {ranked.length > winners.length && (
          <div>
            <h2 className="display mb-3 text-2xl">All memes</h2>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {ranked
                .filter((m) => !winners.includes(m))
                .map((m, i) => {
                  const author = playerById.get(m.user_id)
                  const color = RANK_COLOR[m.rank] ?? '#a1a1aa'
                  return (
                    <li key={m.id} className="card animate-rise p-2" style={{ animationDelay: `${300 + i * 90}ms` }}>
                      <MemeCanvas meme={m} />
                      <div className="flex items-center gap-2.5 px-1 pt-2.5 pb-0.5">
                        <span className="flex items-center gap-0.5 font-display text-lg" style={{ color }}>
                          <Medal size={14} /> {ordinal(m.rank)}
                        </span>
                        {author && <Avatar name={author.nickname} color={author.avatar_color} size={32} />}
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-bold">
                            {author?.nickname ?? 'Mystery player'}
                            {m.user_id === userId && <span className="text-muted"> (you)</span>}
                          </p>
                          <p className="flex items-center gap-1 text-xs text-muted">
                            <ThumbsUp size={11} /> {m.vote_count} · <span className="text-lime">+{m.points} pts</span>
                          </p>
                        </div>
                        <DownloadMemeButton meme={m} label="" />
                      </div>
                    </li>
                  )
                })}
            </ul>
          </div>
        )}
      </section>

      {/* Standings */}
      <aside className="space-y-4">
        <div className="card p-4 lg:sticky lg:top-20">
          <h2 className="display mb-3 flex items-center gap-2 text-2xl">
            <Trophy size={20} className="text-gold" /> Standings
          </h2>
          <ol className="space-y-2">
            {standings.map((p) => (
              <li
                key={p.id}
                className={cn(
                  'flex items-center gap-3 rounded-xl border bg-bg2/70 p-2.5 transition-all',
                  p.user_id === userId ? 'border-cyan/50' : 'border-line',
                )}
              >
                <span className="w-6 text-center font-display text-lg" style={{ color: RANK_COLOR[p.rank] ?? '#a1a1aa' }}>
                  {p.rank}
                </span>
                <Avatar name={p.nickname} color={p.avatar_color} size={30} />
                <span className="min-w-0 flex-1 truncate font-semibold">{p.nickname}</span>
                <span className="font-display text-xl text-ink">
                  <AnimatedNumber value={p.score} />
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-center text-xs text-muted">+100 per vote · +25 per meme</p>
        </div>
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/90 p-3 backdrop-blur">
        <div className="mx-auto max-w-6xl">
          {isHost ? (
            <button className="btn-primary w-full py-4 text-lg" onClick={next} disabled={advancing}>
              {advancing ? <Spinner /> : isLastRound ? <Flag size={20} /> : <ArrowRight size={20} />}
              {isLastRound ? 'See final leaderboard' : `Next round (${room.current_round + 1}/${room.total_rounds})`}
            </button>
          ) : (
            <p className="py-3 text-center text-sm text-muted">
              <Spinner size={14} className="mr-2 inline" />
              Waiting for {host?.nickname ?? 'the host'} to {isLastRound ? 'reveal the champion' : 'start the next round'}…
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
