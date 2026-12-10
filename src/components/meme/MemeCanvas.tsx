import { templateFile, TEMPLATE_BY_KEY } from '../../data/templates'
import { captionScale } from '../../lib/memeText'
import { cn } from '../../lib/utils'
import type { MemeContent } from '../../types/game'

interface MemeCanvasProps {
  meme: MemeContent
  className?: string
  placeholder?: boolean
}

/**
 * Renders a meme the same way for everyone: local SVG background + captions.
 * Font size uses container query units, so it scales with the card width.
 */
export function MemeCanvas({ meme, className, placeholder }: MemeCanvasProps) {
  const top = meme.top_caption.trim()
  const bottom = meme.bottom_caption.trim()
  const name = TEMPLATE_BY_KEY[meme.template_key]?.name ?? 'Meme'

  return (
    <div
      className={cn('@container relative aspect-square w-full overflow-hidden rounded-xl bg-bg2', className)}
      role="img"
      aria-label={`${name} meme: ${top} ${bottom}`.trim()}
    >
      <img
        src={templateFile(meme.template_key)}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover select-none"
      />
      <div className="absolute inset-x-[3%] top-[3%]">
        {top ? (
          <p className="meme-text" style={{ fontSize: `${captionScale(top) * 100}cqw` }}>
            {top}
          </p>
        ) : (
          placeholder && <p className="meme-text opacity-35" style={{ fontSize: '8cqw' }}>Top text</p>
        )}
      </div>
      <div className="absolute inset-x-[3%] bottom-[3%]">
        {bottom ? (
          <p className="meme-text" style={{ fontSize: `${captionScale(bottom) * 100}cqw` }}>
            {bottom}
          </p>
        ) : (
          placeholder && <p className="meme-text opacity-35" style={{ fontSize: '8cqw' }}>Bottom text</p>
        )}
      </div>
    </div>
  )
}
