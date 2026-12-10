import type { MemeTemplate } from '../types/game'

// Keys must match the CHECK constraint in the SQL migration.
export const MEME_TEMPLATES: MemeTemplate[] = [
  { key: 'panic-dev', name: 'Pure Panic', file: '/meme-templates/panic-dev.svg', vibe: 'Something broke' },
  { key: 'coffee-overload', name: '4AM Coffee', file: '/meme-templates/coffee-overload.svg', vibe: 'Exhausted' },
  { key: 'confused-error', name: 'Confused Error', file: '/meme-templates/confused-error.svg', vibe: 'Huh?' },
  { key: 'tiny-bug-chaos', name: 'Tiny Bug, Huge Chaos', file: '/meme-templates/tiny-bug-chaos.svg', vibe: 'Escalation' },
  { key: 'server-fire', name: 'Prod Is On Fire', file: '/meme-templates/server-fire.svg', vibe: 'Disaster' },
  { key: 'unexpected-win', name: 'It Actually Worked', file: '/meme-templates/unexpected-win.svg', vibe: 'Victory' },
  { key: 'task-mountain', name: 'Backlog Mountain', file: '/meme-templates/task-mountain.svg', vibe: 'Overwhelmed' },
  { key: 'mystery-warning', name: 'Mystery Warning', file: '/meme-templates/mystery-warning.svg', vibe: 'Ominous' },
]

export const TEMPLATE_BY_KEY: Record<string, MemeTemplate> = Object.fromEntries(
  MEME_TEMPLATES.map((t) => [t.key, t]),
)

export function templateFile(key: string): string {
  return TEMPLATE_BY_KEY[key]?.file ?? MEME_TEMPLATES[0].file
}
