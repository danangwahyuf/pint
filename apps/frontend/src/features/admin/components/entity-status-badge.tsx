import { Badge } from '@/components/ui/badge'

type EntityStatusBadgeProps = {
  value: string | boolean | null | undefined
}

export function EntityStatusBadge({ value }: EntityStatusBadgeProps) {
  const normalized = String(value ?? 'unknown').toLowerCase()

  if (normalized === 'true' || normalized === 'active' || normalized === 'open') {
    return <Badge className='bg-emerald-600 hover:bg-emerald-600'>{String(value)}</Badge>
  }

  if (normalized === 'false' || normalized === 'inactive' || normalized === 'closed') {
    return <Badge variant='secondary'>{String(value)}</Badge>
  }

  return <Badge variant='outline'>{String(value ?? 'Unknown')}</Badge>
}

