import { Crown } from 'lucide-react'
import { cn } from '../../lib/utils'

export function Logo({ size = 'md', className }: { size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string }) {
  const text = { sm: 'text-xl', md: 'text-2xl', lg: 'text-5xl sm:text-6xl', xl: 'text-6xl sm:text-8xl' }[size]
  const icon = { sm: 18, md: 22, lg: 40, xl: 56 }[size]
  return (
    <div className={cn('inline-flex items-center gap-2 select-none', className)}>
      <span className="relative inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-primary to-violet p-1.5 shadow-[0_0_24px_-4px_rgb(168_85_247/0.9)]">
        <Crown size={icon} className="text-gold drop-shadow" strokeWidth={2.5} />
      </span>
      <span className={cn('display leading-none', text)}>
        <span className="text-ink">MEME</span> <span className="gradient-text">ROYALE</span>
      </span>
    </div>
  )
}
