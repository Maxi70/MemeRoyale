import { Settings } from 'lucide-react'
import { FullScreenMessage } from '../common/FullScreenMessage'

export function SetupRequired() {
  return (
    <FullScreenMessage icon={<Settings size={40} className="text-cyan" />} title="Connect Supabase">
      <p className="mb-4">
        MEME ROYALE needs your Supabase project credentials. Create a <code className="text-ink">.env.local</code> file
        in the project root with:
      </p>
      <pre className="mb-4 overflow-x-auto rounded-lg bg-bg2 p-3 text-left text-xs text-lime">
        {`VITE_SUPABASE_URL=https://xxxx.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...`}
      </pre>
      <p>Then restart the dev server. See README.md for the full setup.</p>
    </FullScreenMessage>
  )
}
