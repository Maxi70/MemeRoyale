import { useCountdown } from '../../hooks/useCountdown'
import { cn } from '../../lib/utils'

interface CountdownProps {
  deadline: string | null | undefined
  total: number
  size?: number
  className?: string
}

/** Circular countdown synced to a database deadline. */
export function Countdown({ deadline, total, size = 84, className }: CountdownProps) {
  const { ms, seconds } = useCountdown(deadline)
  const fraction = deadline ? Math.min(1, Math.max(0, ms / (total * 1000))) : 0
  const urgent = seconds <= 10
  const stroke = Math.max(5, size * 0.09)
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const color = seconds <= 5 ? '#f43f5e' : urgent ? '#facc15' : '#22d3ee'

  return (
    <div
      className={cn('relative inline-flex items-center justify-center', className)}
      style={{ width: size, height: size }}
      role="timer"
      aria-label={`${seconds} seconds left`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#2e2850" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - fraction)}
          style={{ transition: 'stroke-dashoffset 250ms linear, stroke 300ms', filter: `drop-shadow(0 0 6px ${color})` }}
        />
      </svg>
      <span
        key={urgent ? seconds : 'calm'}
        className={cn('absolute font-display leading-none', urgent && 'animate-tick')}
        style={{ fontSize: size * 0.38, color }}
      >
        {seconds}
      </span>
    </div>
  )
}
