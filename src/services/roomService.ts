import { supabase } from '../lib/supabase'
import { GAME_DEFAULTS } from '../lib/constants'
import type { PublicStats, Room, RoomPeek, RoomPlayer } from '../types/database'
import type { RoomSnapshot } from '../types/game'
import { rpc, toGameError } from './rpc'
import type { Meme, Round, Vote } from '../types/database'

export interface CreateRoomOptions {
  totalRounds?: number
  createSeconds?: number
  voteSeconds?: number
}

export function createRoom(nickname: string, opts: CreateRoomOptions = {}): Promise<Room> {
  return rpc<Room>('create_room', {
    p_nickname: nickname,
    p_total_rounds: opts.totalRounds ?? GAME_DEFAULTS.totalRounds,
    p_create_seconds: opts.createSeconds ?? GAME_DEFAULTS.createSeconds,
    p_vote_seconds: opts.voteSeconds ?? GAME_DEFAULTS.voteSeconds,
  })
}

export function joinRoom(code: string, nickname: string): Promise<Room> {
  return rpc<Room>('join_room', { p_code: code, p_nickname: nickname })
}

export function peekRoom(code: string): Promise<RoomPeek> {
  return rpc<RoomPeek>('peek_room', { p_code: code })
}

export function leaveRoom(roomId: string): Promise<void> {
  return rpc<void>('leave_room', { p_room_id: roomId })
}

export function getPublicStats(): Promise<PublicStats> {
  return rpc<PublicStats>('public_stats')
}

/** RLS only returns the room if the current user is a member. */
export async function fetchRoomByCode(code: string): Promise<Room | null> {
  const { data, error } = await supabase.from('rooms').select('*').eq('code', code).maybeSingle()
  if (error) throw toGameError(error)
  return data as Room | null
}

export async function fetchPlayers(roomId: string): Promise<RoomPlayer[]> {
  const { data, error } = await supabase
    .from('room_players')
    .select('*')
    .eq('room_id', roomId)
    .order('joined_at', { ascending: true })
  if (error) throw toGameError(error)
  return (data ?? []) as RoomPlayer[]
}

/** Full room state from the database: used on load, reconnect and resync. */
export async function fetchRoomSnapshot(code: string, userId: string): Promise<RoomSnapshot | null> {
  const room = await fetchRoomByCode(code)
  if (!room) return null

  const [players, roundsRes, memesRes, votesRes] = await Promise.all([
    fetchPlayers(room.id),
    supabase.from('rounds').select('*').eq('room_id', room.id).order('round_number'),
    supabase.from('memes').select('*').eq('room_id', room.id).eq('user_id', userId),
    supabase.from('votes').select('*').eq('room_id', room.id).eq('voter_id', userId),
  ])
  if (roundsRes.error) throw toGameError(roundsRes.error)
  if (memesRes.error) throw toGameError(memesRes.error)
  if (votesRes.error) throw toGameError(votesRes.error)

  const myMemes: Record<string, Meme> = {}
  for (const m of (memesRes.data ?? []) as Meme[]) myMemes[m.round_id] = m
  const myVotes: Record<string, string> = {}
  for (const v of (votesRes.data ?? []) as Vote[]) myVotes[v.round_id] = v.meme_id

  return { room, players, rounds: (roundsRes.data ?? []) as Round[], myMemes, myVotes }
}
