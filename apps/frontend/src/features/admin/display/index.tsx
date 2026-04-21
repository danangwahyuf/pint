import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ImageUp, Palette, Save } from 'lucide-react'
import { toast } from 'sonner'
import { LocationSelect } from '@/features/admin/components/location-select'
import { fetchDisplaySettings, updateDisplaySettings, uploadDisplayAsset } from '@/lib/api/display-settings'
import { PageShell } from '@/components/page-shell'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { type ChangeEvent, useRef } from 'react'
import { DisplayScreen } from '@/features/display/screen'

const defaultAnnouncementTemplate =
  'Nomor antrean {queue_code}{service_suffix}, silakan menuju {counter_name}.'
const displayTemplates = [
  { value: 'CLASSIC', label: 'Klasik', description: 'Tampilan seimbang untuk monitor umum.' },
  { value: 'FOCUS', label: 'Fokus', description: 'Nomor antrean lebih dominan dan minim gangguan.' },
  { value: 'FORMAL', label: 'Formal', description: 'Nuansa lebih resmi untuk kantor atau instansi.' },
  { value: 'BROADCAST', label: 'Broadcast', description: 'Gaya layar besar dengan fokus nomor dan loket.' },
] as const

export function AdminDisplaySettingsPage() {
  const queryClient = useQueryClient()
  const logoInputRef = useRef<HTMLInputElement | null>(null)
  const bannerInputRef = useRef<HTMLInputElement | null>(null)
  const backgroundInputRef = useRef<HTMLInputElement | null>(null)
  const [activeTab, setActiveTab] = useState<'settings' | 'preview'>('settings')
  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(null)
  const [screenTitle, setScreenTitle] = useState('Layar Panggilan')
  const [screenSubtitle, setScreenSubtitle] = useState('Pantau antrean yang sedang dipanggil secara realtime.')
  const [template, setTemplate] = useState<'CLASSIC' | 'FOCUS' | 'FORMAL' | 'BROADCAST'>('CLASSIC')
  const [logoImageUrl, setLogoImageUrl] = useState('')
  const [bannerImageUrl, setBannerImageUrl] = useState('')
  const [backgroundImageUrl, setBackgroundImageUrl] = useState('')
  const [primaryColor, setPrimaryColor] = useState('#0F172A')
  const [accentColor, setAccentColor] = useState('#22C55E')
  const [footerText, setFooterText] = useState('')
  const [showClock, setShowClock] = useState(true)
  const [showRecentCalls, setShowRecentCalls] = useState(true)
  const [showStatusPanel, setShowStatusPanel] = useState(true)
  const [showPoweredBy, setShowPoweredBy] = useState(false)
  const [audioEnabled, setAudioEnabled] = useState(false)
  const [announcementTemplate, setAnnouncementTemplate] = useState(defaultAnnouncementTemplate)

  const settingsQuery = useQuery({
    queryKey: ['display-settings', 'admin', selectedLocationId],
    queryFn: () => fetchDisplaySettings(selectedLocationId),
  })

  useEffect(() => {
    if (!settingsQuery.data) {
      return
    }

    setScreenTitle(settingsQuery.data.screen_title)
    setScreenSubtitle(settingsQuery.data.screen_subtitle)
    setTemplate(settingsQuery.data.template)
    setLogoImageUrl(settingsQuery.data.logo_image_url)
    setBannerImageUrl(settingsQuery.data.banner_image_url)
    setBackgroundImageUrl(settingsQuery.data.background_image_url)
    setPrimaryColor(settingsQuery.data.primary_color)
    setAccentColor(settingsQuery.data.accent_color)
    setFooterText(settingsQuery.data.footer_text)
    setShowClock(settingsQuery.data.show_clock)
    setShowRecentCalls(settingsQuery.data.show_recent_calls)
    setShowStatusPanel(settingsQuery.data.show_status_panel)
    setShowPoweredBy(settingsQuery.data.show_powered_by)
    setAudioEnabled(settingsQuery.data.audio_enabled)
    setAnnouncementTemplate(settingsQuery.data.announcement_template)
  }, [settingsQuery.data])

  const saveMutation = useMutation({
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
        show_powered_by: showPoweredBy,
      }),
    onSuccess: (settings) => {
      queryClient.setQueryData(['display-settings', 'admin', selectedLocationId], settings)
      queryClient.setQueryData(['display-settings', selectedLocationId], settings)
      toast.success('Pengaturan layar panggil berhasil disimpan.')
    },
  })

  const uploadAssetMutation = useMutation({
    mutationFn: ({ assetType, file }: { assetType: 'logo' | 'banner' | 'background'; file: File }) => uploadDisplayAsset(assetType, file),
    onSuccess: (result) => {
      queryClient.setQueryData(['display-settings', 'admin', selectedLocationId], result.settings)
      queryClient.setQueryData(['display-settings', selectedLocationId], result.settings)

      if (result.asset_type === 'logo') {
        setLogoImageUrl(result.asset_url)
      } else if (result.asset_type === 'banner') {
        setBannerImageUrl(result.asset_url)
      } else {
        setBackgroundImageUrl(result.asset_url)
      }

      toast.success('Aset layar panggil berhasil diunggah.')
    },
  })

  const displayUrl = useMemo(() => {
    if (typeof window === 'undefined') {
      return '/display'
    }

    return new URL('/display', window.location.origin).toString()
  }, [])

  function handleAssetSelected(assetType: 'logo' | 'banner' | 'background', event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    uploadAssetMutation.mutate({ assetType, file })
    event.target.value = ''
  }

  return (
    <PageShell
      title='Layar Panggil'
      description='Atur login display biasa, desain layar panggil, panel yang tampil, dan teks pengumuman suara.'
      actions={
        <Button type='button' onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
          <Save className='size-4' />
          {saveMutation.isPending ? 'Menyimpan...' : 'Simpan'}
        </Button>
      }
    >
      <div className='space-y-4'>
        <div className='inline-flex rounded-2xl border border-slate-200 bg-slate-50 p-1'>
          <button
            type='button'
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${activeTab === 'settings' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500'}`}
            onClick={() => setActiveTab('settings')}
          >
            Pengaturan
          </button>
          <button
            type='button'
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${activeTab === 'preview' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500'}`}
            onClick={() => setActiveTab('preview')}
          >
            Preview
          </button>
        </div>

        {activeTab === 'settings' ? (
          <div className='space-y-4'>
            <Card>
              <CardHeader>
                <CardTitle>Tampilan Layar</CardTitle>
                <CardDescription>Pengaturan ini dipakai oleh akun login `display_operator` saat membuka halaman layar panggil.</CardDescription>
              </CardHeader>
              <CardContent className='space-y-6'>
                <div className='grid gap-4 md:grid-cols-2'>
                  <div className='space-y-2'>
                    <p className='text-sm font-medium text-slate-800'>Judul layar</p>
                    <Input value={screenTitle} onChange={(event) => setScreenTitle(event.target.value)} placeholder='Contoh: Layar Panggilan Utama' />
                  </div>
                  <div className='space-y-2'>
                    <p className='text-sm font-medium text-slate-800'>Footer</p>
                    <Input value={footerText} onChange={(event) => setFooterText(event.target.value)} placeholder='Contoh: Harap menunggu hingga nomor dipanggil' />
                  </div>
                </div>

                <div className='space-y-2'>
                  <p className='text-sm font-medium text-slate-800'>Subjudul</p>
                  <Textarea value={screenSubtitle} onChange={(event) => setScreenSubtitle(event.target.value)} className='min-h-20' placeholder='Kalimat singkat yang tampil di bagian atas layar.' />
                </div>

                <div className='space-y-3 rounded-2xl border border-slate-200 p-4'>
                  <div className='flex items-center gap-2 text-sm font-medium text-slate-700'>
                    <Palette className='size-4' />
                    Template layar
                  </div>
                  <div className='grid gap-3 md:grid-cols-2 xl:grid-cols-4'>
                    {displayTemplates.map((option) => {
                      const isActive = template === option.value

                      return (
                        <button
                          key={option.value}
                          type='button'
                          className={`rounded-2xl border p-4 text-left transition ${isActive ? 'border-sky-300 bg-sky-50 shadow-sm' : 'border-slate-200 bg-white hover:border-slate-300'}`}
                          onClick={() => setTemplate(option.value)}
                        >
                          <p className='text-sm font-semibold text-slate-950'>{option.label}</p>
                          <p className='mt-1 text-xs text-slate-500'>{option.description}</p>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className='grid gap-4 md:grid-cols-3'>
                  <div className='space-y-2'>
                    <p className='text-sm font-medium text-slate-800'>Logo URL</p>
                    <Input value={logoImageUrl} onChange={(event) => setLogoImageUrl(event.target.value)} placeholder='https://.../logo.png' />
                    <input ref={logoInputRef} type='file' accept='image/*' className='hidden' onChange={(event) => handleAssetSelected('logo', event)} />
                    <Button type='button' variant='outline' className='w-full' disabled={uploadAssetMutation.isPending} onClick={() => logoInputRef.current?.click()}>
                      <ImageUp className='size-4' />
                      Upload logo
                    </Button>
                  </div>
                  <div className='space-y-2'>
                    <p className='text-sm font-medium text-slate-800'>Banner URL</p>
                    <Input value={bannerImageUrl} onChange={(event) => setBannerImageUrl(event.target.value)} placeholder='https://.../banner.jpg' />
                    <input ref={bannerInputRef} type='file' accept='image/*' className='hidden' onChange={(event) => handleAssetSelected('banner', event)} />
                    <Button type='button' variant='outline' className='w-full' disabled={uploadAssetMutation.isPending} onClick={() => bannerInputRef.current?.click()}>
                      <ImageUp className='size-4' />
                      Upload banner
                    </Button>
                  </div>
                  <div className='space-y-2'>
                    <p className='text-sm font-medium text-slate-800'>Background URL</p>
                    <Input value={backgroundImageUrl} onChange={(event) => setBackgroundImageUrl(event.target.value)} placeholder='https://.../background.jpg' />
                    <input ref={backgroundInputRef} type='file' accept='image/*' className='hidden' onChange={(event) => handleAssetSelected('background', event)} />
                    <Button type='button' variant='outline' className='w-full' disabled={uploadAssetMutation.isPending} onClick={() => backgroundInputRef.current?.click()}>
                      <ImageUp className='size-4' />
                      Upload background
                    </Button>
                  </div>
                </div>

                <div className='grid gap-4 md:grid-cols-2'>
                  <ColorInput label='Warna utama' value={primaryColor} onChange={setPrimaryColor} />
                  <ColorInput label='Warna aksen' value={accentColor} onChange={setAccentColor} />
                </div>

                <div className='space-y-3 rounded-2xl border border-slate-200 p-4'>
                  <div className='flex items-center gap-2 text-sm font-medium text-slate-700'>
                    <Palette className='size-4' />
                    Panel yang ditampilkan
                  </div>
                  <SwitchRow label='Tampilkan jam di layar' checked={showClock} onCheckedChange={setShowClock} />
                  <SwitchRow label='Tampilkan daftar panggilan terbaru' checked={showRecentCalls} onCheckedChange={setShowRecentCalls} />
                  <SwitchRow label='Tampilkan powered by Antreo' checked={showPoweredBy} onCheckedChange={setShowPoweredBy} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Pengumuman Suara</CardTitle>
                <CardDescription>Pengaturan ini bisa dibuat umum untuk semua lokasi atau khusus lokasi tertentu.</CardDescription>
              </CardHeader>
              <CardContent className='space-y-4'>
                <div className='space-y-2'>
                  <p className='text-sm font-medium text-slate-800'>Cakupan lokasi</p>
                  <LocationSelect
                    value={selectedLocationId == null ? '__empty__' : String(selectedLocationId)}
                    onChange={(value) => setSelectedLocationId(value === '__empty__' ? null : Number(value))}
                    placeholder='Pilih lokasi'
                    allowEmpty
                    emptyLabel='Semua lokasi'
                  />
                </div>

                <SwitchRow label='Aktifkan pengumuman suara' checked={audioEnabled} onCheckedChange={setAudioEnabled} />

                <div className='space-y-2'>
                  <p className='text-sm font-medium text-slate-800'>Template pengumuman</p>
                  <Textarea
                    value={announcementTemplate}
                    onChange={(event) => setAnnouncementTemplate(event.target.value)}
                    className='min-h-24'
                    placeholder={defaultAnnouncementTemplate}
                  />
                  <p className='text-xs text-slate-500'>Gunakan penanda: {'{queue_code}'}, {'{service_name}'}, {'{service_suffix}'}, {'{counter_name}'}</p>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className='space-y-4'>
            <Card>
              <CardHeader>
                <CardTitle>Preview Layar</CardTitle>
                <CardDescription>Preview ini memakai struktur layar yang sama dengan hasil `/display`.</CardDescription>
              </CardHeader>
              <CardContent>
                <DisplayDesignPreview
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
                  showStatusPanel={showStatusPanel}
                  showPoweredBy={showPoweredBy}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Akses Layar</CardTitle>
                <CardDescription>Layar panggil memakai login biasa. Gunakan akun role `DISPLAY_OPERATOR` untuk membuka halaman ini di monitor.</CardDescription>
              </CardHeader>
              <CardContent className='space-y-3'>
                <div className='rounded-2xl border bg-slate-50 p-3 text-sm text-slate-600'>
                  <p className='font-medium text-slate-900'>URL layar panggil</p>
                  <p className='mt-1 break-all'>{displayUrl}</p>
                </div>
                <a
                  href={displayUrl}
                  target='_blank'
                  rel='noreferrer'
                  className='inline-flex items-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800'
                >
                  Buka layar panggil
                </a>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </PageShell>
  )
}

function ColorInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className='space-y-2'>
      <p className='text-sm font-medium text-slate-800'>{label}</p>
      <div className='flex gap-3'>
        <Input type='color' className='h-11 w-16 rounded-xl p-1' value={value} onChange={(event) => onChange(event.target.value)} />
        <Input className='font-mono uppercase' value={value} onChange={(event) => onChange(event.target.value)} />
      </div>
    </div>
  )
}

function SwitchRow({
  label,
  checked,
  onCheckedChange,
}: {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className='flex items-center justify-between gap-4 rounded-xl border border-slate-200 px-3 py-2.5'>
      <p className='text-sm text-slate-700'>{label}</p>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  )
}

function DisplayDesignPreview({
  title,
  subtitle,
  template,
  logoImageUrl,
  bannerImageUrl,
  backgroundImageUrl,
  primaryColor,
  accentColor,
  footerText,
  showClock,
  showRecentCalls,
  showStatusPanel,
  showPoweredBy,
}: {
  title: string
  subtitle: string
  template: 'CLASSIC' | 'FOCUS' | 'FORMAL' | 'BROADCAST'
  logoImageUrl: string
  bannerImageUrl: string
  backgroundImageUrl: string
  primaryColor: string
  accentColor: string
  footerText: string
  showClock: boolean
  showRecentCalls: boolean
  showStatusPanel: boolean
  showPoweredBy: boolean
}) {
  return (
    <div className='overflow-hidden rounded-[1.75rem] border border-slate-200 bg-zinc-950 p-3 shadow-[0_18px_40px_rgba(15,23,42,0.12)]'>
      <DisplayScreen
        title={title || 'Layar Panggilan'}
        subtitle={subtitle || 'Pantau antrean yang sedang dipanggil secara realtime.'}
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
        currentTimeLabel='14:25'
        currentCall={{
          queueCode: 'A-023',
          counterName: 'Loket 2',
          serviceName: 'Administrasi Kependudukan',
        }}
        scopeLabel='Main Hall'
        statusPanelContent={
          <>
            {['Lokasi: Main Hall', 'Koneksi: Terhubung', 'Suara: Aktif', 'Refresh: 15s'].map((item) => (
              <div key={item} className='rounded-xl border border-zinc-800 p-3 text-zinc-300'>
                {item}
              </div>
            ))}
          </>
        }
        recentCalls={[
          { id: 1, status: 'SERVING', queueCode: 'A-021', counterName: 'Loket 1', occurredAtLabel: '14:18' },
          { id: 2, status: 'CALLED', queueCode: 'A-022', counterName: 'Loket 3', occurredAtLabel: '14:20' },
          { id: 3, status: 'CALLED', queueCode: 'A-020', counterName: 'Loket 2', occurredAtLabel: '14:16' },
        ]}
        recentCallsEmptyLabel='Belum ada panggilan terbaru.'
      />
    </div>
  )
}
