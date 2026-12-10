import type { ReactNode } from 'react'
import { Countdown } from '../common/Countdown'

interface Props {
  title: ReactNode
  subtitle?: ReactNode
  deadline: string | null
  total: number
  progress?: { done: number; total: number; label: string }
}

export function PhaseBar({ title, subtitle, deadline, total, progress }: Props) {
  const pct = progress && progress.total > 0 ? Math.min(100, (progress.done / progress.total) * 100) : 0
  return (
    <div className="card flex items-center gap-4 p-3.5 sm:p-4">
      <Countdown deadline={deadline} total={total} size={68} />
      <div className="min-w-0 flex-1">
        <h2 className="display truncate text-2xl leading-tight sm:text-3xl">{title}</h2>
        {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
        {progress && (
          <div className="mt-2">
            <div className="mb-1 flex justify-between text-[11px] font-bold tracking-wider text-muted uppercase">
              <span>{progress.label}</span>
              <span className="text-ink">
                {progress.done}/{progress.total}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-bg2">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan to-lime transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
