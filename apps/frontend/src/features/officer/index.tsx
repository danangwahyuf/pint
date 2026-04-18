import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRightLeft,
  CheckCircle2,
  ClipboardList,
  PhoneForwarded,
  Play,
  RadioTower,
  ShieldCheck,
  SkipForward,
  TimerReset,
} from 'lucide-react'
import { toast } from 'sonner'
import { CounterSelect } from '@/features/admin/components/counter-select'
import { ServiceSelect } from '@/features/admin/components/service-select'
import { useQueueFeed } from '@/hooks/use-queue-feed'
import { fetchCounters } from '@/lib/api/counters'
import {
  callNextQueue,
  fetchQueueTickets,
  finishQueueService,
  skipQueueTicket,
  startQueueService,
  transferQueueTicket,
  type QueueRealtimePayload,
} from '@/lib/api/queue'
import { fetchServices } from '@/lib/api/services'
import { useSessionStore } from '@/stores/session-store'
import { PageShell } from '@/components/page-shell'
import { StatCard } from '@/components/stat-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'

const today = new Date().toISOString().slice(0, 10)
const activeStatuses = ['WAITING', 'CHECKED_IN', 'CALLED', 'SERVING']

type StoredOfficerAssignment = {
  selectedCounterId: number | null
  selectedServiceId: number | null
}

export function OfficerHomePage() {
  const queryClient = useQueryClient()
  const userId = useSessionStore((state) => state.userId)
  const userName = useSessionStore((state) => state.userName)
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null)
  const [selectedCounterId, setSelectedCounterId] = useState<number | null>(null)
  const [finishNotes, setFinishNotes] = useState('')
  const [skipNotes, setSkipNotes] = useState('')
  const [transferServiceId, setTransferServiceId] = useState<number | null>(null)
  const [transferCounterId, setTransferCounterId] = useState<number | null>(null)
  const [transferReason, setTransferReason] = useState('')

  const servicesQuery = useQuery({ queryKey: ['services', 'officer'], queryFn: fetchServices })
  const countersQuery = useQuery({ queryKey: ['counters', 'officer'], queryFn: fetchCounters })

  const services = useMemo(
    () => (servicesQuery.data ?? []).filter((service) => service.status === 'ACTIVE'),
    [servicesQuery.data]
  )
  const counters = useMemo(
    () => (countersQuery.data ?? []).filter((counter) => counter.status === 'ACTIVE' && counter.is_active_for_calling),
    [countersQuery.data]
  )
  const selectedCounter = counters.find((counter) => counter.id === selectedCounterId) ?? null
  const selectedCounterServiceIds = selectedCounter?.service_ids ?? []
  const filteredServices = useMemo(() => {
    if (!selectedCounter || selectedCounterServiceIds.length === 0) {
      return services
    }

    return services.filter((service) => selectedCounterServiceIds.includes(service.id))
  }, [selectedCounter, selectedCounterServiceIds, services])
  const filteredCounters = useMemo(() => {
    if (selectedServiceId == null) {
      return counters
    }

    return counters.filter((counter) => (counter.service_ids ?? []).includes(selectedServiceId))
  }, [counters, selectedServiceId])

  const assignmentStorageKey = `officer-console-assignment:${userId ?? 'guest'}`

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    const rawValue = window.localStorage.getItem(assignmentStorageKey)
    if (!rawValue) {
      return
    }

    try {
      const parsed = JSON.parse(rawValue) as StoredOfficerAssignment
      setSelectedServiceId(parsed.selectedServiceId ?? null)
      setSelectedCounterId(parsed.selectedCounterId ?? null)
    } catch {
      window.localStorage.removeItem(assignmentStorageKey)
    }
  }, [assignmentStorageKey])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    const payload: StoredOfficerAssignment = {
      selectedServiceId,
      selectedCounterId,
    }
    window.localStorage.setItem(assignmentStorageKey, JSON.stringify(payload))
  }, [assignmentStorageKey, selectedCounterId, selectedServiceId])

  useEffect(() => {
    if (selectedServiceId != null && !filteredServices.some((service) => service.id === selectedServiceId)) {
      setSelectedServiceId(null)
    }
  }, [filteredServices, selectedServiceId])

  useEffect(() => {
    if (selectedCounterId != null && !filteredCounters.some((counter) => counter.id === selectedCounterId)) {
      setSelectedCounterId(null)
    }
  }, [filteredCounters, selectedCounterId])

  const refreshBoard = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['queue-board'] })
  }, [queryClient])

  const realtimeFeed = useQueueFeed('tenants.1.displays', {
    enabled: selectedServiceId != null,
    limit: 8,
    onMessage: () => {
      void refreshBoard()
    },
    queueDate: today,
    serviceId: selectedServiceId ?? undefined,
  })

  const queueBoardQuery = useQuery({
    queryKey: ['queue-board', selectedServiceId, today],
    queryFn: () => fetchQueueTickets({ serviceId: selectedServiceId ?? undefined, queueDate: today, statuses: activeStatuses }),
    enabled: selectedServiceId != null,
    refetchInterval: selectedServiceId == null ? false : realtimeFeed.isConnected ? 15000 : 5000,
  })

  const queueItems = queueBoardQuery.data ?? []
  const waitingItems = queueItems.filter((item) => item.status === 'WAITING' || item.status === 'CHECKED_IN')
  const currentTicket =
    queueItems.find(
      (item) => item.current_counter_id === selectedCounterId && (item.status === 'CALLED' || item.status === 'SERVING')
    ) ?? null

  const selectedService = services.find((service) => service.id === selectedServiceId) ?? null
  const canStart = currentTicket?.status === 'CALLED'
  const canFinish = currentTicket?.status === 'SERVING'
  const canSkip = currentTicket != null && (currentTicket.status === 'CALLED' || currentTicket.status === 'SERVING')

  const callNextMutation = useMutation({
    mutationFn: () => callNextQueue({ service_id: selectedServiceId!, counter_id: selectedCounterId!, queue_date: today }),
    onSuccess: (ticket) => {
      toast.success(`Antrean ${ticket.queue_code} berhasil dipanggil.`)
      void refreshBoard()
    },
  })

  const startMutation = useMutation({
    mutationFn: (queueTicketId: number) => startQueueService(queueTicketId, { counter_id: selectedCounterId ?? undefined }),
    onSuccess: (ticket) => {
      toast.success(`Layanan ${ticket.queue_code} dimulai.`)
      void refreshBoard()
    },
  })

  const finishMutation = useMutation({
    mutationFn: (queueTicketId: number) => finishQueueService(queueTicketId, { notes: finishNotes || undefined }),
    onSuccess: (ticket) => {
      toast.success(`Layanan ${ticket.queue_code} selesai.`)
      setFinishNotes('')
      void refreshBoard()
    },
  })

  const skipMutation = useMutation({
    mutationFn: (queueTicketId: number) => skipQueueTicket(queueTicketId, { notes: skipNotes || undefined }),
    onSuccess: (ticket) => {
      toast.success(`Antrean ${ticket.queue_code} dilewati.`)
      setSkipNotes('')
      void refreshBoard()
    },
  })

  const transferMutation = useMutation({
    mutationFn: (queueTicketId: number) =>
      transferQueueTicket(queueTicketId, {
        to_service_id: transferServiceId ?? undefined,
        to_counter_id: transferCounterId ?? undefined,
        reason: transferReason || undefined,
      }),
    onSuccess: (ticket) => {
      toast.success(`Antrean dipindahkan menjadi ${ticket.queue_code}.`)
      setTransferReason('')
      setTransferCounterId(null)
      setTransferServiceId(null)
      void refreshBoard()
    },
  })

  const actionDisabled = selectedServiceId == null || selectedCounterId == null
  const operationalEvents = realtimeFeed.events.filter((event) => event.event_type !== 'heartbeat').slice(0, 5)

  return (
    <PageShell
      title='Panel Petugas'
      description='Pilih layanan dan loket aktif, lalu jalankan antrean yang masuk untuk hari ini dari satu panel kerja.'
    >
      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
        <StatCard title='Loket Aktif' value={String(counters.length)} hint='Loket aktif untuk calling' icon={<TimerReset className='size-4 text-muted-foreground' />} />
        <StatCard title='Layanan Aktif' value={String(services.length)} hint='Layanan aktif untuk dipanggil' icon={<PhoneForwarded className='size-4 text-muted-foreground' />} />
        <StatCard title='Antrean Menunggu' value={String(waitingItems.length)} hint='WAITING + CHECKED_IN untuk layanan terpilih' icon={<Play className='size-4 text-muted-foreground' />} />
        <StatCard title='Ticket Aktif' value={currentTicket?.queue_code ?? 'Tidak ada'} hint='Antrean aktif di loket terpilih' icon={<SkipForward className='size-4 text-muted-foreground' />} />
      </div>

      <div className='grid gap-4 xl:grid-cols-[0.9fr,1.1fr]'>
        <Card>
          <CardHeader>
            <CardTitle>Konteks Operasional</CardTitle>
            <CardDescription>Pilih layanan dan loket sebelum menjalankan aksi operasional.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='flex items-center justify-between rounded-xl border bg-muted/30 p-3 text-sm'>
              <div className='flex items-center gap-2 text-muted-foreground'>
                <RadioTower className='size-4' />
                Sinkronisasi antrean
              </div>
              <div className='flex items-center gap-2'>
                <Badge variant='outline'>{realtimeFeed.driver}</Badge>
                <Badge variant={realtimeFeed.isConnected ? 'default' : 'secondary'}>{realtimeFeed.isConnected ? 'Terhubung' : 'Polling cadangan'}</Badge>
              </div>
            </div>
            <div className='rounded-xl border bg-muted/30 p-4 text-sm'>
              <div className='flex items-center gap-2 font-medium text-foreground'>
                <ShieldCheck className='size-4 text-primary' />
                Pilihan kerja
              </div>
              <p className='mt-2 text-muted-foreground'>Petugas: {userName || 'Petugas'}</p>
              <p className='text-muted-foreground'>Layanan aktif: {selectedService?.name ?? 'Belum dipilih'}</p>
              <p className='text-muted-foreground'>Loket aktif: {selectedCounter?.name ?? 'Belum dipilih'}</p>
              <p className='mt-2 text-xs text-muted-foreground'>Pilihan ini disimpan lokal supaya sesi kerja tetap kembali setelah refresh browser.</p>
            </div>
            <div className='space-y-2'>
              <p className='text-sm font-medium'>Layanan</p>
              <ServiceSelect
                value={selectedServiceId == null ? '' : String(selectedServiceId)}
                onChange={(value) => setSelectedServiceId(value ? Number(value) : null)}
                placeholder='Pilih layanan aktif'
                serviceIds={filteredServices.map((service) => service.id)}
              />
            </div>
            <div className='space-y-2'>
              <p className='text-sm font-medium'>Loket</p>
              <CounterSelect
                value={selectedCounterId == null ? '' : String(selectedCounterId)}
                onChange={(value) => setSelectedCounterId(value ? Number(value) : null)}
                placeholder='Pilih loket aktif'
                serviceId={selectedServiceId}
              />
            </div>
            <Button className='w-full gap-2' disabled={actionDisabled || callNextMutation.isPending} onClick={() => callNextMutation.mutate()}>
              <PhoneForwarded className='size-4' />
              {callNextMutation.isPending ? 'Memanggil antrean...' : 'Panggil antrean berikutnya'}
            </Button>
            <p className='text-xs text-muted-foreground'>{getActionSummary(selectedService?.name, selectedCounter?.name, actionDisabled)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Daftar Antrean</CardTitle>
            <CardDescription>Daftar antrean aktif untuk layanan terpilih pada {today}.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            {selectedServiceId == null ? (
              <p className='text-sm text-muted-foreground'>Pilih layanan terlebih dahulu untuk memuat antrean.</p>
            ) : queueBoardQuery.isLoading ? (
              <p className='text-sm text-muted-foreground'>Memuat daftar antrean...</p>
            ) : queueItems.length === 0 ? (
              <p className='text-sm text-muted-foreground'>Belum ada antrean aktif untuk layanan ini.</p>
            ) : (
              queueItems.map((item) => (
                <div key={item.id} className='flex items-center justify-between rounded-xl border p-3'>
                  <div>
                    <div className='flex items-center gap-2'>
                      <p className='font-medium'>{item.queue_code}</p>
                      <Badge variant={item.current_counter_id === selectedCounterId ? 'default' : 'outline'}>{item.status}</Badge>
                    </div>
                    <p className='text-xs text-muted-foreground'>
                      {item.visitor_name ?? 'Pengunjung langsung'} | {item.counter?.name ?? 'Belum ada loket'}
                    </p>
                  </div>
                  <div className='text-right text-xs text-muted-foreground'>
                    <p>{item.channel}</p>
                    <p>{item.service?.name ?? '-'}</p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className='grid gap-4 xl:grid-cols-[0.95fr,1.05fr]'>
        <Card>
          <CardHeader>
            <CardTitle>Antrean di Loket Saat Ini</CardTitle>
            <CardDescription>Antrean yang sedang dipanggil atau dilayani di loket yang dipilih.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            {!currentTicket ? (
              <p className='text-sm text-muted-foreground'>Belum ada antrean aktif di loket ini. Gunakan tombol panggil antrean berikutnya untuk melanjutkan.</p>
            ) : (
              <>
                <div className='rounded-2xl border bg-muted/30 p-4'>
                  <div className='flex items-center justify-between gap-3'>
                    <div>
                      <p className='text-sm text-muted-foreground'>Sedang dilayani</p>
                      <h2 className='text-3xl font-semibold'>{currentTicket.queue_code}</h2>
                    </div>
                    <Badge>{currentTicket.status}</Badge>
                  </div>
                  <p className='mt-2 text-sm text-muted-foreground'>Pengunjung: {currentTicket.visitor_name ?? 'Pengunjung langsung'}</p>
                  <p className='text-xs text-muted-foreground'>Loket {selectedCounter?.name ?? '-'} | Layanan {currentTicket.service?.name ?? '-'}</p>
                </div>

                <div className='grid gap-3 md:grid-cols-2'>
                  <Button className='gap-2' disabled={!canStart || startMutation.isPending} onClick={() => startMutation.mutate(currentTicket.id)}>
                    <Play className='size-4' />
                    {startMutation.isPending ? 'Memulai...' : 'Mulai layanan'}
                  </Button>
                  <Button className='gap-2' disabled={!canFinish || finishMutation.isPending} onClick={() => finishMutation.mutate(currentTicket.id)}>
                    <CheckCircle2 className='size-4' />
                    {finishMutation.isPending ? 'Menyelesaikan...' : 'Selesaikan layanan'}
                  </Button>
                </div>

                <div className='rounded-xl border bg-muted/30 p-3 text-sm text-muted-foreground'>
                  {getCurrentAntreanActionHint(currentTicket.status)}
                </div>

                <div className='space-y-2'>
                  <p className='text-sm font-medium'>Catatan selesai</p>
                  <Textarea value={finishNotes} onChange={(event) => setFinishNotes(event.target.value)} placeholder='Catatan penyelesaian layanan' />
                </div>
                <div className='space-y-2'>
                  <p className='text-sm font-medium'>Catatan lewati</p>
                  <Textarea value={skipNotes} onChange={(event) => setSkipNotes(event.target.value)} placeholder='Alasan skip antrean' />
                  <Button variant='outline' className='gap-2' disabled={!canSkip || skipMutation.isPending} onClick={() => skipMutation.mutate(currentTicket.id)}>
                    <SkipForward className='size-4' />
                    {skipMutation.isPending ? 'Melewati...' : 'Lewati antrean'}
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <div className='grid gap-4'>
          <Card>
            <CardHeader>
              <CardTitle>Pindahkan Antrean</CardTitle>
              <CardDescription>Pindahkan antrean aktif ke layanan atau loket lain bila diperlukan.</CardDescription>
            </CardHeader>
            <CardContent className='space-y-4'>
              {!currentTicket ? (
                <p className='text-sm text-muted-foreground'>Tidak ada antrean aktif yang bisa dipindahkan.</p>
              ) : (
                <>
                  <div className='grid gap-4 md:grid-cols-2'>
                    <div className='space-y-2'>
                      <p className='text-sm font-medium'>Layanan tujuan</p>
                      <ServiceSelect
                        value={transferServiceId == null ? '__empty__' : String(transferServiceId)}
                        onChange={(value) => setTransferServiceId(value === '__empty__' ? null : Number(value))}
                        placeholder='Tetap di layanan sekarang'
                        allowEmpty
                        emptyLabel='Tetap di layanan sekarang'
                      />
                    </div>
                    <div className='space-y-2'>
                      <p className='text-sm font-medium'>Loket tujuan</p>
                      <CounterSelect
                        value={transferCounterId == null ? '__empty__' : String(transferCounterId)}
                        onChange={(value) => setTransferCounterId(value === '__empty__' ? null : Number(value))}
                        placeholder='Kirim tanpa loket spesifik'
                        allowEmpty
                        emptyLabel='Kirim tanpa loket spesifik'
                        serviceId={transferServiceId ?? currentTicket.service_id}
                      />
                    </div>
                  </div>
                  <div className='space-y-2'>
                    <p className='text-sm font-medium'>Alasan pemindahan</p>
                    <Textarea value={transferReason} onChange={(event) => setTransferReason(event.target.value)} placeholder='Alasan pemindahan antrean' />
                  </div>
                  <Button variant='outline' className='gap-2' disabled={transferMutation.isPending || (!transferServiceId && !transferCounterId)} onClick={() => transferMutation.mutate(currentTicket.id)}>
                    <ArrowRightLeft className='size-4' />
                    {transferMutation.isPending ? 'Memindahkan...' : 'Pindahkan antrean'}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Aktivitas Terbaru</CardTitle>
              <CardDescription>Riwayat singkat perubahan antrean terbaru untuk membantu petugas memantau aktivitas.</CardDescription>
            </CardHeader>
            <CardContent className='space-y-3'>
              {operationalEvents.length === 0 ? (
                <p className='text-sm text-muted-foreground'>Belum ada event realtime terbaru untuk layanan yang dipilih.</p>
              ) : (
                operationalEvents.map((event, index) => (
                  <div key={`${event.event_id ?? index}-${event.occurred_at}`} className='rounded-xl border p-3'>
                    <div className='flex items-center justify-between gap-3'>
                      <div className='flex items-center gap-2'>
                        <ClipboardList className='size-4 text-primary' />
                        <p className='font-medium'>{event.queue_ticket?.queue_code ?? 'Perubahan antrean'}</p>
                      </div>
                      <Badge variant='outline'>{event.event_type}</Badge>
                    </div>
                    <p className='mt-1 text-sm text-muted-foreground'>{getRealtimeEventLabel(event)}</p>
                    <p className='text-xs text-muted-foreground'>{formatEventTime(event.occurred_at)}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ringkasan Antrean Menunggu</CardTitle>
          <CardDescription>Daftar antrean yang masih menunggu atau sudah check-in untuk layanan aktif.</CardDescription>
        </CardHeader>
        <CardContent className='grid gap-3 md:grid-cols-2 xl:grid-cols-4'>
          {waitingItems.length === 0 ? (
            <p className='text-sm text-muted-foreground'>Tidak ada antrean menunggu untuk layanan ini.</p>
          ) : (
            waitingItems.map((item) => (
              <div key={item.id} className='rounded-xl border p-4'>
                <div className='flex items-center justify-between'>
                  <p className='text-xl font-semibold'>{item.queue_code}</p>
                  <Badge variant='secondary'>{item.status}</Badge>
                </div>
                <p className='mt-2 text-sm text-muted-foreground'>{item.visitor_name ?? 'Pengunjung langsung'}</p>
                <p className='text-xs text-muted-foreground'>{item.channel} | {item.service?.name ?? '-'}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </PageShell>
  )
}

function getActionSummary(layananName: string | undefined, counterName: string | undefined, actionDisabled: boolean) {
  if (actionDisabled) {
    return 'Pilih layanan dan loket aktif untuk mulai memanggil antrean.'
  }

  return `Antrean berikutnya akan diarahkan ke ${counterName ?? 'loket terpilih'} untuk layanan ${layananName ?? 'aktif'}.`
}

function getCurrentAntreanActionHint(status: string) {
  if (status === 'CALLED') {
    return 'Antrean ini sudah dipanggil. Lanjutkan dengan mulai layanan saat pengunjung tiba di loket.'
  }

  if (status === 'SERVING') {
    return 'Layanan sedang berlangsung. Gunakan finish layanan saat selesai atau lewati antrean bila diperlukan.'
  }

  return 'Status antrean ini belum siap untuk tindakan berikutnya.'
}

function getRealtimeEventLabel(event: QueueRealtimePayload) {
  const queueCode = event.queue_ticket?.queue_code ?? 'Antrean'
  const counterName = event.queue_ticket?.counter?.name ?? 'tanpa loket'
  const layananName = event.queue_ticket?.service?.name ?? 'layanan aktif'

  if (event.event_type === 'CALLED') {
    return `${queueCode} dipanggil ke ${counterName} untuk ${layananName}.`
  }

  if (event.event_type === 'SERVING_STARTED') {
    return `${queueCode} mulai dilayani di ${counterName}.`
  }

  if (event.event_type === 'COMPLETED') {
    return `${queueCode} selesai dilayani.`
  }

  if (event.event_type === 'SKIPPED') {
    return `${queueCode} dilewati oleh petugas.`
  }

  if (event.event_type === 'TRANSFERRED') {
    return `${queueCode} dipindahkan ke alur layanan baru.`
  }

  return `${queueCode} menerima event ${event.event_type}.`
}

function formatEventTime(value: string) {
  return new Date(value).toLocaleString('id-ID')
}

