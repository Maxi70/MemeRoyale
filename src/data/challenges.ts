// The authoritative challenge list lives in Postgres (table public.challenges,
// seeded by the migration) so the server picks each round's prompt.
// These are used on the landing page to show what the game is about.
export const SAMPLE_CHALLENGES = [
  'When you deploy on Friday afternoon.',
  'When you ask AI to fix one bug and it creates 15 more.',
  'When it works on localhost but refuses to work anywhere else.',
  'When your manager asks how long a tiny feature will take.',
  'When you run an UPDATE without a WHERE clause.',
  'When the server goes down during the live demo.',
]

export const LANDING_MEMES = [
  { template_key: 'server-fire', top_caption: 'Me: deploys on Friday', bottom_caption: 'Prod at 5:01 PM' },
  { template_key: 'tiny-bug-chaos', top_caption: 'A missing semicolon', bottom_caption: 'The entire company' },
  { template_key: 'unexpected-win', top_caption: 'Code works first try', bottom_caption: 'Suspicious but thrilled' },
  { template_key: 'coffee-overload', top_caption: 'Hour 5 of debugging', bottom_caption: 'Coffee #9' },
  { template_key: 'confused-error', top_caption: 'Expected: success', bottom_caption: 'Received: success. Failed.' },
  { template_key: 'task-mountain', top_caption: '"Just a small change"', bottom_caption: 'The small change:' },
  { template_key: 'panic-dev', top_caption: 'rm -rf ./', bottom_caption: 'Wait, which folder?' },
  { template_key: 'mystery-warning', top_caption: 'The AI-generated code', bottom_caption: 'Me reading it' },
]
