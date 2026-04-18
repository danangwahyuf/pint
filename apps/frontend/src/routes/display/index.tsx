import { createFileRoute } from '@tanstack/react-router'
import { DisplayMonitorPage } from '@/features/display'

export const Route = createFileRoute('/display/')({ component: DisplayMonitorPage })
