import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Crown, Home, RotateCcw, Share2, Star, ThumbsUp, Image as ImageIcon } from 'lucide-react'
import { AnimatedNumber } from '../components/common/AnimatedNumber'
import { Avatar } from '../components/common/Avatar'
import { Spinner } from '../components/common/Spinner'
import { AchievementBadge } from '../components/leaderboard/AchievementBadge'
import { PlayerPodium } from '../components/leaderboard/PlayerPodium'
import { DownloadMemeButton } from '../components/meme/DownloadMemeButton'
import { MemeCanvas } from '../components/meme/MemeCanvas'
import { TOASTS } from '../data/messages'
import { useGameState } from '../hooks/roomContext'
import { computeAchievements } from '../lib/achievements'
import { celebrate } from '../lib/confetti'
import { cn, pick, rankBy } from '../lib/utils'
import { resetRoom } from '../services/gameService'
import { fetchRevealedMemes } from '../services/memeService'
import { toGameError } from '../services/rpc'
import type { Meme } from '../types/database'

export function LeaderboardPage() {
  const { room, players, userId, isHost, host, applyRoom } = useGameState()
  const navigate = useNavigate()
  const [memes, setMemes] = useState<Meme[]>([])
  const [resetting, setResetting] = useState(false)

  const ranked = useMemo(() => rankBy(players, (p) => p.score), [players])
  const champions = ranked.filter((p) => p.rank === 1)
  const achievements = useMemo(() => computeAchievements(players, room.total_rounds), [players, room.total_rounds])
  const bestMeme = memes[0] ?? null
  const bestAuthor = bestMeme ? players.find((p) => p.user_id === bestMeme.user_id) : undefined

  useEffect(() => {
    celebrate(3500)
    toast(pick(TOASTS.champion), { icon: '👑' })
  }, [])

  useEffect(() => {
    fetchRevealedMemes(room.id)
      .then(setMemes)
      .catch(() => setMemes([]))
  }, [room.id])

  async function playAgain() {
    setResetting(true)
    try {
      applyRoom(await resetRoom(room.id))
    } catch (err) {
      toast.error(toGameError(err).message)
      setResetting(false)
    }
  }

  async function share() {
    const lines = ranked.slice(0, 5).map((p) => `${p.rank}. ${p.nickname} — ${p.score} pts`)
    const text = `👑 MEME ROYALE results\n${champions.map((c) => c.nickname).join(' & ')} is the MEME ROYALE CHAMPION!\n\n${lines.join('\n')}\n\nCreate memes. Destroy egos. Become the Meme King.`
    try {
      if (navigator.share) {
        await navigator.share({ title: 'MEME ROYALE results', text, url: window.location.origin })
      } else {
        await navigator.clipboard.writeText(`${text}\n${window.location.origin}`)
        toast.success('Results copied to clipboard')
      }
    } catch {
      // user cancelled the share sheet
    }
  }

  return (
    <div className="space-y-8">
      {/* Champion */}
      <section className="relative overflow-hidden rounded-3xl border border-gold/40 bg-gradient-to-b from-gold/15 via-card to-card px-5 pt-10 pb-8 text-center">
        <div className="pointer-events-none absolute -top-32 left-1/2 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-gold/20 blur-3xl" />
        <p className="label relative text-gold">Game over · {room.total_rounds} rounds</p>
        <h1 className="display gold-text relative text-5xl sm:text-7xl">Meme Royale Champion</h1>
        <div className="relative mt-6 flex flex-wrap justify-center gap-8">
          {champions.map((c) => (
            <div key={c.id} className="flex animate-pop flex-col items-center">
              <Crown className="mb-1 animate-float fill-gold text-gold drop-shadow-[0_0_16px_rgb(250_204_21/0.9)]" size={56} />
              <Avatar name={c.nickname} color={c.avatar_color} size={110} />
              <p className="display mt-3 text-4xl">{c.nickname}</p>
              <p className="font-display text-3xl text-gold">
                <AnimatedNumber value={c.score} duration={1600} /> PTS
              </p>
              {c.user_id === userId && <p className="mt-1 text-sm text-lime">That&apos;s you. Absolute menace.</p>}
            </div>
          ))}
        </div>
      </section>

      {ranked.length > 1 && (
        <section>
          <PlayerPodium players={ranked} />
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Full ranking */}
        <section className="card p-4 sm:p-5">
          <h2 className="display mb-4 text-2xl">Final ranking</h2>
          <ol className="space-y-2.5">
            {ranked.map((p, i) => (
              <li
                key={p.id}
                className={cn(
                  'animate-rise rounded-xl border bg-bg2/70 p-3',
                  p.user_id === userId ? 'border-cyan/50' : 'border-line',
                  p.rank === 1 && 'border-gold/60',
                )}
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <div className="flex items-center gap-3">
                  <span className="w-7 text-center font-display text-2xl text-muted">{p.rank}</span>
                  <Avatar name={p.nickname} color={p.avatar_color} size={40} isHost={p.user_id === room.host_user_id} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{p.nickname}</p>
                    <p className="flex flex-wrap gap-x-3 text-xs text-muted">
                      <span className="flex items-center gap-1">
                        <ImageIcon size={11} /> {p.memes_submitted} memes
                      </span>
                      <span className="flex items-center gap-1">
                        <ThumbsUp size={11} /> {p.votes_received} votes
                      </span>
                      <span className="flex items-center gap-1">
                        <Star size={11} /> {p.rounds_won} wins
                      </span>
                    </p>
                  </div>
                  <span className="font-display text-2xl">
                    <AnimatedNumber value={p.score} />
                  </span>
                </div>
                {achievements[p.user_id]?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 pl-10">
                    {achievements[p.user_id].map((a) => (
                      <AchievementBadge key={a.key} achievement={a} />
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </section>

        {/* Hall of fame */}
        <aside className="space-y-4">
          {bestMeme && bestMeme.vote_count > 0 && (
            <div className="card p-3">
              <p className="label mb-2 px-1 text-gold">Meme of the game</p>
              <MemeCanvas meme={bestMeme} />
              <div className="flex items-center justify-between px-1 pt-2.5">
                <p className="text-sm">
                  by <span className="font-bold">{bestAuthor?.nickname ?? '???'}</span> ·{' '}
                  <span className="text-gold">{bestMeme.vote_count} votes</span>
                </p>
                <DownloadMemeButton meme={bestMeme} />
              </div>
            </div>
          )}

          <div className="card space-y-2.5 p-4">
            {isHost ? (
              <button className="btn-primary w-full py-4 text-lg" onClick={playAgain} disabled={resetting}>
                {resetting ? <Spinner /> : <RotateCcw size={20} />} Play again
              </button>
            ) : (
              <p className="rounded-xl border border-dashed border-line p-3 text-center text-sm text-muted">
                Want a rematch? If {host?.nickname ?? 'the host'} hits PLAY AGAIN you&apos;ll be back in the lobby
                automatically.
              </p>
            )}
            <button className="btn-ghost w-full" onClick={share}>
              <Share2 size={18} /> Share results
            </button>
            <button className="btn-ghost w-full" onClick={() => navigate('/')}>
              <Home size={18} /> Return home
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
