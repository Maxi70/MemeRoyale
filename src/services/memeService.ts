import { supabase } from '../lib/supabase'
import type { Meme, VotingMeme } from '../types/database'
import type { MemeContent } from '../types/game'
import { rpc, toGameError } from './rpc'

export function submitMeme(roundId: string, meme: MemeContent): Promise<Meme> {
  return rpc<Meme>('submit_meme', {
    p_round_id: roundId,
    p_template_key: meme.template_key,
    p_top_caption: meme.top_caption,
    p_bottom_caption: meme.bottom_caption,
  })
}

/** Anonymous meme list for the voting arena (authors hidden by the server). */
export async function fetchVotingMemes(roundId: string): Promise<VotingMeme[]> {
  return (await rpc<VotingMeme[] | null>('get_voting_memes', { p_round_id: roundId })) ?? []
}

/** All memes of rounds that reached "results" (RLS reveals authors only then). */
export async function fetchRevealedMemes(roomId: string): Promise<Meme[]> {
  const { data, error } = await supabase
    .from('memes')
    .select('*')
    .eq('room_id', roomId)
    .order('vote_count', { ascending: false })
  if (error) throw toGameError(error)
  return (data ?? []) as Meme[]
}

export async function fetchRoundResults(roundId: string): Promise<Meme[]> {
  const { data, error } = await supabase
    .from('memes')
    .select('*')
    .eq('round_id', roundId)
    .order('vote_count', { ascending: false })
    .order('created_at', { ascending: true })
  if (error) throw toGameError(error)
  return (data ?? []) as Meme[]
}
