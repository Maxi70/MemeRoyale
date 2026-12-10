import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Meme, Room, RoomPlayer, Round, Vote } from '../types/database'
import type { ConnectionState } from '../types/game'

export interface RoomRealtimeHandlers {
  onRoom: (room: Room) => void
  onPlayer: (player: RoomPlayer) => void
  onPlayerDeleted: (id: string) => void
  onRound: (round: Round) => void
  onRoundDeleted: (id: string) => void
  onMeme: (meme: Meme) => void
  onVote: (vote: Vote) => void
  /** Called every time the channel (re)subscribes: resync from the database. */
  onResync: () => void
}

type Row = Record<string, unknown>

/**
 * One Realtime channel per room:
 *  - Postgres Changes on rooms / room_players / rounds / memes / votes,
 *    filtered by room_id (RLS still applies per subscriber).
 *  - Presence to show who currently has the game open.
 */
export function useRoomRealtime(
  roomId: string | null,
  me: { userId: string; nickname: string } | null,
  handlers: RoomRealtimeHandlers,
) {
  const [connection, setConnection] = useState<ConnectionState>('connecting')
  const [online, setOnline] = useState<Set<string>>(() => new Set())

  // Keep the latest handlers without resubscribing on every render.
  const handlersRef = useRef(handlers)
  useEffect(() => {
    handlersRef.current = handlers
  })

  const userId = me?.userId ?? null
  const nickname = me?.nickname ?? ''

  useEffect(() => {
    if (!roomId || !userId) return
    let disposed = false
    const filter = `room_id=eq.${roomId}`
    const h = () => handlersRef.current

    const newRow = <T,>(p: RealtimePostgresChangesPayload<Row>) => p.new as unknown as T
    const oldId = (p: RealtimePostgresChangesPayload<Row>) => (p.old as { id?: string })?.id

    const topic = `room:${roomId}`
    let channel: RealtimeChannel | null = null

    // supabase.channel() returns an existing channel with the same topic. A
    // previous mount (React StrictMode, fast navigation) may still be tearing
    // its channel down, so remove leftovers first and only then subscribe.
    const connect = async () => {
      const leftovers = supabase.getChannels().filter((c) => c.topic === `realtime:${topic}`)
      await Promise.all(leftovers.map((c) => supabase.removeChannel(c)))
      if (disposed) return

      const ch = supabase.channel(topic, {
        config: { presence: { key: userId } },
      })
      channel = ch

      ch
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` }, (p) =>
          h().onRoom(newRow<Room>(p)),
        )
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'room_players', filter }, (p) =>
          h().onPlayer(newRow<RoomPlayer>(p)),
        )
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'room_players', filter }, (p) =>
          h().onPlayer(newRow<RoomPlayer>(p)),
        )
        // DELETE events cannot be filtered; we only receive the primary key.
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'room_players' }, (p) => {
          const id = oldId(p)
          if (id) h().onPlayerDeleted(id)
        })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'rounds', filter }, (p) =>
          h().onRound(newRow<Round>(p)),
        )
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rounds', filter }, (p) =>
          h().onRound(newRow<Round>(p)),
        )
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'rounds' }, (p) => {
          const id = oldId(p)
          if (id) h().onRoundDeleted(id)
        })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'memes', filter }, (p) =>
          h().onMeme(newRow<Meme>(p)),
        )
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'memes', filter }, (p) =>
          h().onMeme(newRow<Meme>(p)),
        )
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'votes', filter }, (p) =>
          h().onVote(newRow<Vote>(p)),
        )
        .on('presence', { event: 'sync' }, () => {
          if (disposed) return
          setOnline(new Set(Object.keys(ch.presenceState())))
        })
        .subscribe((status) => {
          if (disposed) return
          if (status === 'SUBSCRIBED') {
            setConnection('live')
            void ch.track({ nickname, online_at: new Date().toISOString() })
            h().onResync()
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            setConnection('reconnecting')
          }
        })
    }

    void connect()

    return () => {
      disposed = true
      if (channel) void supabase.removeChannel(channel)
    }
  }, [roomId, userId, nickname])

  return { connection, online }
}
