import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchServices } from '@/lib/api/services'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type ServiceSelectProps = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  activeOnly?: boolean
  queueModes?: string[]
  serviceIds?: number[]
  allowEmpty?: boolean
  emptyLabel?: string
}

export function ServiceSelect({
  value,
  onChange,
  placeholder = 'Pilih layanan',
  activeOnly = true,
  queueModes,
  serviceIds,
  allowEmpty = false,
  emptyLabel = 'Semua layanan',
}: ServiceSelectProps) {
  const servicesQuery = useQuery({ queryKey: ['services', 'lookup'], queryFn: fetchServices })

  const services = useMemo(() => {
    return (servicesQuery.data ?? []).filter((service) => {
      if (activeOnly && service.status !== 'ACTIVE') return false
      if (queueModes && queueModes.length > 0 && !queueModes.includes(service.queue_mode)) return false
      if (serviceIds && serviceIds.length > 0 && !serviceIds.includes(service.id)) return false
      return true
    })
  }, [activeOnly, queueModes, serviceIds, servicesQuery.data])

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue placeholder={servicesQuery.isLoading ? 'Memuat layanan...' : placeholder} />
      </SelectTrigger>
      <SelectContent>
        {allowEmpty ? <SelectItem value='__empty__'>{emptyLabel}</SelectItem> : null}
        {services.map((service) => (
          <SelectItem key={service.id} value={String(service.id)}>
            {service.name} ({service.code})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
