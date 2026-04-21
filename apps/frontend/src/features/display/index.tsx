import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Maximize, Minimize, Repeat2, Save, Settings2, Volume2, VolumeX } from 'lucide-react'
import { toast } from 'sonner'
import { LocationSelect } from '@/features/admin/components/location-select'
import { useQueueFeed } from '@/hooks/use-queue-feed'
import { fetchLocations } from '@/lib/api/locations'
import { fetchDisplaySettings, updateDisplaySettings } from '@/lib/api/display-settings'
import { fetchQueueTickets } from '@/lib/api/queue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { useSessionStore } from '@/stores/session-store'
import { DisplayScreen } from './screen'

const today = new Date().toISOString().slice(0, 10)
const defaultAnnouncementTemplate =
  'Nomor antrean {queue_code}{service_suffix}, silakan menuju {counter_name}.'
const displayLocationStorageKey = 'display-monitor-location'

function formatQueueCodeForSpeech(queueCode: string) {
  return queueCode
    .replace(/-/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => {
      if (/^[A-Za-z]+$/.test(part)) {
        return part.toUpperCase().split('').join(' ')
      }

      if (/^[0-9]+$/.test(part)) {
        return part.split('').join(' ')
      }

      return part
        .split('')
        .map((char) => (/[A-Za-z]/.test(char) ? char.toUpperCase() : char))
        .join(' ')
    })
    .join(', ')
}

function buildAnnouncementText(
  template: string,
  queueCode: string,
  counterName?: string | null,
  serviceName?: string | null
) {
  const spokenQueueCode = formatQueueCodeForSpeech(queueCode)
  const safeCounterName = counterName ?? 'loket yang ditentukan'
  const safeServiceName = serviceName ?? ''
  const serviceSuffix = serviceName ? ` untuk layanan ${serviceName}` : ''

  return template
    .replaceAll('{queue_code}', spokenQueueCode)
    .replaceAll('{counter_name}', safeCounterName)
    .replaceAll('{service_name}', safeServiceName)
    .replaceAll('{service_suffix}', serviceSuffix)
}

async function playAnnouncementTone() {
  const AudioContextClass =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext

  if (!AudioContextClass) {
    return
  }

  const context = new AudioContextClass()
  const oscillator = context.createOscillator()
  const gain = context.createGain()

  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(880, context.currentTime)
  gain.gain.setValueAtTime(0.001, context.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.28)

  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.start()
  oscillator.stop(context.currentTime + 0.3)

  await new Promise((resolve) => window.setTimeout(resolve, 320))
  await context.close()
}

function supportsSpeechSynthesis() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

function speakAnnouncement(text: string) {
  if (!supportsSpeechSynthesis()) {
    return
  }

  const utterance = new SpeechSynthesisUtterance(text)
  const voices = window.speechSynthesis.getVoices()
  const preferredVoice = voices.find((voice) => voice.lang.toLowerCase().startsWith('id'))

  if (preferredVoice) {
    utterance.voice = preferredVoice
    utterance.lang = preferredVoice.lang
  } else {
    utterance.lang = 'id-ID'
  }

  utterance.rate = 0.92
  utterance.pitch = 1
  utterance.volume = 1

  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
}

export function DisplayMonitorPage() {
  const queryClient = useQueryClient()
  const role = useSessionStore((state) => state.role)
  const isAdminViewer = role === 'tenant_admin' || role === 'super_admin'
  const isDisplayOperator = role === 'display_operator'
  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(null)
  const [audioEnabled, setAudioEnabled] = useState(false)
  const [announcementTemplate, setAnnouncementTemplate] = useState(defaultAnnouncementTemplate)
  const [displayTemplate, setDisplayTemplate] = useState<'CLASSIC' | 'FOCUS' | 'FORMAL' | 'BROADCAST'>('CLASSIC')
  const [lastAnnouncement, setLastAnnouncement] = useState<string | null>(null)
  const [isTestingAudio, setIsTestingAudio] = useState(false)
  const [isRepeatingAudio, setIsRepeatingAudio] = useState(false)
  const [repeatingQueueId, setRepeatingQueueId] = useState<number | null>(null)
  const [controlPanelOpen, setControlPanelOpen] = useState(false)
  const [focusMode, setFocusMode] = useState(isDisplayOperator)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const announcedEventIdsRef = useRef<Set<number>>(new Set())

  useEffect(() => {
    setFocusMode(isDisplayOperator)
  }, [isDisplayOperator])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    const storedLocationId = window.localStorage.getItem(displayLocationStorageKey)
    if (!storedLocationId) {
      return
    }

    const parsed = Number(storedLocationId)
    setSelectedLocationId(Number.isFinite(parsed) && parsed > 0 ? parsed : null)
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    if (selectedLocationId == null) {
      window.localStorage.removeItem(displayLocationStorageKey)
      return
    }

    window.localStorage.setItem(displayLocationStorageKey, String(selectedLocationId))
  }, [selectedLocationId])

  const locationsQuery = useQuery({ queryKey: ['locations', 'display'], queryFn: fetchLocations })
  const selectedLocation =
    (locationsQuery.data ?? []).find((location) => location.id === selectedLocationId) ?? null
  const hasSpeechSupport = supportsSpeechSynthesis()

  const displaySettingsQuery = useQuery({
    queryKey: ['display-settings', selectedLocationId],
    queryFn: () => fetchDisplaySettings(selectedLocationId),
  })

  const displaySettings = displaySettingsQuery.data
  const screenTitle = displaySettings?.screen_title ?? 'Layar Panggilan'
  const screenSubtitle =
    displaySettings?.screen_subtitle ?? 'Pantau antrean yang sedang dipanggil secara realtime.'
  const template = displaySettings?.template ?? displayTemplate
  const logoImageUrl = displaySettings?.logo_image_url ?? ''
  const bannerImageUrl = displaySettings?.banner_image_url ?? ''
  const backgroundImageUrl = displaySettings?.background_image_url ?? ''
  const primaryColor = displaySettings?.primary_color ?? '#0F172A'
  const accentColor = displaySettings?.accent_color ?? '#22C55E'
  const footerText = displaySettings?.footer_text ?? ''
  const showClock = displaySettings?.show_clock ?? true
  const showRecentCalls = displaySettings?.show_recent_calls ?? true
  const showStatusPanel = displaySettings?.show_status_panel ?? true
  const showPoweredBy = displaySettings?.show_powered_by ?? false

  useEffect(() => {
    if (!displaySettingsQuery.data) {
      return
    }

    setAudioEnabled(displaySettingsQuery.data.audio_enabled)
    setAnnouncementTemplate(
      displaySettingsQuery.data.announcement_template || defaultAnnouncementTemplate
    )
    setDisplayTemplate(displaySettingsQuery.data.template)
  }, [displaySettingsQuery.data])

  const saveSettingsMutation = useMutation({
    mutationFn: () =>
      updateDisplaySettings({
        location_id: selectedLocationId,
        announcement_template: announcementTemplate,
        audio_enabled: audioEnabled,
        screen_title: screenTitle,
        screen_subtitle: screenSubtitle,
        template,
        logo_image_url: logoImageUrl,
        banner_image_url: bannerImageUrl,
        background_image_url: backgroundImageUrl,
        primary_color: primaryColor,
        accent_color: accentColor,
        footer_text: footerText,
        show_clock: showClock,
        show_recent_calls: showRecentCalls,
        show_status_panel: showStatusPanel,
      }),
    onSuccess: (settings) => {
      queryClient.setQueryData(['display-settings', selectedLocationId], settings)
      toast.success('Pengaturan display berhasil disimpan.')
    },
  })

  const announce = useCallback(async (text: string) => {
    setLastAnnouncement(text)
    await playAnnouncementTone().catch(() => undefined)
    speakAnnouncement(text)
  }, [])

  const { driver, events: feed, isConnected } = useQueueFeed('tenants.1.displays', {
    limit: 12,
    onMessage: () => {
      void queryClient.invalidateQueries({ queryKey: ['display-board', today, selectedLocationId] })
    },
    queueDate: today,
    locationId: selectedLocationId ?? undefined,
  })

  const queueBoardQuery = useQuery({
    queryKey: ['display-board', today, selectedLocationId],
    queryFn: () =>
      fetchQueueTickets({
        locationId: selectedLocationId ?? undefined,
        queueDate: today,
        statuses: ['CALLED', 'SERVING', 'COMPLETED', 'SKIPPED'],
      }),
    refetchInterval: isConnected ? 15000 : 5000,
  })

  const queueItems = queueBoardQuery.data ?? []

  const activeCalls = useMemo(() => {
    return queueItems
      .filter((item) => item.status === 'CALLED' || item.status === 'SERVING')
      .sort((left, right) => {
        const leftTime = new Date(
          left.serving_started_at ?? left.called_at ?? left.updated_at ?? 0
        ).getTime()
        const rightTime = new Date(
          right.serving_started_at ?? right.called_at ?? right.updated_at ?? 0
        ).getTime()
        return rightTime - leftTime
      })
  }, [queueItems])

  const latestEvents = useMemo(() => {
    return queueItems
      .filter((item) => item.called_at || item.serving_started_at || item.completed_at || item.skipped_at)
      .sort((left, right) => {
        const leftTime = new Date(
          left.serving_started_at ??
            left.called_at ??
            left.completed_at ??
            left.skipped_at ??
            left.updated_at ??
            0
        ).getTime()
        const rightTime = new Date(
          right.serving_started_at ??
            right.called_at ??
            right.completed_at ??
            right.skipped_at ??
            right.updated_at ??
            0
        ).getTime()
        return rightTime - leftTime
      })
      .slice(0, 8)
  }, [queueItems])

  const currentCall = activeCalls[0] ?? null
  const currentCallAnnouncement = currentCall
    ? buildAnnouncementText(
        announcementTemplate,
        currentCall.queue_code,
        currentCall.counter?.name,
        currentCall.service?.name
      )
    : null

  const buildItemAnnouncement = useCallback(
    (item: (typeof queueItems)[number]) =>
      buildAnnouncementText(
        announcementTemplate,
        item.queue_code,
        item.counter?.name,
        item.service?.name
      ),
    [announcementTemplate, queueItems]
  )

  useEffect(() => {
    if (!audioEnabled) {
      return
    }

    const announcementEvent = feed.find(
      (event) =>
        event.event_type === 'CALLED' &&
        typeof event.event_id === 'number' &&
        !announcedEventIdsRef.current.has(event.event_id) &&
        event.queue_ticket?.queue_code
    )

    if (!announcementEvent?.queue_ticket || typeof announcementEvent.event_id !== 'number') {
      return
    }

    announcedEventIdsRef.current.add(announcementEvent.event_id)

    const announcementText = buildAnnouncementText(
      announcementTemplate,
      announcementEvent.queue_ticket.queue_code,
      announcementEvent.queue_ticket.counter?.name,
      announcementEvent.queue_ticket.service?.name
    )

    void announce(announcementText)
  }, [announce, announcementTemplate, audioEnabled, feed])

  useEffect(() => {
    if (typeof document === 'undefined') {
      return
    }

    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }

    handleFullscreenChange()
    document.addEventListener('fullscreenchange', handleFullscreenChange)

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
    }
  }, [])

  const handleTestAudio = async () => {
    setAudioEnabled(true)
    setIsTestingAudio(true)

    try {
      await announce(buildAnnouncementText(announcementTemplate, 'A-001', 'Loket 1', 'Pendaftaran'))
    } finally {
      setIsTestingAudio(false)
    }
  }

  const handleRepeatAnnouncement = async () => {
    if (!currentCallAnnouncement) {
      return
    }

    setAudioEnabled(true)
    setIsRepeatingAudio(true)

    try {
      await announce(currentCallAnnouncement)
    } finally {
      setIsRepeatingAudio(false)
    }
  }

  const handleRepeatItemAnnouncement = async (item: (typeof queueItems)[number]) => {
    setAudioEnabled(true)
    setRepeatingQueueId(item.id)

    try {
      await announce(buildItemAnnouncement(item))
    } finally {
      setRepeatingQueueId(null)
    }
  }

  const toggleFullscreen = async () => {
    if (typeof document === 'undefined') {
      return
    }

    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.()
      return
    }

    await document.exitFullscreen?.()
  }

  const currentTimeLabel = new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  })

  const statusPanelContent = (
    <>
      <div className='space-y-2 rounded-xl border border-zinc-800 p-3'>
        <p className='text-xs uppercase tracking-[0.25em] text-zinc-500'>Lokasi</p>
        <LocationSelect
          value={selectedLocationId == null ? '__empty__' : String(selectedLocationId)}
          onChange={(value) => setSelectedLocationId(value === '__empty__' ? null : Number(value))}
          placeholder='Pilih lokasi'
          allowEmpty
          emptyLabel='Semua lokasi'
        />
        <p className='text-xs text-zinc-500'>
          Tampilan ini akan mengikuti lokasi yang dipilih. Jika kosong, data ditampilkan untuk semua lokasi.
        </p>
      </div>
      <StatusRow label='Sumber pembaruan' value={<Badge variant='secondary'>{driver}</Badge>} />
      <StatusRow
        label='Koneksi'
        value={<Badge variant='secondary'>{isConnected ? 'Terhubung' : 'Menyambung ulang'}</Badge>}
      />
      <StatusRow
        label='Cakupan pengaturan'
        value={
          <Badge variant='secondary'>
            {displaySettingsQuery.data?.scope === 'location' ? 'Lokasi terpilih' : 'Semua lokasi'}
          </Badge>
        }
      />
      <StatusRow
        label='Berkala cadangan'
        value={<Badge variant='secondary'>{isConnected ? '15s' : '5s'}</Badge>}
      />
      <StatusRow label='Jumlah peristiwa' value={<Badge variant='secondary'>{feed.length}</Badge>} />
      <div className='flex items-center justify-between rounded-xl border border-zinc-800 p-3'>
        <span>Pengumuman suara</span>
        <Button
          type='button'
          variant={audioEnabled ? 'default' : 'outline'}
          size='sm'
          className='gap-2'
          onClick={() => setAudioEnabled((current) => !current)}
        >
          {audioEnabled ? <Volume2 className='size-4' /> : <VolumeX className='size-4' />}
          {audioEnabled ? 'Aktif' : 'Nonaktif'}
        </Button>
      </div>
      <Button
        type='button'
        variant='outline'
        className='w-full gap-2'
        disabled={isTestingAudio}
        onClick={() => void handleTestAudio()}
      >
        <Volume2 className='size-4' />
        {isTestingAudio ? 'Menguji suara...' : 'Uji suara'}
      </Button>
      <Button
        type='button'
        variant='outline'
        className='w-full gap-2'
        disabled={isRepeatingAudio || currentCallAnnouncement == null}
        onClick={() => void handleRepeatAnnouncement()}
      >
        <Repeat2 className='size-4' />
        {isRepeatingAudio ? 'Mengulang suara...' : 'Ulangi panggilan saat ini'}
      </Button>
      {isAdminViewer ? (
        <div className='rounded-xl border border-zinc-800 p-3 text-zinc-300'>
          <div className='flex items-center justify-between gap-3'>
            <p className='text-xs uppercase tracking-[0.25em] text-zinc-500'>Teks pengumuman</p>
            <Button
              type='button'
              size='sm'
              className='gap-2'
              disabled={saveSettingsMutation.isPending}
              onClick={() => saveSettingsMutation.mutate()}
            >
              <Save className='size-4' />
              {saveSettingsMutation.isPending ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </div>
          <Textarea
            value={announcementTemplate}
            onChange={(event) => setAnnouncementTemplate(event.target.value)}
            placeholder={defaultAnnouncementTemplate}
            className='mt-2 min-h-24 border-zinc-700 bg-zinc-950 text-zinc-100'
          />
          <p className='mt-2 text-xs text-zinc-500'>
            Gunakan penanda: {'{queue_code}'}, {'{service_name}'}, {'{service_suffix}'}, {'{counter_name}'}
          </p>
        </div>
      ) : (
        <div className='rounded-xl border border-zinc-800 p-3 text-zinc-300'>
          Tampilan ini tersambung ke pengaturan admin. Jika perlu ubah template suara atau desain layar,
          lakukan dari menu admin.
        </div>
      )}
      <div className='rounded-xl border border-zinc-800 p-3 text-zinc-300'>
        <p className='text-xs uppercase tracking-[0.25em] text-zinc-500'>Pengumuman terakhir</p>
        <p className='mt-2'>{lastAnnouncement ?? 'Belum ada pengumuman yang diputar pada sesi ini.'}</p>
      </div>
      <div className='rounded-xl border border-zinc-800 p-3'>
        {hasSpeechSupport
          ? 'Browser ini mendukung pembacaan suara. Sistem akan memutar bunyi singkat lalu membacakan nomor antrean.'
          : 'Browser ini tidak mendukung pembacaan suara. Sistem tetap memutar bunyi singkat, tetapi tidak membacakan teks.'}
      </div>
    </>
  )

  const recentCalls = latestEvents.map((item) => {
    const occurredAt =
      item.serving_started_at ??
      item.called_at ??
      item.completed_at ??
      item.skipped_at ??
      item.updated_at

    return {
      id: item.id,
      status: item.status,
      queueCode: item.queue_code,
      counterName: item.counter?.name ?? 'Belum ada loket',
      occurredAtLabel: occurredAt ? new Date(occurredAt).toLocaleTimeString('id-ID') : '-',
      action: (
        <Button
          type='button'
          variant='outline'
          size='sm'
          className='w-full gap-2 border-zinc-700 bg-zinc-950 text-zinc-100 hover:bg-zinc-900'
          disabled={repeatingQueueId === item.id}
          onClick={() => void handleRepeatItemAnnouncement(item)}
        >
          <Repeat2 className='size-4' />
          {repeatingQueueId === item.id ? 'Mengulang...' : 'Ulangi'}
        </Button>
      ),
    }
  })

  return (
    <div className='relative flex flex-1 flex-col'>
      <div className='mb-3 flex items-center justify-end gap-2'>
        <Button
          type='button'
          variant={focusMode ? 'default' : 'outline'}
          size='sm'
          className='gap-2 rounded-full border-zinc-700 bg-zinc-900/90 text-zinc-100 hover:bg-zinc-800'
          onClick={() => setFocusMode((current) => !current)}
        >
          {focusMode ? 'Mode fokus aktif' : 'Mode fokus'}
        </Button>
        <Button
          type='button'
          variant='outline'
          size='icon'
          className='rounded-full border-zinc-700 bg-zinc-900/90 text-zinc-100 hover:bg-zinc-800'
          onClick={() => void toggleFullscreen()}
          aria-label={isFullscreen ? 'Keluar fullscreen' : 'Masuk fullscreen'}
        >
          {isFullscreen ? <Minimize className='size-4' /> : <Maximize className='size-4' />}
        </Button>
        <Sheet open={controlPanelOpen} onOpenChange={setControlPanelOpen}>
          <SheetTrigger asChild>
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='gap-2 rounded-full border-zinc-700 bg-zinc-900/90 text-zinc-100 hover:bg-zinc-800'
            >
              <Settings2 className='size-4' />
              Kontrol layar
            </Button>
          </SheetTrigger>
          <SheetContent className='overflow-y-auto border-zinc-800 bg-zinc-950 text-zinc-50 sm:max-w-md'>
            <SheetHeader className='text-left'>
              <SheetTitle className='text-zinc-50'>Kontrol layar panggil</SheetTitle>
              <SheetDescription className='text-zinc-400'>
                Ubah kontrol operasional tanpa mengganggu tampilan utama monitor.
              </SheetDescription>
            </SheetHeader>
            <div className='space-y-3 px-4 pb-6 text-sm text-zinc-400'>
              {statusPanelContent}
            </div>
          </SheetContent>
        </Sheet>
      </div>

      <DisplayScreen
        title={screenTitle}
        subtitle={screenSubtitle}
        template={template}
        logoImageUrl={logoImageUrl}
        bannerImageUrl={bannerImageUrl}
        backgroundImageUrl={backgroundImageUrl}
        primaryColor={primaryColor}
        accentColor={accentColor}
        footerText={footerText}
        showClock={showClock}
        showRecentCalls={showRecentCalls}
        showStatusPanel={false}
        showPoweredBy={showPoweredBy}
        currentTimeLabel={currentTimeLabel}
        currentCall={
          currentCall
            ? {
                queueCode: currentCall.queue_code,
                counterName: currentCall.counter?.name ?? 'Belum ada loket',
                serviceName: currentCall.service?.name ?? 'Belum ada layanan',
              }
            : null
        }
        scopeLabel={selectedLocation?.name ?? 'Semua lokasi aktif'}
        statusPanelContent={statusPanelContent}
        recentCalls={recentCalls}
        recentCallsEmptyLabel={
          queueBoardQuery.isLoading
            ? 'Memuat panggilan terbaru...'
            : 'Belum ada panggilan atau penyelesaian antrean hari ini.'
        }
      />
    </div>
  )
}

function StatusRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className='flex items-center justify-between rounded-xl border border-zinc-800 p-3'>
      <span>{label}</span>
      {value}
    </div>
  )
}
