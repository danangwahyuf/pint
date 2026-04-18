import { createFileRoute, redirect } from '@tanstack/react-router'
import { AdminPageLayout } from '@/features/admin/components/admin-page-layout'
import { AdminTenantsPage } from '@/features/admin/tenants'
import { canAccessTenantRegistry, getSessionSnapshot } from '@/stores/session-store'

export const Route = createFileRoute('/_authenticated/admin/tenants')({
  beforeLoad: () => {
    const session = getSessionSnapshot()

    if (!session.isAuthenticated || !canAccessTenantRegistry(session.role)) {
      throw redirect({ to: '/admin/dashboard' })
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  return (
    <AdminPageLayout>
      <AdminTenantsPage />
    </AdminPageLayout>
  )
}
