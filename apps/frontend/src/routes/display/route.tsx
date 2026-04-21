import { createFileRoute, redirect } from '@tanstack/react-router'
import { DisplayLayout } from '@/components/layout/display-layout'
import { canAccessDisplayOperations, getSessionSnapshot } from '@/stores/session-store'

export const Route = createFileRoute('/display')({
  beforeLoad: () => {
    const session = getSessionSnapshot()

    if (!session.isAuthenticated || !canAccessDisplayOperations(session.role)) {
      throw redirect({ to: '/login' })
    }
  },
  component: DisplayLayout,
})
