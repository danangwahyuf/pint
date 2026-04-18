import { createFileRoute } from '@tanstack/react-router'
import { KioskHomePage } from '@/features/kiosk'

export const Route = createFileRoute('/kiosk/')({ component: KioskHomePage })
