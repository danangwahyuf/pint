import { Outlet } from '@tanstack/react-router'

export function PublicLayout() {
  return <div className='min-h-svh bg-background'><main className='mx-auto flex min-h-svh w-full max-w-5xl flex-col px-4 py-8 md:px-6'><Outlet /></main></div>
}
