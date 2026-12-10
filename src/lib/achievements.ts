import type { RoomPlayer } from '../types/database'
import type { Achievement } from '../types/game'

export const ACHIEVEMENTS = {
  memeLord: { key: 'meme-lord', label: 'MEME LORD', description: 'Finished on top of the throne', color: '#FACC15' },
  comedyLegend: { key: 'comedy-legend', label: 'COMEDY LEGEND', description: 'Most votes received', color: '#A855F7' },
  chaosMaster: { key: 'chaos-master', label: 'CHAOS MASTER', description: 'Won 2+ rounds', color: '#F43F5E' },
  bugDestroyer: { key: 'bug-destroyer', label: 'BUG DESTROYER', description: 'Won a round', color: '#22D3EE' },
  deploySurvivor: { key: 'deploy-survivor', label: 'DEPLOY SURVIVOR', description: 'Submitted a meme every round', color: '#A3E635' },
  professionalTroll: { key: 'professional-troll', label: 'PROFESSIONAL TROLL', description: 'Zero votes, zero regrets', color: '#FB923C' },
} satisfies Record<string, Achievement>

export function computeAchievements(players: RoomPlayer[], totalRounds: number): Record<string, Achievement[]> {
  const result: Record<string, Achievement[]> = {}
  const topScore = Math.max(0, ...players.map((p) => p.score))
  const topVotes = Math.max(0, ...players.map((p) => p.votes_received))

  for (const p of players) {
    const list: Achievement[] = []
    if (topScore > 0 && p.score === topScore) list.push(ACHIEVEMENTS.memeLord)
    if (topVotes > 0 && p.votes_received === topVotes) list.push(ACHIEVEMENTS.comedyLegend)
    if (p.rounds_won >= 2) list.push(ACHIEVEMENTS.chaosMaster)
    else if (p.rounds_won === 1) list.push(ACHIEVEMENTS.bugDestroyer)
    if (p.memes_submitted >= totalRounds) list.push(ACHIEVEMENTS.deploySurvivor)
    if (p.memes_submitted > 0 && p.votes_received === 0) list.push(ACHIEVEMENTS.professionalTroll)
    result[p.user_id] = list
  }
  return result
}
