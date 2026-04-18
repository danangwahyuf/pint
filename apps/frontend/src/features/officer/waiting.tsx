import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { fetchQueueTickets } from '@/lib/api/queue'
import { PageShell } from '@/components/page-shell'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const today = new Date().toISOString().slice(0, 10)

export function OfficerWaitingPage() {
  const [search, setSearch] = useState('')
  const waitingQuery = useQuery({
    queryKey: ['officer-waiting-tickets', today],
    queryFn: () => fetchQueueTickets({
      queueDate: today,
      statuses: ['WAITING', 'CHECKED_IN'],
    }),
    refetchInterval: 15000,
  })

  const items = waitingQuery.data ?? []
  const filteredItems = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    if (keyword === '') return items

    return items.filter((item) =>
      [item.queue_code, item.visitor_name, item.visitor_phone, item.service?.name]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword))
    )
  }, [items, search])

  return (
    <PageShell
      title='Antrean Menunggu'
      description='Daftar antrean yang masih menunggu atau sudah check-in pada hari ini.'
    >
      <Card>
        <CardHeader>
          <CardTitle>Daftar Antrean Menunggu</CardTitle>
          <CardDescription>Gunakan daftar ini untuk melihat antrean yang siap dipanggil dari panel petugas.</CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          <div className='relative max-w-md'>
            <Search className='absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
            <Input
              className='pl-9'
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder='Cari nomor antrean, nama, telepon, atau layanan'
            />
          </div>

          <div className='rounded-xl border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nomor Antrean</TableHead>
                  <TableHead>Pengunjung</TableHead>
                  <TableHead>Layanan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Loket</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {waitingQuery.isLoading ? (
                  <TableRow><TableCell colSpan={5} className='h-24 text-center text-muted-foreground'>Memuat antrean menunggu...</TableCell></TableRow>
                ) : filteredItems.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className='h-24 text-center text-muted-foreground'>Tidak ada antrean menunggu.</TableCell></TableRow>
                ) : (
                  filteredItems.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className='font-medium'>{item.queue_code}</TableCell>
                      <TableCell>
                        <div>
                          <p>{item.visitor_name ?? 'Pengunjung langsung'}</p>
                          <p className='text-xs text-muted-foreground'>{item.visitor_phone ?? '-'}</p>
                        </div>
                      </TableCell>
                      <TableCell>{item.service?.name ?? '-'}</TableCell>
                      <TableCell><Badge variant={item.status === 'CHECKED_IN' ? 'default' : 'secondary'}>{item.status}</Badge></TableCell>
                      <TableCell>{item.counter?.name ?? 'Belum ada'}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </PageShell>
  )
}
