import type { Room, Round } from '../types/database'
import type { RoomSnapshot } from '../types/game'

/*
 * Realtime events, RPC responses and full reloads can arrive out of order.
 * Game state only moves forward (except a rematch reset), so we never let an
 * older copy overwrite a newer one.
 */

const ROOM_RANK: Record<Room['phase'], number> = { lobby: 0, creating: 1, voting: 2, results: 3, finished: 4 }
const ROUND_RANK: Record<Round['phase'], number> = { creating: 0, voting: 1, results: 2 }

function roomProgress(r: Room): number {
  return r.phase === 'lobby' ? -1 : r.current_round * 10 + ROOM_RANK[r.phase]
}

/** A lobby room is legit only after a rematch (from "finished") or if we were already in the lobby. */
export function isRematch(prev: Room, next: Room): boolean {
  return next.phase === 'lobby' && prev.phase === 'finished'
}

export function isStaleRoom(prev: Room, next: Room): boolean {
  if (next.phase === 'lobby') return prev.phase !== 'lobby' && prev.phase !== 'finished'
  return roomProgress(next) < roomProgress(prev)
}

export function mergeRoom(prev: Room, next: Room): Room {
  return isStaleRoom(prev, next) ? prev : { ...prev, ...next }
}

export function mergeRound(prev: Round | undefined, next: Round): Round {
  if (!prev) return next
  if (ROUND_RANK[next.phase] < ROUND_RANK[prev.phase]) return prev
  return {
    ...prev,
    ...next,
    submissions_count: Math.max(prev.submissions_count, next.submissions_count),
    votes_count: Math.max(prev.votes_count, next.votes_count),
  }
}

export function upsertRound(list: Round[], next: Round): Round[] {
  const prev = list.find((r) => r.id === next.id)
  const merged = mergeRound(prev, next)
  const rest = list.filter((r) => r.id !== next.id)
  return [...rest, merged].sort((a, b) => a.round_number - b.round_number)
}

/** Combine a freshly fetched snapshot with what we already have. */
export function mergeSnapshot(prev: RoomSnapshot | null, fetched: RoomSnapshot): RoomSnapshot {
  if (!prev || prev.room.id !== fetched.room.id) return fetched
  // Rematch: everything was wiped server-side, take the fetched state as is.
  if (isRematch(prev.room, fetched.room)) return fetched
  if (isStaleRoom(prev.room, fetched.room)) {
    // Fetch started before a transition we already received: keep our room,
    // but still take any newer details.
    return {
      room: prev.room,
      players: fetched.players.length ? fetched.players : prev.players,
      rounds: fetched.rounds.reduce(upsertRound, prev.rounds),
      myMemes: { ...prev.myMemes, ...fetched.myMemes },
      myVotes: { ...prev.myVotes, ...fetched.myVotes },
    }
  }
  return {
    room: fetched.room,
    players: fetched.players,
    rounds: fetched.rounds.reduce(upsertRound, prev.rounds.filter((r) => r.round_number <= fetched.room.current_round)),
    myMemes: { ...prev.myMemes, ...fetched.myMemes },
    myVotes: { ...prev.myVotes, ...fetched.myVotes },
  }
}
