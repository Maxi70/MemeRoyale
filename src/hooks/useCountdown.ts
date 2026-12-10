import { useEffect, useState } from 'react'
import { msUntil } from '../lib/time'

/** Countdown to a server-side deadline (corrected for clock skew). */
export function useCountdown(deadline: string | null | undefined, tickMs = 250) {
  const [now, setNow] = useState(0)

  useEffect(() => {
    if (!deadline) return
    const id = window.setInterval(() => setNow((n) => n + 1), tickMs)
    return () => window.clearInterval(id)
  }, [deadline, tickMs])

  void now // re-render trigger
  const ms = msUntil(deadline)
  return {
    ms,
    seconds: deadline ? Math.max(0, Math.ceil(ms / 1000)) : 0,
    expired: Boolean(deadline) && ms <= 0,
  }
}
