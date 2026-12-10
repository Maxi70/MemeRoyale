import { createContext, useContext } from 'react'
import type { GameState } from './useGame'

export const RoomContext = createContext<GameState | null>(null)

export function useGameState(): GameState {
  const ctx = useContext(RoomContext)
  if (!ctx) throw new Error('useGameState must be used inside a room')
  return ctx
}
