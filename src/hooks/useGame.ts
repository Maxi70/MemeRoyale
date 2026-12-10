import { useEffect, useMemo, useRef } from 'react'
import { msUntil } from '../lib/time'
import { finishRound, startVoting } from '../services/gameService'
import type { Meme, Room, RoomPlayer, Round } from '../types/database'
import type { UseRoomResult } from './useRoom'

/** With 2+ memes everyone can vote; with a single meme its author cannot. */
export function eligibleVoters(round: Round, playerCount: number): number {
  if (round.submissions_count >= 2) return playerCount
  if (round.submissions_count === 1) return Math.max(0, playerCount - 1)
  return 0
}

export interface GameState {
  userId: string
  room: Room
  players: RoomPlayer[]
  rounds: Round[]
  currentRound: Round | null
  me: RoomPlayer | null
  host: RoomPlayer | null
  isHost: boolean
  myMeme: Meme | null
  myVoteMemeId: string | null
  eligible: number
  connection: UseRoomResult['connection']
  online: UseRoomResult['online']
  reload: UseRoomResult['reload']
  applyMyMeme: UseRoomResult['applyMyMeme']
  applyMyVote: UseRoomResult['applyMyVote']
  applyRoom: UseRoomResult['applyRoom']
  applyRound: UseRoomResult['applyRound']
}

export function useGame(roomState: UseRoomResult, userId: string): GameState | null {
  const { snapshot, connection, online, reload, applyMyMeme, applyMyVote, applyRoom, applyRound } = roomState

  return useMemo(() => {
    if (!snapshot) return null
    const { room, players, rounds, myMemes, myVotes } = snapshot
    const currentRound = rounds.find((r) => r.round_number === room.current_round) ?? null
    return {
      userId,
      room,
      players,
      rounds,
      currentRound,
      me: players.find((p) => p.user_id === userId) ?? null,
      host: players.find((p) => p.user_id === room.host_user_id) ?? null,
      isHost: room.host_user_id === userId,
      myMeme: currentRound ? (myMemes[currentRound.id] ?? null) : null,
      myVoteMemeId: currentRound ? (myVotes[currentRound.id] ?? null) : null,
      eligible: currentRound ? eligibleVoters(currentRound, players.length) : 0,
      connection,
      online,
      reload,
      applyMyMeme,
      applyMyVote,
      applyRoom,
      applyRound,
    }
  }, [snapshot, userId, connection, online, reload, applyMyMeme, applyMyVote, applyRoom, applyRound])
}

/**
 * Moves the game forward when a deadline passes (or everyone is done).
 * The host's browser drives it; if the host disappears, any other player
 * takes over a few seconds after the deadline. The database validates
 * every transition and makes duplicates harmless (idempotent + row locks).
 */
export function useAutoAdvance(game: GameState | null) {
  const attempts = useRef<Record<string, number>>({})
  const allInSince = useRef<Record<string, number>>({})

  const room = game?.room
  const round = game?.currentRound
  const isHost = game?.isHost ?? false
  const playerCount = game?.players.length ?? 0
  const applyRound = game?.applyRound

  useEffect(() => {
    if (!room || !round || !applyRound) return
    if (room.phase !== 'creating' && room.phase !== 'voting') return
    if (round.phase !== room.phase) return

    const phase = room.phase
    const key = `${round.id}:${phase}`
    // Non-hosts wait a bit longer, with jitter, so they don't stampede.
    const fallbackDelay = 5000 + Math.floor(Math.random() * 3000)

    const tick = () => {
      const left = msUntil(round.deadline)
      const everyoneDone =
        phase === 'creating'
          ? playerCount > 0 && round.submissions_count >= playerCount
          : eligibleVoters(round, playerCount) > 0 && round.votes_count >= eligibleVoters(round, playerCount)

      if (everyoneDone && !allInSince.current[key]) allInSince.current[key] = Date.now()
      const doneLongEnough = everyoneDone && Date.now() - (allInSince.current[key] ?? Date.now()) >= 1500

      const should = isHost ? left <= -800 || doneLongEnough : left <= -fallbackDelay
      if (!should) return

      const last = attempts.current[key] ?? 0
      if (Date.now() - last < 4000) return
      attempts.current[key] = Date.now()

      const action = phase === 'creating' ? startVoting(round.id) : finishRound(round.id)
      action.then(applyRound).catch(() => {
        // Another client already advanced, or we are not allowed yet: the
        // next tick / Realtime event will sort it out.
      })
    }

    tick()
    const id = window.setInterval(tick, 500)
    return () => window.clearInterval(id)
  }, [room, round, isHost, playerCount, applyRound])
}
