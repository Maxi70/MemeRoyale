import { cn } from '../../lib/utils'
import type { RoomPlayer } from '../../types/database'
import { Avatar } from '../common/Avatar'

interface Props {
  players: RoomPlayer[]
  hostId: string
  online: Set<string>
  meId?: string
  big?: boolean
}

export function PlayerGrid({ players, hostId, online, meId, big }: Props) {
  return (
    <ul className={cn('grid gap-2.5', big ? 'grid-cols-3 gap-4 xl:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3')}>
      {players.map((p) => (
        <li
          key={p.id}
          className={cn(
            'flex animate-pop items-center gap-3 rounded-xl border bg-bg2/80 p-2.5',
            p.user_id === meId ? 'border-cyan/50' : 'border-line',
            big && 'p-4',
          )}
        >
          <Avatar
            name={p.nickname}
            color={p.avatar_color}
            size={big ? 56 : 38}
            isHost={p.user_id === hostId}
            online={online.has(p.user_id)}
          />
          <div className="min-w-0">
            <p className={cn('truncate font-bold', big && 'text-2xl')}>{p.nickname}</p>
            <p className="text-[11px] tracking-wider text-muted uppercase">
              {p.user_id === hostId ? 'Host' : 'Warrior'}
              {p.user_id === meId && ' · You'}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}
