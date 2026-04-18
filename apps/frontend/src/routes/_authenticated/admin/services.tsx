import { createFileRoute } from '@tanstack/react-router'
import { AdminPageLayout } from '@/features/admin/components/admin-page-layout'
import { AdminServicesPage } from '@/features/admin/services'

export const Route = createFileRoute('/_authenticated/admin/services')({ component: RouteComponent })
function RouteComponent() { return <AdminPageLayout><AdminServicesPage /></AdminPageLayout> }

