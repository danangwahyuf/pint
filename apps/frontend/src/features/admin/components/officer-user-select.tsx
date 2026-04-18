import { useQuery } from '@tanstack/react-query'
import { fetchUsers } from '@/lib/api/users'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type OfficerUserSelectProps = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  allowEmpty?: boolean
  emptyLabel?: string
}

export function OfficerUserSelect({
  value,
  onChange,
  placeholder = 'Pilih petugas',
  allowEmpty = false,
  emptyLabel = 'Belum di-assign',
}: OfficerUserSelectProps) {
  const usersQuery = useQuery({
    queryKey: ['users', 'officer-lookup'],
    queryFn: () => fetchUsers({ role: 'COUNTER_OFFICER', activeOnly: true }),
  })
  const users = usersQuery.data ?? []

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue placeholder={usersQuery.isLoading ? 'Memuat petugas...' : placeholder} />
      </SelectTrigger>
      <SelectContent>
        {allowEmpty ? <SelectItem value='__empty__'>{emptyLabel}</SelectItem> : null}
        {users.map((user) => (
          <SelectItem key={user.id} value={String(user.id)}>
            {user.name} ({user.email})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}