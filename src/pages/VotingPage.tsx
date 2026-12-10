import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Ban, CheckCircle2, Gavel, SkipForward, ThumbsUp, Vote } from 'lucide-react'
import { PhaseBar } from '../components/game/PhaseBar'
import { MemeCanvas } from '../components/meme/MemeCanvas'
import { Spinner } from '../components/common/Spinner'
import { TOASTS } from '../data/messages'
import { useGameState } from '../hooks/roomContext'
import { useCountdown } from '../hooks/useCountdown'
import { burst } from '../lib/confetti'
import { cn, pick, seededShuffle } from '../lib/utils'
import { finishRound } from '../services/gameService'
import { fetchVotingMemes } from '../services/memeService'
import { toGameError } from '../services/rpc'
import { castVote } from '../services/voteService'
import type { Round, VotingMeme } from '../types/database'

export function VotingPage({ round }: { round: Round }) {
  const { room, userId, isHost, eligible, myVoteMemeId, applyMyVote, applyRound } = useGameState()
  const { expired } = useCountdown(round.deadline)

  const [memes, setMemes] = useState<VotingMeme[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [voting, setVoting] = useState(false)
  const [closing, setClosing] = useState(false)
  const [celebrate, setCelebrate] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchVotingMemes(round.id)
      .then((list) => {
        if (cancelled) return
        // Same order for this player on every refresh, different for each player.
        setMemes(seededShuffle(list, userId + round.id))
        setLoadError(null)
      })
      .catch((err) => !cancelled && setLoadError(toGameError(err).message))
    return () => {
      cancelled = true
    }
  }, [round.id, userId])

  const others = useMemo(() => (memes ?? []).filter((m) => !m.is_mine), [memes])
  const hasVoted = Boolean(myVoteMemeId)
  const canVote = !hasVoted && !expired && others.length > 0

  async function submitVote() {
    if (!selected || !canVote) return
    setVoting(true)
    try {
      await castVote(round.id, selected)
      applyMyVote(round.id, selected)
      setCelebrate(true)
      burst()
      toast.success(pick(TOASTS.voteCast))
    } catch (err) {
      toast.error(toGameError(err).message)
    } finally {
      setVoting(false)
    }
  }

  async function closeVoting() {
    setClosing(true)
    try {
      applyRound(await finishRound(round.id))
    } catch (err) {
      toast.error(toGameError(err).message)
    } finally {
      setClosing(false)
    }
  }

  return (
    <div className="space-y-4">
      <PhaseBar
        title={expired ? 'Voting closed' : hasVoted ? 'Vote locked in' : 'Vote for the funniest'}
        subtitle={round.prompt_text}
        deadline={round.deadline}
        total={room.vote_seconds}
        progress={{ done: round.votes_count, total: eligible, label: 'Votes cast' }}
      />

      {hasVoted && (
        <div
          className={cn(
            'card flex items-center justify-center gap-3 border-lime/50 bg-lime/10 p-4 text-center',
            celebrate && 'animate-pop',
          )}
          role="status"
        >
          <CheckCircle2 className="text-lime" size={28} />
          <p className="display text-2xl text-lime sm:text-3xl">Your vote has been cast!</p>
        </div>
      )}

      {loadError && (
        <p className="card border-danger/40 p-4 text-center text-rose-200" role="alert">
          {loadError}
        </p>
      )}

      {memes === null && !loadError && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton aspect-square" />
          ))}
        </div>
      )}

      {memes && memes.length === 0 && (
        <div className="card p-8 text-center">
          <Ban size={40} className="mx-auto mb-3 text-muted" />
          <p className="display text-2xl">No memes this round</p>
          <p className="text-muted">Everyone froze. It happens to the best of us.</p>
        </div>
      )}

      {memes && memes.length > 0 && others.length === 0 && (
        <p className="card p-4 text-center text-muted">
          Yours is the only meme this round. Sit back while the others judge it.
        </p>
      )}

      {memes && memes.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {memes.map((m, i) => {
            const isSelected = selected === m.id
            const isMyVote = myVoteMemeId === m.id
            const disabled = m.is_mine || !canVote
            return (
              <li key={m.id} className="animate-rise" style={{ animationDelay: `${i * 70}ms` }}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setSelected(m.id)}
                  aria-pressed={isSelected}
                  aria-label={m.is_mine ? 'Your meme (you cannot vote for it)' : `Select meme ${i + 1}`}
                  className={cn(
                    'card group relative block w-full p-2 text-left transition',
                    !disabled && 'hover:-translate-y-1 hover:border-primary/70',
                    isSelected && !hasVoted && 'border-cyan shadow-[0_0_30px_-6px_rgb(34_211_238/0.9)]',
                    isMyVote && 'border-lime shadow-[0_0_30px_-6px_rgb(163_230_53/0.9)]',
                    m.is_mine && 'opacity-60',
                    hasVoted && !isMyVote && !m.is_mine && 'opacity-50',
                  )}
                >
                  <MemeCanvas meme={m} />
                  <div className="flex items-center justify-between px-1.5 pt-2.5 pb-1">
                    <span className="font-display text-lg text-muted">#{i + 1}</span>
                    {m.is_mine ? (
                      <span className="chip border-line text-muted">Your meme</span>
                    ) : isMyVote ? (
                      <span className="chip border-lime/50 bg-lime/10 text-lime">
                        <ThumbsUp size={12} /> Your vote
                      </span>
                    ) : isSelected && !hasVoted ? (
                      <span className="chip border-cyan/60 bg-cyan/10 text-cyan">Selected</span>
                    ) : (
                      canVote && <span className="chip border-line text-muted group-hover:text-ink">Tap to pick</span>
                    )}
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {/* Sticky action bar */}
      {(canVote || isHost) && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/90 p-3 backdrop-blur">
          <div className="mx-auto flex max-w-6xl gap-2">
            {canVote && (
              <button className="btn-primary flex-1 py-4 text-lg" disabled={!selected || voting} onClick={submitVote}>
                {voting ? <Spinner /> : <Vote size={20} />}
                {selected ? 'Cast my vote' : 'Pick your favorite'}
              </button>
            )}
            {isHost && (
              <button
                className={cn('btn-ghost py-4', canVote ? 'px-4' : 'flex-1')}
                onClick={closeVoting}
                disabled={closing}
                title="Close voting and reveal results"
              >
                {closing ? (
                  <Spinner size={18} />
                ) : memes && memes.length === 0 ? (
                  <SkipForward size={18} />
                ) : (
                  <Gavel size={18} />
                )}
                <span className={cn(canVote && 'hidden sm:inline')}>
                  {memes && memes.length === 0 ? 'Skip round' : 'Close voting'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
