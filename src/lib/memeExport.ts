import { templateFile } from '../data/templates'
import type { MemeContent } from '../types/game'
import { captionScale } from './memeText'

const SIZE = 1080

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not load the meme template.'))
    img.src = src
  })
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate
      continue
    }
    if (line) lines.push(line)
    // Break words that are longer than a whole line.
    let rest = word
    while (ctx.measureText(rest).width > maxWidth && rest.length > 1) {
      let cut = rest.length - 1
      while (cut > 1 && ctx.measureText(rest.slice(0, cut)).width > maxWidth) cut--
      lines.push(rest.slice(0, cut))
      rest = rest.slice(cut)
    }
    line = rest
  }
  if (line) lines.push(line)
  return lines
}

function drawCaption(ctx: CanvasRenderingContext2D, raw: string, position: 'top' | 'bottom') {
  const text = raw.trim().toUpperCase()
  if (!text) return
  const fontSize = Math.round(SIZE * captionScale(text))
  ctx.font = `${fontSize}px Anton, Impact, sans-serif`
  ctx.textAlign = 'center'
  ctx.lineJoin = 'round'
  ctx.miterLimit = 2
  const lines = wrap(ctx, text, SIZE * 0.92)
  const lineHeight = fontSize * 1.08
  const pad = SIZE * 0.035
  const startY =
    position === 'top' ? pad + fontSize : SIZE - pad - (lines.length - 1) * lineHeight - fontSize * 0.12

  lines.forEach((line, i) => {
    const y = startY + i * lineHeight
    ctx.lineWidth = fontSize * 0.14
    ctx.strokeStyle = '#000'
    ctx.strokeText(line, SIZE / 2, y)
    ctx.fillStyle = '#fff'
    ctx.fillText(line, SIZE / 2, y)
  })
}

export async function exportMemePng(meme: MemeContent): Promise<Blob> {
  await document.fonts.load(`64px Anton`).catch(() => undefined)
  const img = await loadImage(templateFile(meme.template_key))
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not supported in this browser.')
  ctx.drawImage(img, 0, 0, SIZE, SIZE)
  drawCaption(ctx, meme.top_caption, 'top')
  drawCaption(ctx, meme.bottom_caption, 'bottom')
  // tiny watermark
  ctx.font = `600 22px "Space Grotesk Variable", sans-serif`
  ctx.textAlign = 'right'
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.fillText('MEME ROYALE', SIZE - 18, SIZE - 14)

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed.'))), 'image/png'),
  )
}

export async function downloadMeme(meme: MemeContent, filename = 'meme-royale.png'): Promise<void> {
  const blob = await exportMemePng(meme)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
