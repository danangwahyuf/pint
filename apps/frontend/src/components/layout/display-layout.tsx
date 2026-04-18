import { Outlet } from '@tanstack/react-router'

export function DisplayLayout() {
  return <div className='min-h-svh bg-zinc-950 text-zinc-50'><main className='mx-auto flex min-h-svh w-full max-w-7xl flex-col px-6 py-6'><Outlet /></main></div>
}
