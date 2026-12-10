import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { TOASTS } from '../data/messages'
import { pick } from '../lib/utils'
import type { GameState } from './useGame'

/** Funny notifications when the game state changes. */
export function usePhaseToasts(game: GameState) {
  const { room, players, userId, currentRound } = game
  const prevPhase = useRef(room.phase)
  const prevPlayerIds = useRef(new Set(players.map((p) => p.id)))
  const prevSubmissions = useRef(currentRound?.submissions_count ?? 0)

  useEffect(() => {
    if (prevPhase.current === room.phase) return
    prevPhase.current = room.phase
    if (room.phase === 'voting') toast(pick(TOASTS.votingOpen), { icon: '🗳️' })
    if (room.phase === 'creating') toast(`Round ${room.current_round}. Fight!`, { icon: '⚔️' })
    if (room.phase === 'lobby') toast('Rematch! Back to the lobby.', { icon: '🔁' })
  }, [room.phase, room.current_round])

  useEffect(() => {
    const known = prevPlayerIds.current
    for (const p of players) {
      if (!known.has(p.id) && p.user_id !== userId && room.phase === 'lobby') {
        toast(`${p.nickname} entered the arena`, { icon: '🎮' })
      }
    }
    prevPlayerIds.current = new Set(players.map((p) => p.id))
  }, [players, userId, room.phase])

  const submissions = currentRound?.submissions_count ?? 0
  useEffect(() => {
    if (submissions > prevSubmissions.current && room.phase === 'creating' && Math.random() < 0.35) {
      toast(pick(TOASTS.othersCooking), { icon: '👀', duration: 2000 })
    }
    prevSubmissions.current = submissions
  }, [submissions, room.phase])
}
