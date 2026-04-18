import { createFileRoute } from '@tanstack/react-router'
import { OfficerSearchPage } from '@/features/officer/search'

export const Route = createFileRoute('/officer/search')({
  component: OfficerSearchPage,
})
