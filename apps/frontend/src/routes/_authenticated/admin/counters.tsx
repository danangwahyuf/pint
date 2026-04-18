import { createFileRoute } from '@tanstack/react-router'
import { AdminPageLayout } from '@/features/admin/components/admin-page-layout'
import { AdminCountersPage } from '@/features/admin/counters'

export const Route = createFileRoute('/_authenticated/admin/counters')({ component: RouteComponent })
function RouteComponent() { return <AdminPageLayout><AdminCountersPage /></AdminPageLayout> }

