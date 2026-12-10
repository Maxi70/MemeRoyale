import type { ReactNode } from 'react'
import { Logo } from './Logo'

interface Props {
  icon?: ReactNode
  title: string
  children?: ReactNode
  actions?: ReactNode
}

export function FullScreenMessage({ icon, title, children, actions }: Props) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-10">
      <Logo size="sm" className="mb-10 opacity-80" />
      <div className="card w-full max-w-md animate-rise p-7 text-center">
        {icon && <div className="mb-4 flex justify-center">{icon}</div>}
        <h1 className="display mb-3 text-3xl">{title}</h1>
        {children && <div className="text-sm leading-relaxed text-muted">{children}</div>}
        {actions && <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">{actions}</div>}
      </div>
    </div>
  )
}
