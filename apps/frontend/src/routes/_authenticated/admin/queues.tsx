import { createFileRoute } from '@tanstack/react-router'
import { AdminPageLayout } from '@/features/admin/components/admin-page-layout'
import { AdminQueuesPage } from '@/features/admin/queues'

export const Route = createFileRoute('/_authenticated/admin/queues')({ component: RouteComponent })

function RouteComponent() {
  return (
    <AdminPageLayout>
      <AdminQueuesPage />
    </AdminPageLayout>
  )
}
