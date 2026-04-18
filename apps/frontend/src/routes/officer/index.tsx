import { createFileRoute } from '@tanstack/react-router'
import { OfficerHomePage } from '@/features/officer'

export const Route = createFileRoute('/officer/')({
  component: OfficerHomePage,
})

