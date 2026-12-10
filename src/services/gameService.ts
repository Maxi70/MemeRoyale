import type { Room, Round } from '../types/database'
import { rpc } from './rpc'

export function startGame(roomId: string): Promise<Room> {
  return rpc<Room>('start_game', { p_room_id: roomId })
}

export function startVoting(roundId: string): Promise<Round> {
  return rpc<Round>('start_voting', { p_round_id: roundId })
}

export function finishRound(roundId: string): Promise<Round> {
  return rpc<Round>('finish_round', { p_round_id: roundId })
}

export function startNextRound(roomId: string): Promise<Room> {
  return rpc<Room>('start_next_round', { p_room_id: roomId })
}

export function resetRoom(roomId: string): Promise<Room> {
  return rpc<Room>('reset_room', { p_room_id: roomId })
}
