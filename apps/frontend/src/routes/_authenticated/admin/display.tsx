import { createFileRoute } from '@tanstack/react-router'
import { AdminPageLayout } from '@/features/admin/components/admin-page-layout'
import { AdminDisplaySettingsPage } from '@/features/admin/display'

export const Route = createFileRoute('/_authenticated/admin/display')({ component: RouteComponent })

function RouteComponent() {
  return (
    <AdminPageLayout>
      <AdminDisplaySettingsPage />
    </AdminPageLayout>
  )
}
