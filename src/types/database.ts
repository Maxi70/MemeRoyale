// Row types mirroring supabase/migrations/001_initial_schema.sql

export type RoomPhase = 'lobby' | 'creating' | 'voting' | 'results' | 'finished'
export type RoomStatus = 'open' | 'playing' | 'finished'
export type RoundPhase = 'creating' | 'voting' | 'results'

export interface Room {
  id: string
  code: string
  host_user_id: string
  status: RoomStatus
  phase: RoomPhase
  current_round: number
  total_rounds: number
  create_seconds: number
  vote_seconds: number
  max_players: number
  phase_deadline: string | null
  created_at: string
  finished_at: string | null
}

export interface RoomPlayer {
  id: string
  room_id: string
  user_id: string
  nickname: string
  avatar_color: string
  score: number
  memes_submitted: number
  votes_received: number
  rounds_won: number
  joined_at: string
}

export interface Round {
  id: string
  room_id: string
  round_number: number
  challenge_id: number | null
  prompt_text: string
  phase: RoundPhase
  deadline: string | null
  submissions_count: number
  votes_count: number
  points_awarded: boolean
  created_at: string
}

export interface Meme {
  id: string
  room_id: string
  round_id: string
  user_id: string
  template_key: string
  top_caption: string
  bottom_caption: string
  vote_count: number
  points: number
  is_winner: boolean
  created_at: string
  updated_at: string
}

export interface Vote {
  id: string
  room_id: string
  round_id: string
  meme_id: string
  voter_id: string
  created_at: string
}

/** Returned by get_voting_memes(): authors hidden. */
export interface VotingMeme {
  id: string
  template_key: string
  top_caption: string
  bottom_caption: string
  is_mine: boolean
}

export interface RoomPeek {
  exists: boolean
  phase?: RoomPhase
  player_count?: number
  max_players?: number
  is_member?: boolean
}

export interface PublicStats {
  games: number
  players: number
  memes: number
  votes: number
}
