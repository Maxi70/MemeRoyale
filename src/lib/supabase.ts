import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** False when .env.local is missing: the app shows a setup screen instead of crashing. */
export const isSupabaseConfigured = Boolean(url && key && !url.includes('your-project-ref'))

export const supabase = createClient(url || 'https://placeholder.supabase.co', key || 'placeholder-key', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storageKey: 'meme-royale-auth',
  },
  realtime: {
    params: { eventsPerSecond: 20 },
  },
})
