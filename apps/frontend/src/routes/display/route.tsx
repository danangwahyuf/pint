import { createFileRoute } from '@tanstack/react-router'
import { DisplayLayout } from '@/components/layout/display-layout'

export const Route = createFileRoute('/display')({ component: DisplayLayout })
