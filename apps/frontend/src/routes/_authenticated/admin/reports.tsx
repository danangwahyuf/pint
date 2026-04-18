import { createFileRoute } from '@tanstack/react-router'
import { AdminPageLayout } from '@/features/admin/components/admin-page-layout'
import { AdminReportsPage } from '@/features/admin/reports'

export const Route = createFileRoute('/_authenticated/admin/reports')({ component: RouteComponent })

function RouteComponent() {
  return (
    <AdminPageLayout>
      <AdminReportsPage />
    </AdminPageLayout>
  )
}
