import { createFileRoute } from '@tanstack/react-router'
import { PublicBookingPage } from '@/features/public-booking'

export const Route = createFileRoute('/public/booking')({ component: PublicBookingPage })
