import { Navigate, useParams } from 'react-router-dom'
import { RoomHeader } from '../components/layout/RoomHeader'
import { RoomGate, RoomLoading } from '../components/layout/RoomGate'
import { useGameState } from '../hooks/roomContext'
import { usePhaseToasts } from '../hooks/usePhaseToasts'
import { normalizeCode } from '../lib/utils'
import { GamePage } from './GamePage'
import { LeaderboardPage } from './LeaderboardPage'
import { LobbyPage } from './LobbyPage'
import { ResultsPage } from './ResultsPage'
import { VotingPage } from './VotingPage'

function PhaseView() {
  const game = useGameState()
  usePhaseToasts(game)
  const { room, currentRound } = game

  let view
  if (room.phase === 'lobby') view = <LobbyPage />
  else if (room.phase === 'finished') view = <LeaderboardPage />
  else if (!currentRound) view = <RoomLoading label="Syncing the round…" />
  else if (room.phase === 'creating') view = <GamePage round={currentRound} />
  else if (room.phase === 'voting') view = <VotingPage round={currentRound} />
  else view = <ResultsPage round={currentRound} />

  return (
    <>
      <RoomHeader />
      {/* key → each phase/round mounts fresh with an entrance animation */}
      <main key={`${room.current_round}:${room.phase}`} className="mx-auto max-w-6xl animate-rise px-4 pt-5 pb-28">
        {view}
      </main>
    </>
  )
}

export function RoomPage() {
  const { code: raw = '' } = useParams()
  const code = normalizeCode(raw)
  if (code.length !== 6) return <Navigate to="/" replace />
  return (
    <RoomGate code={code}>
      <PhaseView />
    </RoomGate>
  )
}
