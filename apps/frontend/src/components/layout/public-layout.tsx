import { Outlet } from '@tanstack/react-router'

export function PublicLayout() {
  return <div className='min-h-svh bg-background'><main className='mx-auto flex min-h-svh w-full max-w-5xl flex-col px-2 pt-0 pb-2 sm:px-3 sm:pt-1 sm:pb-3 md:px-4'><Outlet /></main></div>
}
