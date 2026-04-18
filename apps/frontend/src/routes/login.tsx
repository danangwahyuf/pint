import { createFileRoute, redirect } from '@tanstack/react-router'
import { LoginPage } from '@/features/auth/login'
import { getDefaultRouteForRole, getSessionSnapshot } from '@/stores/session-store'

export const Route = createFileRoute('/login')({
  beforeLoad: () => {
    const session = getSessionSnapshot()

    if (session.isAuthenticated) {
      throw redirect({ to: getDefaultRouteForRole(session.role) })
    }
  },
  component: LoginPage,
})
