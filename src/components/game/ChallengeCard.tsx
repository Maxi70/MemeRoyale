import { Flame } from 'lucide-react'
import { cn } from '../../lib/utils'

export function ChallengeCard({ prompt, round, big }: { prompt: string; round: number; big?: boolean }) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border border-primary/40 bg-gradient-to-br from-primary/25 via-card to-card p-5',
        big && 'p-10',
      )}
    >
      <div className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-violet/30 blur-3xl" />
      <p
        className={cn(
          'mb-2 flex items-center gap-1.5 text-xs font-bold tracking-[0.2em] text-lime uppercase',
          big && 'text-xl',
        )}
      >
        <Flame size={big ? 22 : 14} /> Challenge · Round {round}
      </p>
      <p className={cn('display relative leading-[1.08] text-balance', big ? 'text-5xl lg:text-7xl' : 'text-2xl sm:text-3xl')}>
        {prompt}
      </p>
    </div>
  )
}
