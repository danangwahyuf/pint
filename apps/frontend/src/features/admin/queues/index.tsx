import { useCallback, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Activity, Clock3, RadioTower, RefreshCcw, UsersRound } from 'lucide-react'
import { useQueueFeed } from '@/hooks/use-queue-feed'
import { fetchLocations } from '@/lib/api/locations'
import { fetchQueueTickets } from '@/lib/api/queue'
import { fetchServices } from '@/lib/api/services'
import { PageShell } from '@/components/page-shell'
import { StatCard } from '@/components/stat-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const today = new Date().toISOString().slice(0, 10)
const allValue = '__all__'
const queueStatuses = ['WAITING', 'CHECKED_IN', 'CALLED', 'SERVING', 'COMPLETED', 'SKIPPED'] as const

function formatDateTime(value: string | null | undefined) {
  if (!value) return '-'
  return new Date(value).toLocaleString('id-ID')
}

export function AdminQueuesPage() {
  const queryClient = useQueryClient()
  const [queueDate, setQueueDate] = useState(today)
  const [selectedLocation, setSelectedLokasi] = useState(allValue)
  const [selectedService, setSelectedLayanan] = useState(allValue)
  const [selectedStatus, setSelectedStatus] = useState(allValue)

  const locationId = selectedLocation === allValue ? undefined : Number(selectedLocation)
  const serviceId = selectedService === allValue ? undefined : Number(selectedService)
  const statuses = selectedStatus === allValue ? undefined : [selectedStatus]

  const locationsQuery = useQuery({ queryKey: ['locations', 'admin-queues'], queryFn: fetchLocations })
  const servicesQuery = useQuery({ queryKey: ['services', 'admin-queues'], queryFn: fetchServices })

  const refreshBoard = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin-queues-board'] })
  }, [queryClient])

  const realtimeFeed = useQueueFeed('tenants.1.displays', {
    limit: 12,
    onMessage: () => {
      void refreshBoard()
    },
    queueDate,
    serviceId,
    locationId,
  })

  const queueBoardQuery = useQuery({
    queryKey: ['admin-queues-board', queueDate, locationId, serviceId, selectedStatus],
    queryFn: () =>
      fetchQueueTickets({
        locationId,
        queueDate,
        serviceId,
        statuses,
      }),
    refetchInterval: realtimeFeed.isTerhubung ? 15000 : 5000,
  })

  const queueItems = queueBoardQuery.data ?? []

  const waitingCount = queueItems.filter((item) => item.status === 'WAITING' || item.status === 'CHECKED_IN').length
  const activeCalls = queueItems.filter((item) => item.status === 'CALLED' || item.status === 'SERVING')
  const completedCount = queueItems.filter((item) => item.status === 'COMPLETED').length
  const skippedCount = queueItems.filter((item) => item.status === 'SKIPPED').length

  const currentServing = useMemo(() => {
    return [...activeCalls].sort((left, right) => {
      const leftTime = new Date(left.serving_started_at ?? left.called_at ?? left.updated_at ?? 0).getTime()
      const rightTime = new Date(right.serving_started_at ?? right.called_at ?? right.updated_at ?? 0).getTime()
      return rightTime - leftTime
    })
  }, [activeCalls])

  const latestTransferLikeItems = useMemo(() => {
    return [...queueItems]
      .filter((item) => item.status === 'SKIPPED' || item.notes)
      .sort((left, right) => new Date(right.updated_at ?? 0).getTime() - new Date(left.updated_at ?? 0).getTime())
      .slice(0, 5)
  }, [queueItems])

  return (
    <PageShell
      title='Monitoring Antrean Hari Ini'
      description='Pantau antrean yang sedang berjalan, filter berdasarkan lokasi atau layanan, dan lihat ringkasan kondisi antrean hari ini.'
      actions={
        <Button type='button' variant='outline' className='gap-2' onClick={() => void refreshBoard()}>
          <RefreshCcw className='size-4' />
          {queueBoardQuery.isFetching ? 'Memuat ulang...' : 'Muat ulang antrean'}
        </Button>
      }
    >
      <Card>
        <CardHeader>
          <CardTitle>Filter Antrean</CardTitle>
          <CardDescription>Pilih tanggal, lokasi, layanan, dan status untuk menyaring antrean yang ingin dipantau.</CardDescription>
        </CardHeader>
        <CardContent className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
          <div className='space-y-2'>
            <p className='text-sm font-medium'>Tanggal antrean</p>
            <Input type='date' value={queueDate} onChange={(event) => setQueueDate(event.target.value)} />
          </div>
          <div className='space-y-2'>
            <p className='text-sm font-medium'>Lokasi</p>
            <Select value={selectedLocation} onValueChange={setSelectedLokasi}>
              <SelectTrigger><SelectValue placeholder='Semua lokasi' /></SelectTrigger>
              <SelectContent>
                <SelectItem value={allValue}>Semua lokasi</SelectItem>
                {(locationsQuery.data ?? []).map((location) => (
                  <SelectItem key={location.id} value={String(location.id)}>{location.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className='space-y-2'>
            <p className='text-sm font-medium'>Layanan</p>
            <Select value={selectedService} onValueChange={setSelectedLayanan}>
              <SelectTrigger><SelectValue placeholder='Semua layanan' /></SelectTrigger>
              <SelectContent>
                <SelectItem value={allValue}>Semua layanan</SelectItem>
                {(servicesQuery.data ?? []).map((service) => (
                  <SelectItem key={service.id} value={String(service.id)}>{service.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className='space-y-2'>
            <p className='text-sm font-medium'>Status</p>
            <Select value={selectedStatus} onValueChange={setSelectedStatus}>
              <SelectTrigger><SelectValue placeholder='Semua status' /></SelectTrigger>
              <SelectContent>
                <SelectItem value={allValue}>Semua status</SelectItem>
                {queueStatuses.map((status) => (
                  <SelectItem key={status} value={status}>{status}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
        <StatCard title='Menunggu' value={String(waitingCount)} hint='WAITING + CHECKED_IN' icon={<UsersRound className='size-4 text-muted-foreground' />} />
        <StatCard title='Sedang Dipanggil' value={String(activeCalls.length)} hint='CALLED + SERVING' icon={<Activity className='size-4 text-muted-foreground' />} />
        <StatCard title='Completed' value={String(completedCount)} hint='Jumlah layanan selesai' icon={<Clock3 className='size-4 text-muted-foreground' />} />
        <StatCard title='Skipped' value={String(skippedCount)} hint='Jumlah antrean yang dilewati' icon={<RefreshCcw className='size-4 text-muted-foreground' />} />
      </div>

      <div className='grid gap-4 xl:grid-cols-[1.2fr,0.8fr]'>
        <Card>
          <CardHeader>
            <CardTitle>Sedang Dilayani</CardTitle>
            <CardDescription>Antrean yang sedang dipanggil atau sedang dilayani sesuai filter aktif.</CardDescription>
          </CardHeader>
          <CardContent className='grid gap-3 md:grid-cols-2'>
            {currentServing.length === 0 ? (
              <div className='rounded-xl border p-4 text-sm text-muted-foreground'>Belum ada antrean aktif untuk filter ini.</div>
            ) : (
              currentServing.slice(0, 4).map((item) => (
                <div key={item.id} className='rounded-xl border p-4'>
                  <div className='flex items-center justify-between gap-2'>
                    <p className='text-xl font-semibold'>{item.queue_code}</p>
                    <Badge variant='outline'>{item.status}</Badge>
                  </div>
                  <p className='mt-2 text-sm text-muted-foreground'>{item.service?.name ?? '-'}</p>
                  <p className='text-sm text-muted-foreground'>{item.counter?.name ?? 'Belum ada loket'}</p>
                  <p className='mt-2 text-xs text-muted-foreground'>Diperbarui {formatDateTime(item.updated_at)}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Status Sinkronisasi</CardTitle>
            <CardDescription>Pantau status sinkronisasi data antrean di halaman ini.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3 text-sm'>
            <div className='flex items-center justify-between rounded-xl border p-3'>
              <span className='text-muted-foreground'>Mode pembaruan</span>
              <Badge variant='secondary'>{realtimeFeed.driver}</Badge>
            </div>
            <div className='flex items-center justify-between rounded-xl border p-3'>
              <span className='text-muted-foreground'>Status feed</span>
              <Badge variant={realtimeFeed.isTerhubung ? 'default' : 'secondary'}>{realtimeFeed.isTerhubung ? 'Terhubung' : 'Pembaruan berkala'}</Badge>
            </div>
            <div className='flex items-center justify-between rounded-xl border p-3'>
              <span className='text-muted-foreground'>Jumlah pembaruan</span>
              <Badge variant='secondary'>{realtimeFeed.events.length}</Badge>
            </div>
            <div className='rounded-xl border p-3 text-muted-foreground'>Halaman ini akan memperbarui data saat ada perubahan antrean, dengan polling sebagai cadangan jika koneksi terputus.</div>
          </CardContent>
        </Card>
      </div>

      <div className='grid gap-4 xl:grid-cols-[1.25fr,0.75fr]'>
        <Card>
          <CardHeader>
            <CardTitle>Daftar Antrean</CardTitle>
            <CardDescription>Daftar lengkap antrean sesuai filter yang dipilih.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nomor</TableHead>
                  <TableHead>Layanan</TableHead>
                  <TableHead>Loket</TableHead>
                  <TableHead>Kanal</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Pengunjung</TableHead>
                  <TableHead>Diperbarui</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {queueBoardQuery.isLoading ? (
                  <TableRow><TableCell colSpan={7} className='h-24 text-center text-muted-foreground'>Memuat daftar antrean...</TableCell></TableRow>
                ) : queueItems.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className='h-24 text-center text-muted-foreground'>Belum ada antrean untuk filter yang dipilih.</TableCell></TableRow>
                ) : (
                  queueItems.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className='font-medium'>{item.queue_code}</TableCell>
                      <TableCell>{item.service?.name ?? '-'}</TableCell>
                      <TableCell>{item.counter?.name ?? 'Belum ada loket'}</TableCell>
                      <TableCell>{item.channel}</TableCell>
                      <TableCell><Badge variant='outline'>{item.status}</Badge></TableCell>
                      <TableCell>{item.visitor_name ?? 'Walk-in visitor'}</TableCell>
                      <TableCell>{formatDateTime(item.updated_at)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Perlu Perhatian</CardTitle>
            <CardDescription>Antrean yang perlu diperhatikan, terutama yang dilewati atau memiliki catatan operasional.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            {latestTransferLikeItems.length === 0 ? (
              <div className='rounded-xl border p-4 text-sm text-muted-foreground'>Belum ada antrean yang perlu perhatian khusus pada tampilan ini.</div>
            ) : (
              latestTransferLikeItems.map((item) => (
                <div key={item.id} className='rounded-xl border p-4'>
                  <div className='flex items-center justify-between gap-2'>
                    <p className='font-medium'>{item.queue_code}</p>
                    <Badge variant='secondary'>{item.status}</Badge>
                  </div>
                  <p className='mt-2 text-sm text-muted-foreground'>{item.service?.name ?? '-'}</p>
                  <p className='text-sm text-muted-foreground'>{item.counter?.name ?? 'Belum ada loket'}</p>
                  <p className='mt-2 text-xs text-muted-foreground'>{item.notes ?? 'Tidak ada catatan.'}</p>
                </div>
              ))
            )}
            <div className='flex items-center gap-2 rounded-xl border p-3 text-xs text-muted-foreground'>
              <RadioTower className='size-4' />
              Riwayat detail perpindahan antrean belum tersedia penuh. Untuk saat ini, catatan penting masih bisa dibaca langsung dari daftar antrean.
            </div>
          </CardContent>
        </Card>
      </div>
    </PageShell>
  )
}
