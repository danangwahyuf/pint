import { createFileRoute, redirect } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'
import { canAccessOfficer, getSessionSnapshot } from '@/stores/session-store'

export const Route = createFileRoute('/officer')({
  beforeLoad: () => {
    const session = getSessionSnapshot()

    if (!session.isAuthenticated || !canAccessOfficer(session.role)) {
      throw redirect({ to: '/login' })
    }
  },
  component: AuthenticatedLayout,
})
