import { Outlet } from '@tanstack/react-router'
import { Badge } from '@/components/ui/badge'
import { PanelTop, WavesLadder } from 'lucide-react'

export function OperationsLayout() {
  return (
    <div className='min-h-svh bg-muted/30'>
      <div className='border-b bg-background/95 backdrop-blur'>
        <div className='mx-auto flex max-w-7xl items-center justify-between px-4 py-4 md:px-6'>
          <div>
            <p className='text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground'>Area Petugas</p>
            <h1 className='flex items-center gap-2 text-lg font-semibold'><WavesLadder className='size-5 text-primary' />Panel Petugas Antrean</h1>
          </div>
          <Badge variant='outline' className='gap-2 rounded-full px-3 py-1'><PanelTop className='size-3.5' />Operasional Antrean</Badge>
        </div>
      </div>
      <main className='mx-auto flex min-h-[calc(100svh-73px)] w-full max-w-7xl flex-col px-4 py-6 md:px-6'><Outlet /></main>
    </div>
  )
}

