import { supabase } from '../lib/supabase'

export class GameError extends Error {
  readonly hint: string | undefined
  constructor(message: string, hint?: string) {
    super(message)
    this.name = 'GameError'
    this.hint = hint
  }
}

interface PgErrorLike {
  message?: string
  hint?: string | null
  code?: string
  details?: string | null
}

export function toGameError(err: unknown): GameError {
  if (err instanceof GameError) return err
  const e = (err ?? {}) as PgErrorLike
  const message = e.message ?? String(err)

  if (e.code === 'PGRST202' || /could not find the function/i.test(message)) {
    return new GameError(
      'The database is not set up yet. Run supabase/migrations/001_initial_schema.sql in the Supabase SQL Editor.',
      'NOT_MIGRATED',
    )
  }
  if (e.code === '42P01' || /relation .* does not exist/i.test(message)) {
    return new GameError('Missing tables. Run the SQL migration first.', 'NOT_MIGRATED')
  }
  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    return new GameError('Cannot reach the server. Check your connection and try again.', 'NETWORK')
  }
  if (/jwt|not authenticated/i.test(message) && !e.hint) {
    return new GameError('Your session expired. Refresh the page.', 'NOT_AUTHENTICATED')
  }
  return new GameError(message, e.hint ?? undefined)
}

/** Calls a Postgres function and throws a friendly GameError on failure. */
export async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  try {
    const { data, error } = await supabase.rpc(fn, args)
    if (error) throw toGameError(error)
    return data as T
  } catch (err) {
    throw toGameError(err)
  }
}
