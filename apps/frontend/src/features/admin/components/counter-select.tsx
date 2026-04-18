import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchCounters } from '@/lib/api/counters'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type CounterSelectProps = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  activeOnly?: boolean
  serviceId?: number | null
  allowEmpty?: boolean
  emptyLabel?: string
}

export function CounterSelect({
  value,
  onChange,
  placeholder = 'Pilih loket',
  activeOnly = true,
  serviceId,
  allowEmpty = false,
  emptyLabel = 'Tanpa loket tertentu',
}: CounterSelectProps) {
  const countersQuery = useQuery({ queryKey: ['counters', 'lookup'], queryFn: fetchCounters })

  const counters = useMemo(() => {
    return (countersQuery.data ?? []).filter((counter) => {
      if (!activeOnly) return true
      if (counter.status !== 'ACTIVE' || !counter.is_active_for_calling) return false
      if (serviceId == null) return true
      return (counter.service_ids ?? []).includes(serviceId)
    })
  }, [activeOnly, countersQuery.data, serviceId])

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue placeholder={countersQuery.isLoading ? 'Memuat loket...' : placeholder} />
      </SelectTrigger>
      <SelectContent>
        {allowEmpty ? <SelectItem value='__empty__'>{emptyLabel}</SelectItem> : null}
        {counters.map((counter) => (
          <SelectItem key={counter.id} value={String(counter.id)}>
            {counter.name} ({counter.code})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
