import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { CheckCircle2, Dices, FastForward, Hourglass, Send } from 'lucide-react'
import { ChallengeCard } from '../components/game/ChallengeCard'
import { PhaseBar } from '../components/game/PhaseBar'
import { MemeCanvas } from '../components/meme/MemeCanvas'
import { TemplatePicker } from '../components/meme/TemplatePicker'
import { Spinner } from '../components/common/Spinner'
import { MEME_TEMPLATES } from '../data/templates'
import { TOASTS } from '../data/messages'
import { useGameState } from '../hooks/roomContext'
import { useCountdown } from '../hooks/useCountdown'
import { CAPTION_MAX, STORAGE_KEYS } from '../lib/constants'
import { msUntil } from '../lib/time'
import { cn, pick } from '../lib/utils'
import { startVoting } from '../services/gameService'
import { submitMeme } from '../services/memeService'
import { toGameError } from '../services/rpc'
import type { Round } from '../types/database'
import type { MemeContent } from '../types/game'

function loadDraft(roundId: string): MemeContent | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.draft(roundId))
    return raw ? (JSON.parse(raw) as MemeContent) : null
  } catch {
    return null
  }
}

function CaptionInput({
  id,
  label,
  value,
  onChange,
  disabled,
  placeholder,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  disabled?: boolean
  placeholder: string
}) {
  const left = CAPTION_MAX - value.length
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={id} className="label mb-0">
          {label}
        </label>
        <span className={cn('text-xs font-bold tabular-nums', left <= 10 ? 'text-gold' : 'text-muted')}>{left}</span>
      </div>
      <input
        id={id}
        className="input font-semibold uppercase placeholder:normal-case"
        value={value}
        maxLength={CAPTION_MAX}
        disabled={disabled}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

export function GamePage({ round }: { round: Round }) {
  const { room, players, myMeme, isHost, applyMyMeme, applyRound } = useGameState()
  const { expired } = useCountdown(round.deadline)

  const [draft, setDraft] = useState<MemeContent>(
    () =>
      loadDraft(round.id) ??
      (myMeme
        ? { template_key: myMeme.template_key, top_caption: myMeme.top_caption, bottom_caption: myMeme.bottom_caption }
        : { template_key: pick(MEME_TEMPLATES).key, top_caption: '', bottom_caption: '' }),
  )
  const [busy, setBusy] = useState(false)
  const [justSubmitted, setJustSubmitted] = useState(false)
  const [forcing, setForcing] = useState(false)
  const autoSubmitted = useRef(false)

  // Persist the unsent draft so a refresh doesn't lose it.
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.draft(round.id), JSON.stringify(draft))
  }, [draft, round.id])

  const hasText = draft.top_caption.trim().length + draft.bottom_caption.trim().length > 0
  const dirty =
    !myMeme ||
    myMeme.template_key !== draft.template_key ||
    myMeme.top_caption !== draft.top_caption.trim() ||
    myMeme.bottom_caption !== draft.bottom_caption.trim()
  const locked = expired || busy

  async function submit(auto = false) {
    if (!hasText || busy) return
    setBusy(true)
    try {
      const saved = await submitMeme(round.id, draft)
      const first = !myMeme
      applyMyMeme(saved)
      setJustSubmitted(true)
      setTimeout(() => setJustSubmitted(false), 1600)
      toast.success(auto ? 'Time! We submitted your meme for you.' : pick(first ? TOASTS.submitted : TOASTS.updated))
    } catch (err) {
      toast.error(toGameError(err).message)
    } finally {
      setBusy(false)
    }
  }

  // Last-second save: if the player typed something but didn't press submit,
  // send it ~2.5s before the deadline.
  const autoSubmitRef = useRef<() => void>(() => undefined)
  useEffect(() => {
    autoSubmitRef.current = () => {
      if (autoSubmitted.current || !dirty || !hasText || busy) return
      autoSubmitted.current = true
      void submit(true)
    }
  })
  useEffect(() => {
    if (!round.deadline) return
    const delay = msUntil(round.deadline) - 2500
    if (delay < -2000) return
    const id = window.setTimeout(() => autoSubmitRef.current(), Math.max(0, delay))
    return () => window.clearTimeout(id)
  }, [round.deadline])

  async function forceVoting() {
    setForcing(true)
    try {
      applyRound(await startVoting(round.id))
    } catch (err) {
      toast.error(toGameError(err).message)
    } finally {
      setForcing(false)
    }
  }

  const set = (patch: Partial<MemeContent>) => setDraft((d) => ({ ...d, ...patch }))

  return (
    <div className="space-y-4">
      <PhaseBar
        title={expired ? "Time's up!" : 'Create your meme'}
        subtitle={expired ? 'Opening the voting arena…' : 'Make it hurt (in a funny way)'}
        deadline={round.deadline}
        total={room.create_seconds}
        progress={{ done: round.submissions_count, total: players.length, label: 'Memes submitted' }}
      />

      <ChallengeCard prompt={round.prompt_text} round={round.round_number} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
        {/* Preview */}
        <div className="lg:sticky lg:top-20 lg:self-start">
          <div
            className={cn(
              'card relative p-2.5 transition',
              justSubmitted && 'animate-wiggle ring-2 ring-lime',
              myMeme && !dirty && 'border-lime/50',
            )}
          >
            <MemeCanvas meme={draft} placeholder />
            {myMeme && !dirty && (
              <span className="chip absolute top-4 left-4 border-lime/60 bg-bg/80 text-lime">
                <CheckCircle2 size={12} /> Submitted
              </span>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="space-y-4">
          <div className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="label mb-0">Pick a template</span>
              <button
                type="button"
                className="flex items-center gap-1 text-xs font-bold text-cyan disabled:opacity-40"
                onClick={() => set({ template_key: pick(MEME_TEMPLATES.filter((t) => t.key !== draft.template_key)).key })}
                disabled={locked}
              >
                <Dices size={14} /> Random
              </button>
            </div>
            <TemplatePicker value={draft.template_key} onChange={(k) => set({ template_key: k })} disabled={locked} />
          </div>

          <form
            className="card space-y-4 p-4"
            onSubmit={(e) => {
              e.preventDefault()
              void submit()
            }}
          >
            <CaptionInput
              id="top"
              label="Top caption"
              value={draft.top_caption}
              onChange={(v) => set({ top_caption: v })}
              disabled={locked}
              placeholder="Set up the joke…"
            />
            <CaptionInput
              id="bottom"
              label="Bottom caption"
              value={draft.bottom_caption}
              onChange={(v) => set({ bottom_caption: v })}
              disabled={locked}
              placeholder="…and deliver the punchline"
            />

            <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/90 p-3 backdrop-blur lg:static lg:border-0 lg:bg-transparent lg:p-0">
              <button
                type="submit"
                className={cn(myMeme && !dirty ? 'btn-ghost' : 'btn-lime', 'w-full py-4 text-lg')}
                disabled={locked || !hasText || (!!myMeme && !dirty)}
              >
                {busy ? <Spinner /> : expired ? <Hourglass size={20} /> : myMeme && !dirty ? <CheckCircle2 size={20} /> : <Send size={20} />}
                {expired
                  ? 'Arena closed'
                  : myMeme && !dirty
                    ? 'Meme submitted · edit to update'
                    : myMeme
                      ? 'Update meme'
                      : 'Submit meme'}
              </button>
            </div>
            {!hasText && !expired && <p className="text-center text-xs text-muted">Write at least one caption.</p>}
          </form>

          {isHost && !expired && (
            <button className="btn-ghost w-full py-2.5 text-sm" onClick={forceVoting} disabled={forcing}>
              {forcing ? <Spinner size={16} /> : <FastForward size={16} />} Host: start voting now
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
