import type { Meme, Room, RoomPlayer, Round } from './database'

export interface MemeContent {
  template_key: string
  top_caption: string
  bottom_caption: string
}

export interface MemeTemplate {
  key: string
  name: string
  file: string
  vibe: string
}

export interface ResultMeme extends Meme {
  author: RoomPlayer | undefined
  rank: number
}

export type ConnectionState = 'connecting' | 'live' | 'reconnecting'

export interface RoomSnapshot {
  room: Room
  players: RoomPlayer[]
  rounds: Round[]
  myMemes: Record<string, Meme>
  myVotes: Record<string, string> // round_id -> meme_id
}

export interface Achievement {
  key: string
  label: string
  description: string
  color: string
}
