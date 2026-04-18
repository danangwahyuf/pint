import { useCallback, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BarChart3, Clock3, RefreshCcw, UsersRound } from 'lucide-react'
import { fetchLocations } from '@/lib/api/locations'
import { fetchDailyReport, fetchOfficerReport, fetchServiceReport } from '@/lib/api/reports'
import { fetchServices } from '@/lib/api/services'
import { fetchUsers } from '@/lib/api/users'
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

function formatSeconds(value: number | null | undefined) {
  if (value == null) return '-'
  const minutes = Math.floor(value / 60)
  const seconds = Math.round(value % 60)
  return `${minutes}m ${seconds}s`
}

export function AdminReportsPage() {
  const [dateFrom, setDateFrom] = useState(today)
  const [dateTo, setDateTo] = useState(today)
  const [selectedLocation, setSelectedLokasi] = useState(allValue)
  const [selectedService, setSelectedLayanan] = useState(allValue)
  const [selectedOfficer, setSelectedPetugas] = useState(allValue)

  const locationId = selectedLocation === allValue ? undefined : Number(selectedLocation)
  const serviceId = selectedService === allValue ? undefined : Number(selectedService)
  const userId = selectedOfficer === allValue ? undefined : Number(selectedOfficer)

  const locationsQuery = useQuery({ queryKey: ['locations', 'reports'], queryFn: fetchLocations })
  const servicesQuery = useQuery({ queryKey: ['services', 'reports'], queryFn: fetchServices })
  const officersQuery = useQuery({ queryKey: ['users', 'reports'], queryFn: () => fetchUsers({ role: 'officer', activeOnly: true }) })

  const dailyReportQuery = useQuery({
    queryKey: ['reports', 'daily', dateTo, locationId, serviceId],
    queryFn: () => fetchDailyReport(dateTo, { location_id: locationId, service_id: serviceId }),
  })

  const serviceReportQuery = useQuery({
    queryKey: ['reports', 'services', dateFrom, dateTo, locationId, serviceId],
    queryFn: () =>
      fetchServiceReport({
        date_from: dateFrom,
        date_to: dateTo,
        location_id: locationId,
        service_id: serviceId,
      }),
  })

  const officerReportQuery = useQuery({
    queryKey: ['reports', 'officers', dateFrom, dateTo, locationId, serviceId, userId],
    queryFn: () =>
      fetchOfficerReport({
        date_from: dateFrom,
        date_to: dateTo,
        location_id: locationId,
        service_id: serviceId,
        user_id: userId,
      }),
  })

  const summary = dailyReportQuery.data?.summary
  const serviceRows = serviceReportQuery.data ?? []
  const officerRows = officerReportQuery.data ?? []

  const topService = useMemo(() => {
    return [...serviceRows].sort((left, right) => right.total_visitors - left.total_visitors)[0] ?? null
  }, [serviceRows])

  const topOfficer = useMemo(() => {
    return [...officerRows].sort((left, right) => right.total_completed - left.total_completed)[0] ?? null
  }, [officerRows])

  const refetchAll = useCallback(() => {
    void dailyReportQuery.refetch()
    void serviceReportQuery.refetch()
    void officerReportQuery.refetch()
  }, [dailyReportQuery, officerReportQuery, serviceReportQuery])

  const isRefreshing = dailyReportQuery.isFetching || serviceReportQuery.isFetching || officerReportQuery.isFetching

  return (
    <PageShell
      title='Laporan Operasional'
      description='Lihat ringkasan kinerja layanan dan petugas berdasarkan data operasional pada periode yang dipilih.'
      actions={
        <Button type='button' variant='outline' className='gap-2' onClick={refetchAll}>
          <RefreshCcw className='size-4' />
          {isRefreshing ? 'Memuat ulang...' : 'Muat ulang'}
        </Button>
      }
    >
      <Card>
        <CardHeader>
          <CardTitle>Filter</CardTitle>
          <CardDescription>Pilih rentang tanggal dan cakupan laporan sebelum melihat rincian layanan dan petugas.</CardDescription>
        </CardHeader>
        <CardContent className='grid gap-4 md:grid-cols-2 xl:grid-cols-5'>
          <div className='space-y-2'>
            <p className='text-sm font-medium'>Tanggal mulai</p>
            <Input type='date' value={dateFrom} max={dateTo} onChange={(event) => setDateFrom(event.target.value)} />
          </div>
          <div className='space-y-2'>
            <p className='text-sm font-medium'>Tanggal akhir</p>
            <Input type='date' value={dateTo} min={dateFrom} onChange={(event) => setDateTo(event.target.value)} />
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
            <p className='text-sm font-medium'>Petugas</p>
            <Select value={selectedOfficer} onValueChange={setSelectedPetugas}>
              <SelectTrigger><SelectValue placeholder='Semua petugas' /></SelectTrigger>
              <SelectContent>
                <SelectItem value={allValue}>Semua petugas</SelectItem>
                {(officersQuery.data ?? []).map((user) => (
                  <SelectItem key={user.id} value={String(user.id)}>{user.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
        <StatCard title='Total Pengunjung' value={String(summary?.total_visitors ?? 0)} hint={`Ringkasan untuk ${dateTo}`} icon={<UsersRound className='size-4 text-muted-foreground' />} />
        <StatCard title='Rata-rata Tunggu' value={formatSeconds(summary?.average_wait_seconds)} hint='Rata-rata waktu tunggu hingga mulai dilayani' icon={<Clock3 className='size-4 text-muted-foreground' />} />
        <StatCard title='Rata-rata Layanan' value={formatSeconds(summary?.average_service_seconds)} hint='Rata-rata durasi layanan selesai' icon={<BarChart3 className='size-4 text-muted-foreground' />} />
        <StatCard title='Lewat / Pindah' value={`${summary?.total_skipped ?? 0} / ${summary?.total_transfers ?? 0}`} hint='Jumlah antrean yang dilewati dan dipindahkan' icon={<RefreshCcw className='size-4 text-muted-foreground' />} />
      </div>

      <div className='grid gap-4 xl:grid-cols-[1.2fr,0.8fr]'>
        <Card>
          <CardHeader>
            <CardTitle>Layanan Breakdown</CardTitle>
            <CardDescription>Lihat jumlah pengunjung, waktu tunggu, waktu layanan, dan perpindahan pada setiap layanan.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Layanan</TableHead>
                  <TableHead>Pengunjung</TableHead>
                  <TableHead>Rata-rata Tunggu</TableHead>
                  <TableHead>Avg Layanan</TableHead>
                  <TableHead>Skipped</TableHead>
                  <TableHead>Pindah</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {serviceReportQuery.isLoading ? (
                  <TableRow><TableCell colSpan={6} className='h-24 text-center text-muted-foreground'>Memuat rincian layanan...</TableCell></TableRow>
                ) : serviceRows.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className='h-24 text-center text-muted-foreground'>Belum ada data layanan untuk filter yang dipilih.</TableCell></TableRow>
                ) : (
                  serviceRows.map((row) => (
                    <TableRow key={row.service_id}>
                      <TableCell>
                        <div>
                          <p className='font-medium'>{row.service_name}</p>
                          <p className='text-xs text-muted-foreground'>{row.service_code}</p>
                        </div>
                      </TableCell>
                      <TableCell>{row.total_visitors}</TableCell>
                      <TableCell>{formatSeconds(row.average_wait_seconds)}</TableCell>
                      <TableCell>{formatSeconds(row.average_service_seconds)}</TableCell>
                      <TableCell>{row.total_skipped}</TableCell>
                      <TableCell>{row.total_transfers}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ringkasan Cepat</CardTitle>
            <CardDescription>Sorotan singkat untuk melihat layanan dan petugas yang paling aktif.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            <div className='rounded-xl border p-4'>
              <p className='text-xs uppercase tracking-[0.25em] text-muted-foreground'>Top Layanan</p>
              <p className='mt-2 text-lg font-semibold'>{topService?.service_name ?? 'Belum ada data'}</p>
              <p className='text-sm text-muted-foreground'>{topService ? `${topService.total_visitors} pengunjung` : 'Pilih rentang dengan data antrean'}</p>
            </div>
            <div className='rounded-xl border p-4'>
              <p className='text-xs uppercase tracking-[0.25em] text-muted-foreground'>Top Petugas</p>
              <p className='mt-2 text-lg font-semibold'>{topOfficer?.user_name ?? 'Belum ada data'}</p>
              <p className='text-sm text-muted-foreground'>{topOfficer ? `${topOfficer.total_completed} layanan selesai` : 'Belum ada performa petugas untuk filter ini'}</p>
            </div>
            <div className='rounded-xl border p-4'>
              <p className='text-xs uppercase tracking-[0.25em] text-muted-foreground'>Cakupan Laporan</p>
              <div className='mt-2 flex flex-wrap gap-2'>
                <Badge variant='outline'>{dateFrom}</Badge>
                <Badge variant='outline'>{dateTo}</Badge>
                <Badge variant='outline'>{locationId ? `Lokasi #${locationId}` : 'Semua lokasi'}</Badge>
                <Badge variant='outline'>{serviceId ? `Layanan #${serviceId}` : 'Semua layanan'}</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Petugas Performance</CardTitle>
          <CardDescription>Lihat jumlah layanan yang ditangani, rata-rata waktu, antrean yang dilewati, dan perpindahan oleh setiap petugas.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Petugas</TableHead>
                <TableHead>Mulai</TableHead>
                <TableHead>Selesai</TableHead>
                <TableHead>Rata-rata Tunggu</TableHead>
                <TableHead>Avg Layanan</TableHead>
                <TableHead>Skipped</TableHead>
                <TableHead>Pindah</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {officerReportQuery.isLoading ? (
                <TableRow><TableCell colSpan={7} className='h-24 text-center text-muted-foreground'>Memuat kinerja petugas...</TableCell></TableRow>
              ) : officerRows.length === 0 ? (
                <TableRow><TableCell colSpan={7} className='h-24 text-center text-muted-foreground'>Belum ada data petugas untuk filter yang dipilih.</TableCell></TableRow>
              ) : (
                officerRows.map((row) => (
                  <TableRow key={row.user_id}>
                    <TableCell>
                      <div>
                        <p className='font-medium'>{row.user_name}</p>
                        <p className='text-xs text-muted-foreground'>{row.email}</p>
                      </div>
                    </TableCell>
                    <TableCell>{row.total_started}</TableCell>
                    <TableCell>{row.total_completed}</TableCell>
                    <TableCell>{formatSeconds(row.average_wait_seconds)}</TableCell>
                    <TableCell>{formatSeconds(row.average_service_seconds)}</TableCell>
                    <TableCell>{row.skip_count}</TableCell>
                    <TableCell>{row.transfer_count}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </PageShell>
  )
}
