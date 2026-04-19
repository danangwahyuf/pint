import { createFileRoute } from '@tanstack/react-router'
import { AdminPageLayout } from '@/features/admin/components/admin-page-layout'
import { AdminPublicSitePage } from '@/features/admin/public-site'

export const Route = createFileRoute('/_authenticated/admin/public-site')({ component: RouteComponent })

function RouteComponent() {
  return (
    <AdminPageLayout>
      <AdminPublicSitePage />
    </AdminPageLayout>
  )
}
