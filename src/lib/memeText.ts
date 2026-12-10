/** Caption size as a fraction of the meme width (shared by DOM preview and PNG export). */
export function captionScale(text: string): number {
  const len = text.trim().length
  if (len <= 12) return 0.115
  if (len <= 24) return 0.095
  if (len <= 40) return 0.08
  if (len <= 60) return 0.068
  if (len <= 80) return 0.06
  return 0.054
}
