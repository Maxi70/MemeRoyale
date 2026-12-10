import confetti from 'canvas-confetti'

const COLORS = ['#8B5CF6', '#A855F7', '#22D3EE', '#A3E635', '#FACC15', '#F8FAFC']

export function burst(): void {
  confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 }, colors: COLORS, disableForReducedMotion: true })
}

export function celebrate(durationMs = 2500): void {
  const end = Date.now() + durationMs
  const frame = () => {
    confetti({ particleCount: 4, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors: COLORS, disableForReducedMotion: true })
    confetti({ particleCount: 4, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors: COLORS, disableForReducedMotion: true })
    if (Date.now() < end) requestAnimationFrame(frame)
  }
  burst()
  frame()
}
