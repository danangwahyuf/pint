import { createFileRoute } from '@tanstack/react-router'
import { KioskLayout } from '@/components/layout/kiosk-layout'

export const Route = createFileRoute('/kiosk')({ component: KioskLayout })
