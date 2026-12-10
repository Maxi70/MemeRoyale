import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { Ghost } from 'lucide-react'
import { FullScreenMessage } from './components/common/FullScreenMessage'
import { AuthProvider } from './components/layout/AuthProvider'
import { RequireAuth } from './components/layout/RequireAuth'
import { SetupRequired } from './components/layout/SetupRequired'
import { isSupabaseConfigured } from './lib/supabase'
import { HomePage } from './pages/HomePage'
import { RoomPage } from './pages/RoomPage'
import { ScreenPage } from './pages/ScreenPage'

function NotFound() {
  return (
    <FullScreenMessage
      icon={<Ghost size={44} className="text-violet" />}
      title="404: meme not found"
      actions={
        <Link to="/" className="btn-primary">
          Back home
        </Link>
      }
    >
      This page was deployed on a Friday afternoon.
    </FullScreenMessage>
  )
}

export default function App() {
  if (!isSupabaseConfigured) return <SetupRequired />

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/join/:code" element={<HomePage />} />
          <Route
            path="/room/:code"
            element={
              <RequireAuth>
                <RoomPage />
              </RequireAuth>
            }
          />
          <Route
            path="/room/:code/screen"
            element={
              <RequireAuth>
                <ScreenPage />
              </RequireAuth>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
      <Toaster
        theme="dark"
        position="top-center"
        richColors
        toastOptions={{
          style: { background: '#1c1930', border: '1px solid #2e2850', color: '#f8fafc', fontWeight: 600 },
        }}
      />
    </AuthProvider>
  )
}
