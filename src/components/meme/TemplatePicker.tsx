import { Check } from 'lucide-react'
import { MEME_TEMPLATES } from '../../data/templates'
import { cn } from '../../lib/utils'

interface Props {
  value: string
  onChange: (key: string) => void
  disabled?: boolean
}

export function TemplatePicker({ value, onChange, disabled }: Props) {
  return (
    <div className="-mx-1 flex snap-x gap-2.5 overflow-x-auto px-1 pb-2 scrollbar-none sm:grid sm:grid-cols-4 sm:overflow-visible">
      {MEME_TEMPLATES.map((t) => {
        const active = t.key === value
        return (
          <button
            key={t.key}
            type="button"
            disabled={disabled}
            onClick={() => onChange(t.key)}
            aria-pressed={active}
            className={cn(
              'group relative w-24 shrink-0 snap-start overflow-hidden rounded-xl border-2 text-left transition sm:w-auto',
              active
                ? 'border-cyan shadow-[0_0_20px_-4px_rgb(34_211_238/0.8)]'
                : 'border-transparent opacity-80 hover:border-primary/60 hover:opacity-100',
            )}
          >
            <img src={t.file} alt="" className="aspect-square w-full object-cover" loading="lazy" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-1.5 pt-4 pb-1 text-[10px] leading-tight font-bold">
              {t.name}
            </span>
            {active && (
              <span className="absolute top-1 right-1 rounded-full bg-cyan p-0.5 text-bg">
                <Check size={12} strokeWidth={3} />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
