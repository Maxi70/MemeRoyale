import type { Vote } from '../types/database'
import { rpc } from './rpc'

export function castVote(roundId: string, memeId: string): Promise<Vote> {
  return rpc<Vote>('cast_vote', { p_round_id: roundId, p_meme_id: memeId })
}
