export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

export function normalizeCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
}

/** Deterministic hash → used for a stable per-player shuffle of the voting cards. */
function hash(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function seededShuffle<T extends { id: string }>(items: T[], seed: string): T[] {
  return [...items].sort((a, b) => hash(seed + a.id) - hash(seed + b.id))
}

export function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]
}

/** Competition ranking: equal values share a place (1, 1, 3). */
export function rankBy<T>(items: T[], value: (item: T) => number): Array<T & { rank: number }> {
  const sorted = [...items].sort((a, b) => value(b) - value(a))
  let lastValue: number | null = null
  let lastRank = 0
  return sorted.map((item, index) => {
    const v = value(item)
    const rank = v === lastValue ? lastRank : index + 1
    lastValue = v
    lastRank = rank
    return { ...item, rank }
  })
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

export function joinUrl(code: string): string {
  return `${window.location.origin}/join/${code}`
}
