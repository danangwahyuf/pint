import { createFileRoute, redirect } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'
import { canAccessAdmin, getSessionSnapshot } from '@/stores/session-store'

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: () => {
    const session = getSessionSnapshot()

    if (!session.isAuthenticated || !canAccessAdmin(session.role)) {
      throw redirect({ to: '/login' })
    }
  },
  component: AuthenticatedLayout,
})
