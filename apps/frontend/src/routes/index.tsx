import { createFileRoute, redirect } from '@tanstack/react-router'
import { getDefaultRouteForRole, getSessionSnapshot } from '@/stores/session-store'

export const Route = createFileRoute('/')({
  beforeLoad: () => {
    const session = getSessionSnapshot()
    throw redirect({ to: session.isAuthenticated ? getDefaultRouteForRole(session.role) : '/login' })
  },
})
