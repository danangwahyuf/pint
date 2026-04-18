import { createFileRoute } from '@tanstack/react-router'
import { OfficerHistoryPage } from '@/features/officer/history'

export const Route = createFileRoute('/officer/history')({
  component: OfficerHistoryPage,
})
