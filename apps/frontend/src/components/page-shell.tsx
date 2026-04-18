import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

type PageShellProps = {
  title: string
  description: string
  actions?: ReactNode
  children: ReactNode
  className?: string
}

export function PageShell({ title, description, actions, children, className }: PageShellProps) {
  return (
    <div className={cn('flex flex-1 flex-col gap-6 p-4 md:p-6', className)}>
      <div className='flex flex-col gap-4 md:flex-row md:items-start md:justify-between'>
        <div className='space-y-1'>
          <h1 className='text-2xl font-semibold tracking-tight'>{title}</h1>
          <p className='max-w-3xl text-sm text-muted-foreground'>{description}</p>
        </div>
        {actions ? <div className='flex items-center gap-2'>{actions}</div> : null}
      </div>
      {children}
    </div>
  )
}
