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

const historyStatuses = ['COMPLETED', 'SKIPPED', 'CANCELLED']

export function OfficerHistoryPage() {
  const [search, setSearch] = useState('')
  const historyQuery = useQuery({
    queryKey: ['officer-history-tickets', today],
    queryFn: () => fetchQueueTickets({
      queueDate: today,
      statuses: historyStatuses,
    }),
    refetchInterval: 20000,
  })

  const items = historyQuery.data ?? []
  const filteredItems = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    if (keyword === '') return items

    return items.filter((item) =>
      [item.queue_code, item.visitor_name, item.visitor_phone, item.service?.name, item.counter?.name]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword))
    )
  }, [items, search])

  return (
    <PageShell
      title='Riwayat Hari Ini'
      description='Riwayat antrean yang sudah selesai, skip, atau dibatalkan pada hari ini.'
    >
      <Card>
        <CardHeader>
          <CardTitle>Riwayat Layanan</CardTitle>
          <CardDescription>Gunakan halaman ini untuk melihat apa saja yang sudah diproses petugas pada hari berjalan.</CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          <div className='relative max-w-md'>
            <Search className='absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
            <Input
              className='pl-9'
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder='Cari nomor antrean, nama, layanan, atau loket'
            />
          </div>

          <div className='rounded-xl border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nomor Antrean</TableHead>
                  <TableHead>Pengunjung</TableHead>
                  <TableHead>Layanan</TableHead>
                  <TableHead>Loket</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Waktu Selesai</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historyQuery.isLoading ? (
                  <TableRow><TableCell colSpan={6} className='h-24 text-center text-muted-foreground'>Memuat riwayat layanan...</TableCell></TableRow>
                ) : filteredItems.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className='h-24 text-center text-muted-foreground'>Belum ada riwayat layanan hari ini.</TableCell></TableRow>
                ) : (
                  filteredItems.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className='font-medium'>{item.queue_code}</TableCell>
                      <TableCell>{item.visitor_name ?? 'Pengunjung langsung'}</TableCell>
                      <TableCell>{item.service?.name ?? '-'}</TableCell>
                      <TableCell>{item.counter?.name ?? '-'}</TableCell>
                      <TableCell><Badge variant='outline'>{item.status}</Badge></TableCell>
                      <TableCell>{formatDateTime(item.completed_at ?? item.skipped_at ?? item.cancelled_at)}</TableCell>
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

function formatDateTime(value: string | null) {
  if (!value) return '-'
  return new Date(value).toLocaleString('id-ID')
}
