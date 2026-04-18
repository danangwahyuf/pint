import { useQuery } from '@tanstack/react-query'
import { fetchLocations } from '@/lib/api/locations'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type LocationSelectProps = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  allowEmpty?: boolean
  emptyLabel?: string
}

export function LocationSelect({
  value,
  onChange,
  placeholder = 'Pilih lokasi',
  allowEmpty = false,
  emptyLabel = 'Semua lokasi',
}: LocationSelectProps) {
  const locationsQuery = useQuery({ queryKey: ['locations', 'lookup'], queryFn: fetchLocations })
  const locations = (locationsQuery.data ?? []).filter((location) => location.status === 'ACTIVE')

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue placeholder={locationsQuery.isLoading ? 'Memuat lokasi...' : placeholder} />
      </SelectTrigger>
      <SelectContent>
        {allowEmpty ? <SelectItem value='__empty__'>{emptyLabel}</SelectItem> : null}
        {locations.map((location) => (
          <SelectItem key={location.id} value={String(location.id)}>
            {location.name} ({location.code})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
