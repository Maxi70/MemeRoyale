export const GAME_DEFAULTS = {
  totalRounds: 3,
  createSeconds: 60,
  voteSeconds: 30,
  minPlayers: 2,
  maxPlayers: 20,
} as const

export const CAPTION_MAX = 100
export const NICKNAME_MIN = 2
export const NICKNAME_MAX = 20
export const ROOM_CODE_LENGTH = 6

export const POINTS = {
  perVote: 100,
  participation: 25,
} as const

export const STORAGE_KEYS = {
  nickname: 'meme-royale:nickname',
  draft: (roundId: string) => `meme-royale:draft:${roundId}`,
} as const
