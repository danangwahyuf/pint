import { createFileRoute } from '@tanstack/react-router'
import { AdminPageLayout } from '@/features/admin/components/admin-page-layout'
import { AdminLocationsPage } from '@/features/admin/locations'

export const Route = createFileRoute('/_authenticated/admin/locations')({ component: RouteComponent })
function RouteComponent() { return <AdminPageLayout><AdminLocationsPage /></AdminPageLayout> }