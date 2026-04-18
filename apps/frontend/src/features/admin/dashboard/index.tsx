import { Activity, Building2, ChartColumn, Check, Clock3, Copy, MapPinned, ShieldCheck, UsersRound } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { LocationSelect } from '@/features/admin/components/location-select'
import { fetchCounters } from '@/lib/api/counters'
import { fetchLocations } from '@/lib/api/locations'
import { fetchDailyReport, fetchServiceReport } from '@/lib/api/reports'
import { fetchServices } from '@/lib/api/services'
import { getTenantPublicBookingUrl, getTenantPublicCheckInUrl } from '@/lib/api/tenants'
import { PageShell } from '@/components/page-shell'
import { StatCard } from '@/components/stat-card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useSessionStore } from '@/stores/session-store'

const today = new Date().toISOString().slice(0, 10)

export function AdminDashboardPage() {
  const [selectedDate, setSelectedDate] = useState(today)
  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(null)
  const tenantCode = useSessionStore((state) => state.tenantCode)
  const tenantName = useSessionStore((state) => state.tenantName)

  const reportFilters = useMemo(
    () => ({
      location_id: selectedLocationId ?? undefined,
    }),
    [selectedLocationId]
  )

  const reportQuery = useQuery({
    queryKey: ['reports', 'daily', selectedDate, selectedLocationId],
    queryFn: () => fetchDailyReport(selectedDate, reportFilters),
  })
  const serviceReportQuery = useQuery({
    queryKey: ['reports', 'services', selectedDate, selectedLocationId],
    queryFn: () =>
      fetchServiceReport({
        date_from: selectedDate,
        date_to: selectedDate,
        location_id: selectedLocationId ?? undefined,
      }),
  })
  const servicesQuery = useQuery({ queryKey: ['services'], queryFn: fetchServices })
  const countersQuery = useQuery({ queryKey: ['counters'], queryFn: fetchCounters })
  const locationsQuery = useQuery({ queryKey: ['locations'], queryFn: fetchLocations })

  const report = reportQuery.data?.summary
  const officerPerformance = reportQuery.data?.officer_performance ?? []
  const serviceBreakdown = serviceReportQuery.data ?? []
  const services = servicesQuery.data ?? []
  const counters = countersQuery.data ?? []
  const locations = locationsQuery.data ?? []

  const selectedLocation = locations.find((location) => location.id === selectedLocationId) ?? null
  const activeServices = useMemo(() => services.filter((service) => service.status === 'ACTIVE'), [services])
  const activeCounters = useMemo(
    () => counters.filter((counter) => counter.status === 'ACTIVE' && counter.is_active_for_calling),
    [counters]
  )
  const activeLocations = useMemo(() => locations.filter((location) => location.status === 'ACTIVE'), [locations])
  const scopedServices = useMemo(
    () => activeServices.filter((service) => selectedLocationId == null || service.location_id === selectedLocationId),
    [activeServices, selectedLocationId]
  )
  const scopedCounters = useMemo(
    () => activeCounters.filter((counter) => selectedLocationId == null || counter.location_id === selectedLocationId),
    [activeCounters, selectedLocationId]
  )
  const locationCoverage = useMemo(() => {
    if (selectedLocationId != null) {
      return selectedLocation ? 1 : 0
    }

    return activeLocations.length
  }, [activeLocations.length, selectedLocation, selectedLocationId])
  const topOfficer = useMemo(() => {
    return [...officerPerformance].sort((left, right) => right.total_completed - left.total_completed)[0] ?? null
  }, [officerPerformance])
  const topServices = useMemo(() => {
    return [...serviceBreakdown].sort((left, right) => right.total_pengunjungs - left.total_pengunjungs).slice(0, 5)
  }, [serviceBreakdown])
  const pressureLevel = useMemo(() => {
    const dilewati = report?.total_dilewati ?? 0
    const pengunjungs = report?.total_pengunjungs ?? 0

    if (pengunjungs === 0) return { label: 'Sepi', tone: 'secondary' as const }
    if (dilewati >= 5) return { label: 'Waspada', tone: 'destructive' as const }
    if (pengunjungs >= 20) return { label: 'Padat', tone: 'default' as const }
    return { label: 'Stabil', tone: 'outline' as const }
  }, [report?.total_dilewati, report?.total_pengunjungs])
  const publicBookingUrl = useMemo(() => buildAbsoluteUrl(getTenantPublicBookingUrl(tenantCode)), [tenantCode])
  const publicCheckInUrl = useMemo(() => buildAbsoluteUrl(getTenantPublicCheckInUrl(tenantCode)), [tenantCode])

  return (
    <PageShell title='Dashboard Admin' description='Lihat ringkasan aktivitas layanan, kondisi data utama, dan sorotan operasional berdasarkan tanggal dan lokasi yang dipilih.'>
      <div className='grid gap-4 rounded-2xl border bg-card p-4 xl:grid-cols-[1fr,0.8fr]'>
        <div className='grid gap-4 md:grid-cols-2'>
          <div className='space-y-2'>
            <p className='text-sm font-medium'>Tanggal</p>
            <Input type='date' value={selectedDate} max={today} onChange={(event) => setSelectedDate(event.target.value)} />
          </div>
          <div className='space-y-2'>
            <p className='text-sm font-medium'>Lokasi</p>
            <LocationSelect
              value={selectedLocationId == null ? '__empty__' : String(selectedLocationId)}
              onChange={(value) => setSelectedLocationId(value === '__empty__' ? null : Number(value))}
              placeholder='Pilih lokasi'
              allowEmpty
              emptyLabel='Semua lokasi aktif'
            />
          </div>
        </div>
        <div className='rounded-xl border bg-muted/30 p-4'>
          <div className='flex items-center justify-between gap-3'>
            <div>
              <p className='text-xs uppercase tracking-[0.25em] text-muted-foreground'>Cakupan</p>
              <p className='mt-2 text-lg font-semibold'>{selectedLocation?.name ?? 'Semua lokasi'}</p>
            </div>
            <Badge variant={pressureLevel.tone}>{pressureLevel.label}</Badge>
          </div>
          <p className='mt-2 text-sm text-muted-foreground'>Dashboard ini merangkum aktivitas layanan dan kesiapan data utama agar kondisi operasional lebih mudah dipantau.</p>
        </div>
      </div>

      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
        <StatCard title='Total Pengunjung' value={String(report?.total_pengunjungs ?? 0)} hint='Data pengunjung pada tanggal yang dipilih' icon={<UsersRound className='size-4 text-muted-foreground' />} />
        <StatCard title='Rata-rata Tunggu' value={formatSeconds(report?.average_wait_seconds)} hint='Rata-rata waktu tunggu sebelum dilayani' icon={<Clock3 className='size-4 text-muted-foreground' />} />
        <StatCard title='Rata-rata Layanan' value={formatSeconds(report?.average_service_seconds)} hint='Rata-rata durasi layanan sampai selesai' icon={<Activity className='size-4 text-muted-foreground' />} />
        <StatCard title='Pindah Hari Ini' value={String(report?.total_pindahs ?? 0)} hint='Jumlah antrean yang dipindahkan' icon={<ChartColumn className='size-4 text-muted-foreground' />} />
      </div>

      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
        <StatCard title='Layanan Aktif' value={String(scopedServices.length)} hint='Layanan aktif pada cakupan ini' icon={<Building2 className='size-4 text-muted-foreground' />} />
        <StatCard title='Loket Aktif' value={String(scopedCounters.length)} hint='Loket aktif pada cakupan ini' icon={<ShieldCheck className='size-4 text-muted-foreground' />} />
        <StatCard title='Cakupan Lokasi' value={String(locationCoverage)} hint='Jumlah lokasi aktif yang sedang dipantau' icon={<MapPinned className='size-4 text-muted-foreground' />} />
        <StatCard title='Dilewati Hari Ini' value={String(report?.total_dilewati ?? 0)} hint='Antrean yang perlu ditinjau' icon={<Clock3 className='size-4 text-muted-foreground' />} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Link Publik Tenant</CardTitle>
          <CardDescription>Gunakan link ini untuk tenant {tenantName || tenantCode || 'aktif'} agar booking publik tidak tertukar dengan tenant lain.</CardDescription>
        </CardHeader>
        <CardContent className='grid gap-3 md:grid-cols-2'>
          <PublicLinkCard
            label='Booking publik'
            url={publicBookingUrl}
            disabled={tenantCode.trim() === ''}
          />
          <PublicLinkCard
            label='Check-in publik'
            url={publicCheckInUrl}
            disabled={tenantCode.trim() === ''}
          />
        </CardContent>
      </Card>

      <div className='grid gap-4 xl:grid-cols-[1.05fr,0.95fr]'>
        <Card>
          <CardHeader>
            <CardTitle>Sorotan Operasional</CardTitle>
            <CardDescription>Sorotan singkat dari aktivitas yang paling menonjol pada cakupan ini.</CardDescription>
          </CardHeader>
          <CardContent className='grid gap-3 sm:grid-cols-2'>
            <div className='rounded-xl border bg-muted/30 p-4'>
              <p className='text-xs uppercase tracking-[0.25em] text-muted-foreground'>Petugas Teratas</p>
              <p className='mt-2 text-lg font-semibold'>{topOfficer?.user_name ?? 'Belum ada data'}</p>
              <p className='text-sm text-muted-foreground'>{topOfficer ? `${topOfficer.total_completed} layanan selesai` : 'Belum ada data petugas pada tanggal ini'}</p>
            </div>
            <div className='rounded-xl border bg-muted/30 p-4'>
              <p className='text-xs uppercase tracking-[0.25em] text-muted-foreground'>Layanan Teratas</p>
              <p className='mt-2 text-lg font-semibold'>{topServices[0]?.service_name ?? 'Belum ada data'}</p>
              <p className='text-sm text-muted-foreground'>{topServices[0] ? `${topServices[0].total_pengunjungs} pengunjung` : 'Belum ada breakdown layanan pada tanggal ini'}</p>
            </div>
            <div className='rounded-xl border bg-muted/30 p-4'>
              <p className='text-xs uppercase tracking-[0.25em] text-muted-foreground'>Tanggal</p>
              <p className='mt-2 text-lg font-semibold'>{selectedDate}</p>
              <p className='text-sm text-muted-foreground'>Semua angka pada dashboard ini mengacu pada tanggal yang dipilih.</p>
            </div>
            <div className='rounded-xl border bg-muted/30 p-4'>
              <p className='text-xs uppercase tracking-[0.25em] text-muted-foreground'>Lokasi</p>
              <p className='mt-2 text-lg font-semibold'>{selectedLocation?.code ?? 'Semua'}</p>
              <p className='text-sm text-muted-foreground'>{selectedLocation?.name ?? 'Gabungan semua lokasi aktif'}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Kondisi Data Utama</CardTitle>
            <CardDescription>Ringkasan singkat kesiapan data utama untuk operasional antrean.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            <HealthRow label='Lokasi aktif' value={String(activeLocations.length)} note='Lokasi yang siap dipakai' />
            <HealthRow label='Layanan dalam cakupan' value={String(scopedServices.length)} note='Layanan aktif setelah filter diterapkan' />
            <HealthRow label='Loket dalam cakupan' value={String(scopedCounters.length)} note='Loket aktif setelah filter diterapkan' />
            <HealthRow label='Kesiapan sinkronisasi' value={scopedCounters.length > 0 && scopedServices.length > 0 ? 'Siap' : 'Periksa'} note='Operasional akan lebih lancar jika layanan dan loket aktif sudah tersedia' />
          </CardContent>
        </Card>
      </div>

      <div className='grid gap-4 xl:grid-cols-[1fr,1fr]'>
        <Card>
          <CardHeader>
            <CardTitle>Layanan Teratas</CardTitle>
            <CardDescription>Daftar layanan dengan aktivitas tertinggi pada tanggal yang dipilih.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            {topServices.length === 0 ? (
              <p className='text-sm text-muted-foreground'>Belum ada data layanan pada cakupan ini.</p>
            ) : (
              topServices.map((service) => (
                <div key={service.service_id} className='flex items-center justify-between rounded-xl border p-3'>
                  <div>
                    <p className='font-medium'>{service.service_name}</p>
                    <p className='text-xs text-muted-foreground'>{service.service_code} | tunggu {formatSeconds(service.average_wait_seconds)}</p>
                  </div>
                  <div className='text-right'>
                    <p className='font-semibold'>{service.total_pengunjungs}</p>
                    <p className='text-xs text-muted-foreground'>{service.total_pindahs} pindah</p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ringkasan Petugas</CardTitle>
            <CardDescription>Ringkasan kinerja petugas untuk membaca beban layanan hari ini.</CardDescription>
          </CardHeader>
          <CardContent className='grid gap-3 md:grid-cols-2'>
            {officerPerformance.length === 0 ? (
              <div className='rounded-xl border p-4 text-sm text-muted-foreground'>Belum ada aktivitas petugas hari ini.</div>
            ) : (
              officerPerformance.slice(0, 4).map((officer) => (
                <div key={officer.user_id} className='rounded-xl border p-4'>
                  <div className='flex items-center gap-2'>
                    <ShieldCheck className='size-4 text-primary' />
                    <p className='font-medium'>{officer.user_name}</p>
                  </div>
                  <p className='mt-2 text-sm text-muted-foreground'>{officer.total_completed} selesai | {officer.skip_count} dilewati</p>
                  <p className='text-xs text-muted-foreground'>Rata-rata layanan {formatSeconds(officer.average_service_seconds)}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </PageShell>
  )
}

function HealthRow({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className='flex items-center justify-between rounded-xl border p-3'>
      <div>
        <p className='font-medium'>{label}</p>
        <p className='text-xs text-muted-foreground'>{note}</p>
      </div>
      <Badge variant='outline'>{value}</Badge>
    </div>
  )
}

function PublicLinkCard({ label, url, disabled }: { label: string; url: string; disabled: boolean }) {
  return (
    <div className='rounded-xl border p-4'>
      <p className='text-sm font-medium'>{label}</p>
      <p className='mt-2 break-all rounded-lg bg-muted/40 px-3 py-2 text-sm text-muted-foreground'>{disabled ? 'Tenant aktif belum memiliki kode.' : url}</p>
      <div className='mt-3 flex gap-2'>
        <Button type='button' variant='outline' size='sm' className='gap-2' disabled={disabled} onClick={() => void copyText(url)}>
          <Copy className='size-4' />
          Salin link
        </Button>
        <Button type='button' variant='secondary' size='sm' className='gap-2' disabled={disabled} onClick={() => openLink(url)}>
          <Check className='size-4' />
          Buka link
        </Button>
      </div>
    </div>
  )
}

function buildAbsoluteUrl(path: string) {
  if (typeof window === 'undefined') {
    return path
  }

  return new URL(path, window.location.origin).toString()
}

async function copyText(value: string) {
  await navigator.clipboard.writeText(value)
  toast.success('Link publik berhasil disalin.')
}

function openLink(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer')
}

function formatSeconds(value: number | null | undefined) {
  if (value == null) return '-'
  const minutes = Math.floor(value / 60)
  const seconds = Math.round(value % 60)
  return `${minutes}m ${seconds}s`
}
