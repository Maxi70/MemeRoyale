import { Crown, Medal } from 'lucide-react'
import { cn } from '../../lib/utils'
import type { RoomPlayer } from '../../types/database'
import { AnimatedNumber } from '../common/AnimatedNumber'
import { Avatar } from '../common/Avatar'

type Ranked = RoomPlayer & { rank: number }

const STYLE: Record<number, { height: string; color: string; label: string }> = {
  1: { height: 'h-36 sm:h-44', color: '#FACC15', label: '1ST' },
  2: { height: 'h-24 sm:h-32', color: '#CBD5E1', label: '2ND' },
  3: { height: 'h-16 sm:h-24', color: '#FB923C', label: '3RD' },
}

export function PlayerPodium({ players, big }: { players: Ranked[]; big?: boolean }) {
  const top = players.filter((p) => p.rank <= 3).slice(0, 3)
  // visual order: 2nd, 1st, 3rd
  const order = [top.find((_, i) => i === 1), top[0], top.find((_, i) => i === 2)].filter(Boolean) as Ranked[]

  return (
    <div className="flex items-end justify-center gap-2 sm:gap-4">
      {order.map((p, i) => {
        const s = STYLE[p.rank] ?? STYLE[3]
        const isFirst = p.rank === 1
        return (
          <div
            key={p.id}
            className="flex w-28 animate-rise flex-col items-center sm:w-40"
            style={{ animationDelay: `${(isFirst ? 3 : i) * 250}ms` }}
          >
            <div className="relative mb-2">
              {isFirst && (
                <Crown
                  className="absolute -top-9 left-1/2 -translate-x-1/2 animate-float fill-gold text-gold drop-shadow-[0_0_12px_rgb(250_204_21/0.8)]"
                  size={big ? 48 : 36}
                />
              )}
              <Avatar name={p.nickname} color={p.avatar_color} size={isFirst ? (big ? 96 : 76) : big ? 72 : 56} />
            </div>
            <p className={cn('w-full truncate text-center font-bold', big ? 'text-2xl' : 'text-sm sm:text-base')}>
              {p.nickname}
            </p>
            <p className={cn('font-display', big ? 'text-3xl' : 'text-xl')} style={{ color: s.color }}>
              <AnimatedNumber value={p.score} /> <span className="text-xs text-muted">PTS</span>
            </p>
            <div
              className={cn('mt-2 flex w-full items-start justify-center rounded-t-xl border border-b-0 pt-2', s.height)}
              style={{
                background: `linear-gradient(180deg, ${s.color}40, ${s.color}08)`,
                borderColor: `${s.color}66`,
                boxShadow: isFirst ? `0 0 40px -10px ${s.color}` : undefined,
              }}
            >
              <span className="flex items-center gap-1 font-display text-2xl" style={{ color: s.color }}>
                <Medal size={18} /> {s.label}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
