import { Crown } from 'lucide-react'
import { cn, initials } from '../../lib/utils'

interface AvatarProps {
  name: string
  color: string
  size?: number
  isHost?: boolean
  online?: boolean
  className?: string
}

export function Avatar({ name, color, size = 44, isHost, online, className }: AvatarProps) {
  return (
    <span className={cn('relative inline-flex shrink-0', className)} style={{ width: size, height: size }}>
      <span
        className="flex h-full w-full items-center justify-center rounded-full font-display text-bg"
        style={{
          background: `radial-gradient(circle at 30% 25%, #ffffffaa, transparent 45%), ${color}`,
          fontSize: size * 0.4,
          boxShadow: `0 0 0 2px #0b0a12, 0 0 18px -4px ${color}`,
        }}
        aria-hidden
      >
        {initials(name)}
      </span>
      {isHost && (
        <Crown
          className="absolute -top-2 left-1/2 -translate-x-1/2 -rotate-12 fill-gold text-gold drop-shadow"
          size={Math.max(14, size * 0.38)}
          aria-label="Host"
        />
      )}
      {online !== undefined && (
        <span
          className={cn(
            'absolute right-0 bottom-0 rounded-full border-2 border-bg',
            online ? 'bg-lime' : 'bg-zinc-600',
          )}
          style={{ width: Math.max(10, size * 0.26), height: Math.max(10, size * 0.26) }}
          title={online ? 'Online' : 'Offline'}
        />
      )}
    </span>
  )
}
