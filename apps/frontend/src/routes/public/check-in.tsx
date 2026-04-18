import { createFileRoute } from '@tanstack/react-router'
import { PublicCheckInPage } from '@/features/public-booking/check-in'

export const Route = createFileRoute('/public/check-in')({ component: PublicCheckInPage })
