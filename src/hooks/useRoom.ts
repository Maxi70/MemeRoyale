import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fetchRoomSnapshot, peekRoom } from '../services/roomService'
import { toGameError } from '../services/rpc'
import { isRematch, mergeRoom, mergeSnapshot, upsertRound } from '../lib/merge'
import type { Meme, Room, RoomPlayer, Round, Vote } from '../types/database'
import type { RoomSnapshot } from '../types/game'
import { useRoomRealtime } from './useRealtime'

export type RoomLoadStatus = 'loading' | 'ready' | 'not-member' | 'not-found' | 'error'

function upsertPlayer(list: RoomPlayer[], item: RoomPlayer): RoomPlayer[] {
  const exists = list.some((x) => x.id === item.id)
  const next = exists ? list.map((x) => (x.id === item.id ? { ...x, ...item } : x)) : [...list, item]
  return next.sort((a, b) => a.joined_at.localeCompare(b.joined_at))
}

/**
 * Loads a room from Postgres and keeps it in sync with Realtime.
 * The database is the source of truth: on (re)connect, tab focus and a
 * periodic safety poll we reload the full snapshot.
 */
export function useRoom(code: string, userId: string) {
  const [status, setStatus] = useState<RoomLoadStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null)
  const loadSeq = useRef(0)
  const snapRef = useRef<RoomSnapshot | null>(null)
  useEffect(() => {
    snapRef.current = snapshot
  }, [snapshot])

  const reload = useCallback(async () => {
    const seq = ++loadSeq.current
    try {
      const snap = await fetchRoomSnapshot(code, userId)
      if (seq !== loadSeq.current) return // a newer load superseded this one
      if (snap) {
        setSnapshot((prev) => mergeSnapshot(prev, snap))
        setStatus('ready')
        setError(null)
        return
      }
      const peek = await peekRoom(code)
      if (seq !== loadSeq.current) return
      setSnapshot(null)
      setStatus(peek.exists ? 'not-member' : 'not-found')
    } catch (err) {
      if (seq !== loadSeq.current) return
      setError(toGameError(err).message)
      // Keep showing the last known state if we had one.
      setStatus((s) => (s === 'ready' ? 'ready' : 'error'))
    }
  }, [code, userId])

  useEffect(() => {
    // Initial load. reload() only sets state after awaiting the network.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload()
  }, [reload])

  const roomId = snapshot?.room.id ?? null
  const myNickname = snapshot?.players.find((p) => p.user_id === userId)?.nickname ?? null

  const handlers = useMemo(
    () => ({
      onRoom: (room: Room) => {
        const prev = snapRef.current
        if (prev && isRematch(prev.room, room)) {
          void reload() // rounds/memes were wiped: take a fresh snapshot
          return
        }
        setSnapshot((s) => (s ? { ...s, room: mergeRoom(s.room, room) } : s))
      },
      onPlayer: (player: RoomPlayer) =>
        setSnapshot((s) => (s ? { ...s, players: upsertPlayer(s.players, player) } : s)),
      onPlayerDeleted: (id: string) =>
        setSnapshot((s) =>
          s && s.players.some((p) => p.id === id) ? { ...s, players: s.players.filter((p) => p.id !== id) } : s,
        ),
      onRound: (round: Round) => setSnapshot((s) => (s ? { ...s, rounds: upsertRound(s.rounds, round) } : s)),
      onRoundDeleted: (id: string) =>
        setSnapshot((s) =>
          s && s.rounds.some((r) => r.id === id) ? { ...s, rounds: s.rounds.filter((r) => r.id !== id) } : s,
        ),
      onMeme: (meme: Meme) =>
        setSnapshot((s) => {
          if (!s || meme.user_id !== userId) return s
          return { ...s, myMemes: { ...s.myMemes, [meme.round_id]: meme } }
        }),
      onVote: (vote: Vote) =>
        setSnapshot((s) => {
          if (!s || vote.voter_id !== userId) return s
          return { ...s, myVotes: { ...s.myVotes, [vote.round_id]: vote.meme_id } }
        }),
      onResync: () => void reload(),
    }),
    [reload, userId],
  )

  const { connection, online } = useRoomRealtime(
    roomId,
    myNickname ? { userId, nickname: myNickname } : null,
    handlers,
  )

  // Safety net: resync when the tab becomes visible, when the network comes
  // back, and periodically (more often while Realtime is reconnecting).
  useEffect(() => {
    if (!roomId) return
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onVisible)
    const id = window.setInterval(() => void reload(), connection === 'live' ? 30_000 : 6_000)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onVisible)
      window.clearInterval(id)
    }
  }, [roomId, connection, reload])

  // Apply our own RPC results immediately (Realtime confirms them later).
  const applyMyMeme = useCallback(
    (meme: Meme) => setSnapshot((s) => (s ? { ...s, myMemes: { ...s.myMemes, [meme.round_id]: meme } } : s)),
    [],
  )
  const applyMyVote = useCallback(
    (roundId: string, memeId: string) =>
      setSnapshot((s) => (s ? { ...s, myVotes: { ...s.myVotes, [roundId]: memeId } } : s)),
    [],
  )
  const applyRoom = useCallback(
    (room: Room) => setSnapshot((s) => (s && s.room.id === room.id ? { ...s, room: mergeRoom(s.room, room) } : s)),
    [],
  )
  const applyRound = useCallback(
    (round: Round) => setSnapshot((s) => (s ? { ...s, rounds: upsertRound(s.rounds, round) } : s)),
    [],
  )

  return { status, error, snapshot, connection, online, reload, applyMyMeme, applyMyVote, applyRoom, applyRound }
}

export type UseRoomResult = ReturnType<typeof useRoom>
