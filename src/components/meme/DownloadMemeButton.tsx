import { useState } from 'react'
import { Download } from 'lucide-react'
import { toast } from 'sonner'
import { downloadMeme } from '../../lib/memeExport'
import { cn } from '../../lib/utils'
import type { MemeContent } from '../../types/game'
import { Spinner } from '../common/Spinner'

export function DownloadMemeButton({ meme, className, label = 'PNG' }: { meme: MemeContent; className?: string; label?: string }) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      className={cn('btn-ghost px-3 py-2 text-xs', className)}
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        try {
          await downloadMeme(meme)
        } catch (err) {
          toast.error(err instanceof Error ? err.message : 'Download failed')
        } finally {
          setBusy(false)
        }
      }}
      title="Download meme as PNG"
    >
      {busy ? <Spinner size={14} /> : <Download size={14} />}
      {label}
    </button>
  )
}
