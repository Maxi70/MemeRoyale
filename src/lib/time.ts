import { supabase } from './supabase'

/**
 * Countdowns use deadlines stored in Postgres. Browsers' clocks drift, so we
 * measure the offset against the database clock once and apply it everywhere.
 */
let offsetMs = 0

export function serverNow(): number {
  return Date.now() + offsetMs
}

export async function syncServerClock(): Promise<void> {
  try {
    const t0 = Date.now()
    const { data, error } = await supabase.rpc('server_now')
    const t1 = Date.now()
    if (error || !data) return
    const server = new Date(data as string).getTime()
    offsetMs = server - (t0 + t1) / 2
  } catch {
    // keep local clock
  }
}

export function msUntil(deadline: string | null | undefined): number {
  if (!deadline) return 0
  return new Date(deadline).getTime() - serverNow()
}
