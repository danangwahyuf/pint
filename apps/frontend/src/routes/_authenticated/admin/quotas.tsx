import { createFileRoute } from '@tanstack/react-router'
import { AdminPageLayout } from '@/features/admin/components/admin-page-layout'
import { AdminQuotasPage } from '@/features/admin/quotas'

export const Route = createFileRoute('/_authenticated/admin/quotas')({ component: RouteComponent })

function RouteComponent() {
  return (
    <AdminPageLayout>
      <AdminQuotasPage />
    </AdminPageLayout>
  )
}
