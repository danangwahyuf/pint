import { createFileRoute } from '@tanstack/react-router'
import { AdminPageLayout } from '@/features/admin/components/admin-page-layout'
import { AdminDashboardPage } from '@/features/admin/dashboard'

export const Route = createFileRoute('/_authenticated/admin/dashboard')({ component: RouteComponent })

function RouteComponent() {
  return <AdminPageLayout><AdminDashboardPage /></AdminPageLayout>
}

