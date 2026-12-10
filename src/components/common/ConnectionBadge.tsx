import { Wifi, WifiOff } from 'lucide-react'
import type { ConnectionState } from '../../types/game'
import { cn } from '../../lib/utils'

export function ConnectionBadge({ state }: { state: ConnectionState }) {
  const live = state === 'live'
  return (
    <span
      className={cn('chip', live ? 'border-lime/40 bg-lime/10 text-lime' : 'border-gold/40 bg-gold/10 text-gold')}
      title={live ? 'Realtime connected' : 'Reconnecting to Realtime…'}
    >
      {live ? <Wifi size={12} /> : <WifiOff size={12} className="animate-pulse" />}
      <span className="hidden sm:inline">{live ? 'Live' : state === 'connecting' ? 'Connecting' : 'Reconnecting'}</span>
    </span>
  )
}
