import { createFileRoute } from '@tanstack/react-router'
import { OfficerWaitingPage } from '@/features/officer/waiting'

export const Route = createFileRoute('/officer/waiting')({
  component: OfficerWaitingPage,
})
