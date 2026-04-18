import { Outlet } from '@tanstack/react-router'

export function KioskLayout() {
  return <div className='min-h-svh bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white'><main className='mx-auto flex min-h-svh w-full max-w-6xl flex-col px-6 py-8'><Outlet /></main></div>
}
