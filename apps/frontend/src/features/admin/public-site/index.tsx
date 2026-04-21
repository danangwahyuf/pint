import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Globe, ImageUp, Megaphone, Palette, Phone, Save } from 'lucide-react'
import { type ChangeEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import {
  fetchPublicSiteSettings,
  getDefaultPublicSiteSettingsFormValues,
  mapPublicSiteSettingsToFormValues,
  publicSiteTemplates,
  uploadPublicSiteAsset,
  updatePublicSiteSettings,
  type PublicSiteSettingsFormValues,
} from '@/lib/api/public-site-settings'
import { fetchServices, type ServiceRecord } from '@/lib/api/services'
import { getTenantPublicBookingUrl } from '@/lib/api/tenants'
import { PageShell } from '@/components/page-shell'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useSessionStore } from '@/stores/session-store'

const publicSiteSettingsSchema = z.object({
  template: z.enum(['MINIMAL', 'BANNER', 'INFORMATION', 'FORMAL']),
  title: z.string(),
  subtitle: z.string(),
  banner_image_url: z.string(),
  logo_image_url: z.string(),
  primary_color: z.string().regex(/^#[A-Fa-f0-9]{6}$/, 'Gunakan format warna hex, misalnya #2563EB'),
  accent_color: z.string().regex(/^#[A-Fa-f0-9]{6}$/, 'Gunakan format warna hex, misalnya #0EA5E9'),
  announcement: z.string(),
  requirements: z.string(),
  contact_label: z.string(),
  contact_phone: z.string(),
  address: z.string(),
  operational_info: z.string(),
  show_powered_by: z.boolean(),
})

export function AdminPublicSitePage() {
  const queryClient = useQueryClient()
  const tenantCode = useSessionStore((state) => state.tenantCode)
  const bannerInputRef = useRef<HTMLInputElement | null>(null)
  const logoInputRef = useRef<HTMLInputElement | null>(null)
  const [activeTab, setActiveTab] = useState<'settings' | 'preview'>('settings')
  const form = useForm<PublicSiteSettingsFormValues>({
    resolver: zodResolver(publicSiteSettingsSchema),
    defaultValues: getDefaultPublicSiteSettingsFormValues(),
  })

  const settingsQuery = useQuery({
    queryKey: ['public-site-settings', 'admin'],
    queryFn: () => fetchPublicSiteSettings(),
  })
  const servicesQuery = useQuery({
    queryKey: ['services', 'public-site-preview'],
    queryFn: fetchServices,
  })

  useEffect(() => {
    if (!settingsQuery.data) {
      return
    }

    form.reset(mapPublicSiteSettingsToFormValues(settingsQuery.data))
  }, [form, settingsQuery.data])

  const saveMutation = useMutation({
    mutationFn: updatePublicSiteSettings,
    onSuccess: (settings) => {
      queryClient.setQueryData(['public-site-settings', 'admin'], settings)
      if (tenantCode) {
        queryClient.setQueryData(['public-site-settings', tenantCode], settings)
      }
      toast.success('Pengaturan situs publik berhasil disimpan.')
    },
  })

  const uploadAssetMutation = useMutation({
    mutationFn: ({ assetType, file }: { assetType: 'banner' | 'logo'; file: File }) => uploadPublicSiteAsset(assetType, file),
    onSuccess: (result) => {
      queryClient.setQueryData(['public-site-settings', 'admin'], result.settings)
      if (tenantCode) {
        queryClient.setQueryData(['public-site-settings', tenantCode], result.settings)
      }

      const fieldName = result.asset_type === 'banner' ? 'banner_image_url' : 'logo_image_url'
      form.setValue(fieldName, result.asset_url, { shouldDirty: true })
      toast.success(`${result.asset_type === 'banner' ? 'Banner' : 'Logo'} berhasil diunggah.`)
    },
  })

  const template = form.watch('template')
  const title = form.watch('title')
  const subtitle = form.watch('subtitle')
  const bannerImageUrl = form.watch('banner_image_url')
  const logoImageUrl = form.watch('logo_image_url')
  const primaryColor = form.watch('primary_color')
  const accentColor = form.watch('accent_color')
  const announcement = form.watch('announcement')
  const requirements = form.watch('requirements')
  const contactLabel = form.watch('contact_label')
  const contactPhone = form.watch('contact_phone')
  const address = form.watch('address')
  const operationalInfo = form.watch('operational_info')
  const showPoweredBy = form.watch('show_powered_by')
  const showBrandFields = template === 'BANNER' || template === 'FORMAL'
  const showColorFields = template !== 'MINIMAL'
  const showInformationFields = template === 'INFORMATION' || template === 'FORMAL'
  const showAnnouncementField = template !== 'MINIMAL'
  const previewTitle = title.trim() || settingsQuery.data?.tenant_name || 'Situs Publik Tenant'
  const previewSubtitle = subtitle.trim() || 'Pilih tanggal kunjungan dan layanan yang tersedia.'
  const publicBookingUrl = tenantCode ? buildAbsoluteUrl(getTenantPublicBookingUrl(tenantCode)) : '-'
  const previewServices = useMemo(() => {
    const services = (servicesQuery.data ?? [])
      .filter((service) => service.status === 'ACTIVE' && ['BOOKING', 'HYBRID'].includes(service.queue_mode))
      .slice(0, 2)

    if (services.length > 0) {
      return services
    }

    return (servicesQuery.data ?? []).filter((service) => service.status === 'ACTIVE').slice(0, 2)
  }, [servicesQuery.data])

  function handleAssetSelected(assetType: 'banner' | 'logo', event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    uploadAssetMutation.mutate({ assetType, file })
    event.target.value = ''
  }

  return (
    <PageShell
      title='Pengaturan Situs Publik'
      description='Atur template tampilan booking publik, warna utama, banner, dan informasi tenant yang ditampilkan ke pengunjung.'
      actions={
        <Button type='button' onClick={form.handleSubmit((values) => saveMutation.mutate(values))} disabled={saveMutation.isPending}>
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
          <Card>
            <CardHeader>
              <CardTitle>Konfigurasi Tampilan</CardTitle>
              <CardDescription>Pilih template, lalu isi hanya bagian yang memang dipakai oleh template tersebut.</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form className='space-y-6' onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}>
                  <div className='space-y-3'>
                    <div className='flex items-center gap-2 text-sm font-medium text-slate-700'>
                      <Globe className='size-4' />
                      Template
                    </div>
                    <div className='grid gap-3 md:grid-cols-2 xl:grid-cols-4'>
                      {publicSiteTemplates.map((option) => {
                        const isActive = template === option.value
                        return (
                          <button
                            key={option.value}
                            type='button'
                            className={`rounded-2xl border p-4 text-left transition ${isActive ? 'border-sky-300 bg-sky-50 shadow-sm' : 'border-slate-200 bg-white hover:border-slate-300'}`}
                            onClick={() => form.setValue('template', option.value, { shouldDirty: true })}
                          >
                            <p className='text-sm font-semibold text-slate-950'>{option.label}</p>
                            <p className='mt-1 text-xs text-slate-500'>{option.description}</p>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className='grid gap-4 md:grid-cols-2'>
                    <FormField control={form.control} name='title' render={({ field }) => (
                      <FormItem>
                        <FormLabel>Judul halaman</FormLabel>
                        <FormControl><Input placeholder='Contoh: Antrean Online Mall Pelayanan' {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name='subtitle' render={({ field }) => (
                      <FormItem>
                        <FormLabel>Subjudul</FormLabel>
                        <FormControl><Input placeholder='Kalimat singkat pembuka untuk pengunjung' {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  <div className='rounded-2xl border border-slate-200 p-4'>
                    <FormField
                      control={form.control}
                      name='show_powered_by'
                      render={({ field }) => (
                        <FormItem className='flex items-center justify-between gap-4'>
                          <div className='space-y-1'>
                            <FormLabel>Tampilkan powered by Antreo</FormLabel>
                            <p className='text-sm text-slate-500'>Tampilkan label kecil branding Antreo di bagian bawah situs publik.</p>
                          </div>
                          <FormControl>
                            <Switch checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>

                  {showBrandFields ? (
                    <div className='space-y-4 rounded-2xl border border-slate-200 p-4'>
                      <div className='flex items-center gap-2 text-sm font-medium text-slate-700'>
                        <ImageUp className='size-4' />
                        Aset visual
                      </div>
                      <div className='grid gap-4 md:grid-cols-2'>
                        <FormField control={form.control} name='banner_image_url' render={({ field }) => (
                          <FormItem>
                            <FormLabel>Banner</FormLabel>
                            <FormControl>
                              <div className='space-y-2'>
                                <Input placeholder='https://.../banner.jpg' {...field} />
                                <div className='flex flex-wrap items-center gap-2'>
                                  <input
                                    ref={bannerInputRef}
                                    type='file'
                                    accept='image/*'
                                    className='hidden'
                                    onChange={(event) => handleAssetSelected('banner', event)}
                                  />
                                  <Button
                                    type='button'
                                    variant='outline'
                                    onClick={() => bannerInputRef.current?.click()}
                                    disabled={uploadAssetMutation.isPending}
                                  >
                                    <ImageUp className='size-4' />
                                    Upload banner
                                  </Button>
                                  <p className='text-xs text-slate-500'>Atau isi URL gambar manual.</p>
                                </div>
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={form.control} name='logo_image_url' render={({ field }) => (
                          <FormItem>
                            <FormLabel>Logo</FormLabel>
                            <FormControl>
                              <div className='space-y-2'>
                                <Input placeholder='https://.../logo.png' {...field} />
                                <div className='flex flex-wrap items-center gap-2'>
                                  <input
                                    ref={logoInputRef}
                                    type='file'
                                    accept='image/*'
                                    className='hidden'
                                    onChange={(event) => handleAssetSelected('logo', event)}
                                  />
                                  <Button
                                    type='button'
                                    variant='outline'
                                    onClick={() => logoInputRef.current?.click()}
                                    disabled={uploadAssetMutation.isPending}
                                  >
                                    <ImageUp className='size-4' />
                                    Upload logo
                                  </Button>
                                  <p className='text-xs text-slate-500'>Atau isi URL gambar manual.</p>
                                </div>
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                    </div>
                  ) : null}

                  {showColorFields ? (
                    <div className='space-y-3 rounded-2xl border border-slate-200 p-4'>
                      <div className='flex items-center gap-2 text-sm font-medium text-slate-700'>
                        <Palette className='size-4' />
                        Warna utama
                      </div>
                      <div className='grid gap-4 md:grid-cols-2'>
                        <ColorField form={form} name='primary_color' label='Primary color' />
                        <ColorField form={form} name='accent_color' label='Accent color' />
                      </div>
                    </div>
                  ) : null}

                  {showInformationFields ? (
                    <div className='space-y-4 rounded-2xl border border-slate-200 p-4'>
                      <div className='flex items-center gap-2 text-sm font-medium text-slate-700'>
                        <Phone className='size-4' />
                        Informasi tambahan
                      </div>
                      <div className='grid gap-4 md:grid-cols-2'>
                        <FormField control={form.control} name='contact_label' render={({ field }) => (
                          <FormItem>
                            <FormLabel>Label kontak</FormLabel>
                            <FormControl><Input placeholder='Contoh: WhatsApp' {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={form.control} name='contact_phone' render={({ field }) => (
                          <FormItem>
                            <FormLabel>Nomor kontak</FormLabel>
                            <FormControl><Input placeholder='08xxxxxxxxxx' {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>

                      <div className='grid gap-4 md:grid-cols-2'>
                        <FormField control={form.control} name='address' render={({ field }) => (
                          <FormItem>
                            <FormLabel>Alamat singkat</FormLabel>
                            <FormControl><Input placeholder='Alamat yang ditampilkan ke publik' {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={form.control} name='operational_info' render={({ field }) => (
                          <FormItem>
                            <FormLabel>Info operasional</FormLabel>
                            <FormControl><Input placeholder='Contoh: Senin - Jumat, 08.00 - 15.00' {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>

                      <FormField control={form.control} name='requirements' render={({ field }) => (
                        <FormItem>
                          <FormLabel>Persyaratan</FormLabel>
                          <FormControl><Textarea className='min-h-28' placeholder='Persyaratan atau dokumen yang perlu dibawa' {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                    </div>
                  ) : null}

                  {showAnnouncementField ? (
                    <div className='space-y-3 rounded-2xl border border-slate-200 p-4'>
                      <div className='flex items-center gap-2 text-sm font-medium text-slate-700'>
                        <Megaphone className='size-4' />
                        Pengumuman
                      </div>
                      <FormField control={form.control} name='announcement' render={({ field }) => (
                        <FormItem>
                          <FormLabel>Isi pengumuman</FormLabel>
                          <FormControl><Textarea className='min-h-28' placeholder='Catatan penting yang ditampilkan di halaman publik' {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                    </div>
                  ) : null}
                </form>
              </Form>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Preview Live</CardTitle>
            </CardHeader>
            <CardContent className='space-y-4'>
              <PublicSiteLivePreview
                template={template}
                title={previewTitle}
                subtitle={previewSubtitle}
                bannerImageUrl={bannerImageUrl}
                logoImageUrl={logoImageUrl}
                primaryColor={primaryColor}
                accentColor={accentColor}
                announcement={announcement}
                requirements={requirements}
                contactLabel={contactLabel}
                contactPhone={contactPhone}
                address={address}
                operationalInfo={operationalInfo}
                showPoweredBy={showPoweredBy}
                services={previewServices}
              />

              <div className='rounded-2xl border bg-slate-50 p-3 text-sm text-slate-600'>
                <p className='font-medium text-slate-900'>Link publik</p>
                <p className='mt-1 break-all'>{publicBookingUrl}</p>
                {publicBookingUrl !== '-' ? (
                  <div className='mt-3'>
                    <a
                      href={publicBookingUrl}
                      target='_blank'
                      rel='noreferrer'
                      className='inline-flex items-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800'
                    >
                      Buka situs publik
                    </a>
                  </div>
                ) : null}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </PageShell>
  )
}

function ColorField({
  form,
  name,
  label,
}: {
  form: ReturnType<typeof useForm<PublicSiteSettingsFormValues>>
  name: 'primary_color' | 'accent_color'
  label: string
}) {
  return (
    <FormField control={form.control} name={name} render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <FormControl>
          <div className='flex gap-3'>
            <Input type='color' className='h-11 w-16 rounded-xl p-1' {...field} />
            <Input className='font-mono uppercase' {...field} />
          </div>
        </FormControl>
        <FormMessage />
      </FormItem>
    )} />
  )
}

function PublicSiteLivePreview({
  template,
  title,
  subtitle,
  bannerImageUrl,
  logoImageUrl,
  primaryColor,
  accentColor,
  announcement,
  requirements,
  contactLabel,
  contactPhone,
  address,
  operationalInfo,
  showPoweredBy,
  services,
}: {
  template: PublicSiteSettingsFormValues['template']
  title: string
  subtitle: string
  bannerImageUrl: string
  logoImageUrl: string
  primaryColor: string
  accentColor: string
  announcement: string
  requirements: string
  contactLabel: string
  contactPhone: string
  address: string
  operationalInfo: string
  showPoweredBy: boolean
  services: ServiceRecord[]
}) {
  const [previewStep, setPreviewStep] = useState<1 | 2 | 3 | 4>(1)
  const isFormalTemplate = template === 'FORMAL'
  const sampleServices = useMemo(() => buildPreviewServices(services), [services])
  const primaryService = sampleServices[0] ?? {
    code: 'ADM',
    name: 'Administrasi Kependudukan',
    quota: '24 / 30',
    status: 'Tersedia',
    tone: 'available' as const,
    phoneLabel: contactLabel.trim() || 'Kontak',
    emailEnabled: true,
    notesEnabled: true,
  }
  const stepItems = [
    { id: 1, label: 'Layanan' },
    { id: 2, label: 'Data' },
    { id: 3, label: 'Ringkasan' },
    { id: 4, label: 'Kode' },
  ] as const
  const progressPercent = (previewStep / stepItems.length) * 100

  return (
    <div
      className='overflow-hidden rounded-[1.5rem] border bg-[linear-gradient(180deg,#f8fbff_0%,#ffffff_100%)]'
      style={{
        borderColor: `${primaryColor}33`,
        boxShadow: `0 18px 40px ${accentColor}1F`,
      }}
    >
      <div className='mx-auto flex w-full max-w-[30rem] gap-1.5 bg-[linear-gradient(180deg,#f8fbff_0%,#ffffff_100%)] px-2.5 pb-2.5 pt-0 sm:px-3 sm:pb-3 sm:pt-0'>
        <div className={`w-full overflow-hidden rounded-[1.35rem] border-0 bg-white/95 py-0 shadow-[0_12px_30px_rgba(15,23,42,0.07)] backdrop-blur ${isFormalTemplate ? 'ring-1 ring-slate-200' : ''}`}>
          {template !== 'MINIMAL' ? (
            <>
              <div
                className='relative overflow-hidden px-4 py-3.5 text-white'
                style={{
                  background: bannerImageUrl.trim()
                    ? `linear-gradient(135deg, ${hexToRgba(primaryColor, isFormalTemplate ? 0.76 : 0.58)}, ${hexToRgba(accentColor, isFormalTemplate ? 0.52 : 0.44)}), url(${bannerImageUrl.trim()}) center/cover`
                    : `linear-gradient(135deg, ${isFormalTemplate ? '#1E3A5F' : primaryColor}, ${isFormalTemplate ? '#355C7D' : accentColor})`,
                }}
              >
                {isFormalTemplate ? <div className='absolute inset-0 bg-[linear-gradient(180deg,rgba(15,23,42,0.08)_0%,rgba(15,23,42,0.42)_100%)]' /> : null}
                <div className='relative'>
                  {logoImageUrl.trim() ? (
                    <img src={logoImageUrl} alt='Logo tenant' className='mb-2.5 h-9 w-9 rounded-xl bg-white/95 object-cover p-1.5' />
                  ) : null}
                  <h2 className={`text-lg font-semibold tracking-tight ${isFormalTemplate ? 'tracking-[0.01em]' : ''}`}>{title}</h2>
                  <p className='mt-1 max-w-[18rem] text-xs text-white/85'>{subtitle}</p>
                </div>
              </div>

              {(template === 'INFORMATION' || template === 'FORMAL') && (announcement.trim() || operationalInfo.trim() || contactPhone.trim() || address.trim() || requirements.trim()) ? (
                <div className='grid gap-2 px-4 py-2.5'>
                  {announcement.trim() ? (
                    <div className='rounded-xl border px-3 py-2.5' style={{ borderColor: hexToRgba(accentColor, 0.2), backgroundColor: hexToRgba(accentColor, 0.08) }}>
                      <p className='text-xs font-semibold uppercase tracking-[0.16em] text-slate-500'>Pengumuman</p>
                      <p className='mt-1 text-xs text-slate-700'>{announcement}</p>
                    </div>
                  ) : null}
                  {operationalInfo.trim() ? <InfoPill label='Jam layanan' value={operationalInfo} /> : null}
                  {contactPhone.trim() ? <InfoPill label={contactLabel.trim() || 'Kontak'} value={contactPhone} icon={<Phone className='size-4' />} /> : null}
                  {address.trim() ? <InfoPill label='Alamat' value={address} /> : null}
                  {requirements.trim() ? (
                    <div className={`rounded-xl border px-3 py-2.5 text-xs text-slate-600 ${isFormalTemplate ? 'border-slate-300 bg-slate-50' : 'border-slate-200 bg-white'}`}>
                      <p className='text-xs font-semibold uppercase tracking-[0.16em] text-slate-500'>Persyaratan</p>
                      <p className='mt-1 whitespace-pre-line'>{requirements}</p>
                    </div>
                  ) : null}
                </div>
              ) : announcement.trim() ? (
                <div className='px-4 py-2.5'>
                  <div className='rounded-xl border px-3 py-2.5 text-xs text-slate-700' style={{ borderColor: hexToRgba(accentColor, 0.2), backgroundColor: hexToRgba(accentColor, 0.08) }}>
                    {announcement}
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <div className='px-3 py-3'>
              <p className='text-base font-semibold text-slate-950'>{title}</p>
              <p className='mt-1 text-xs text-slate-500'>{subtitle}</p>
            </div>
          )}

          <div className='px-3.5 pb-3 pt-1.5 sm:px-4 sm:pb-3.5'>
          <div className='mb-3 flex flex-wrap gap-1.5'>
            {stepItems.map((item) => {
              const isActive = previewStep === item.id
              return (
                <button
                  key={item.id}
                  type='button'
                  className='rounded-full px-2.5 py-1 text-[11px] font-medium transition'
                  style={{
                    backgroundColor: isActive ? hexToRgba(primaryColor, 0.12) : '#F8FAFC',
                    color: isActive ? primaryColor : '#64748B',
                    boxShadow: isActive ? `inset 0 0 0 1px ${hexToRgba(primaryColor, 0.14)}` : 'inset 0 0 0 1px rgba(148,163,184,0.18)',
                  }}
                  onClick={() => setPreviewStep(item.id)}
                >
                  {item.label}
                </button>
              )
            })}
          </div>

          <div className='pointer-events-none select-none'>
            <div className='flex items-start justify-between gap-3'>
              <div>
                <p className='text-base font-semibold text-slate-950'>
                  {previewStep === 1
                    ? 'Pilih tanggal dan layanan'
                    : previewStep === 2
                      ? 'Isi data pengunjung'
                      : previewStep === 3
                        ? 'Periksa ringkasan'
                        : 'Kode booking Anda'}
                </p>
                <p className='mt-1 text-xs text-slate-500'>
                  {previewStep === 1
                    ? 'Mulai dari tanggal kunjungan, lalu pilih layanan yang masih tersedia.'
                    : previewStep === 2
                      ? 'Lengkapi data dasar untuk booking.'
                      : previewStep === 3
                        ? 'Pastikan data sudah benar sebelum booking disimpan.'
                        : 'Pengunjung dapat menyimpan atau mencetak tiket booking.'}
                </p>
              </div>
              <span
                className='rounded-full px-2 py-1 text-[11px] font-semibold'
                style={{ backgroundColor: hexToRgba(primaryColor, 0.12), color: primaryColor, boxShadow: `inset 0 0 0 1px ${hexToRgba(primaryColor, 0.14)}` }}
              >
                {Math.round(progressPercent)}%
              </span>
            </div>

            <div className='mt-3 space-y-1.5'>
              <div className='flex items-center justify-between text-[10px] uppercase tracking-[0.16em] text-slate-400'>
                <span>Langkah {previewStep} dari 4</span>
                <span>{stepItems[previewStep - 1]?.label}</span>
              </div>
              <div className='h-2 overflow-hidden rounded-full bg-sky-50 ring-1 ring-sky-100'>
                <div className='h-full rounded-full' style={{ width: `${progressPercent}%`, background: `linear-gradient(90deg, ${accentColor} 0%, ${primaryColor} 100%)` }} />
              </div>
            </div>

            {previewStep === 1 ? (
              <>
                <div className='mt-3'>
                  <p className='text-sm font-medium text-slate-800'>Tanggal kunjungan</p>
                  <div className='mt-2 rounded-xl border border-sky-100 bg-sky-50/60 px-3 py-2.5 text-sm text-slate-700'>
                    19 April 2026
                  </div>
                </div>

                <div className='mt-3 space-y-2'>
                  <p className='text-sm font-medium text-slate-800'>Layanan</p>
                  {sampleServices.map((service) => (
                    <div
                      key={service.code}
                      className='rounded-xl border px-2.5 py-2.5'
                      style={{
                        borderColor: service.tone === 'available' ? hexToRgba(primaryColor, 0.38) : '#E2E8F0',
                        backgroundColor: service.tone === 'available' ? hexToRgba(accentColor, 0.08) : '#FFFFFF',
                      }}
                    >
                      <div className='grid grid-cols-[1fr_auto] gap-2 items-center'>
                        <div className='min-w-0'>
                          <div className='flex flex-wrap items-center gap-2'>
                            <span className='inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500'>
                              {service.code}
                            </span>
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                service.tone === 'available'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-amber-200 bg-amber-50 text-amber-700'
                              }`}
                            >
                              {service.status}
                            </span>
                          </div>
                          <p className='mt-1 text-xs font-semibold text-slate-950'>{service.name}</p>
                          <p className='mt-1 text-[11px] text-slate-400'>
                            {service.tone === 'available' ? 'Masih bisa dibooking' : 'Kuota booking hari ini habis'}
                          </p>
                        </div>
                        <div className='rounded-lg bg-slate-50 px-2.5 py-2 text-right'>
                          <p className='text-[10px] uppercase tracking-[0.16em] text-slate-400'>Sisa Kuota</p>
                          <p className='mt-1 text-base font-semibold leading-none text-slate-950'>{service.quota}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : null}

            {previewStep === 2 ? (
              <div className='mt-4 space-y-3'>
                <div className='rounded-xl border border-sky-100 bg-[linear-gradient(180deg,#f0f9ff_0%,#ffffff_100%)] p-3 text-sm text-slate-600'>
                  <p className='font-medium text-slate-900'>{primaryService.name}</p>
                  <p>Sabtu, 19 April 2026</p>
                </div>
                <PreviewField label='Nama' value='Nama Pengunjung' />
                <PreviewField label={primaryService.phoneLabel} value={contactPhone.trim() || '08xxxxxxxxxx'} />
                {primaryService.emailEnabled ? <PreviewField label='Alamat email' value='nama@email.test' /> : null}
                {primaryService.notesEnabled ? (
                  <div className='min-h-24 rounded-xl border border-sky-100 bg-white px-4 py-3 text-sm text-slate-500'>
                    Catatan tambahan bila diperlukan
                  </div>
                ) : null}
              </div>
            ) : null}

            {previewStep === 3 ? (
              <div className='mt-4 space-y-2'>
                <PreviewSummaryCard label='Tanggal' value='Sabtu, 19 April 2026' tone='sky' />
                <PreviewSummaryCard label='Layanan' value={primaryService.name} note={`${primaryService.quota} slot`} tone='indigo' />
                <PreviewSummaryCard label='Data pengunjung' value='Nama Pengunjung' note={contactPhone.trim() || '08xxxxxxxxxx'} tone='emerald' />
              </div>
            ) : null}

            {previewStep === 4 ? (
              <div className='mt-4 space-y-3'>
                <div className='rounded-[1.25rem] border border-emerald-200 bg-[linear-gradient(180deg,#ecfdf5_0%,#f0fdf4_100%)] p-3 text-emerald-950'>
                  <p className='font-semibold'>Booking berhasil</p>
                  <p className='mt-1 text-xs text-emerald-900/80'>Tunjukkan tiket ini saat check-in.</p>
                </div>
                <div className='rounded-[1.1rem] border-2 border-dashed border-sky-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fbff_100%)] p-3.5'>
                  <p className='text-[10px] uppercase tracking-[0.16em] text-slate-400'>Tiket Booking</p>
                  <p className='mt-2 text-2xl font-semibold text-slate-950'>{primaryService.code}-8H2K4P1Z</p>
                  <div className='mt-3 grid gap-2 text-xs text-slate-600'>
                    <p><span className='font-medium text-slate-800'>Layanan:</span> {primaryService.name}</p>
                    <p><span className='font-medium text-slate-800'>Tanggal:</span> Sabtu, 19 April 2026</p>
                    <p><span className='font-medium text-slate-800'>Nama:</span> Nama Pengunjung</p>
                  </div>
                </div>
              </div>
            ) : null}

            <div className='mt-4 flex justify-between'>
              <div className='rounded-xl border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-500'>
                Kembali
              </div>
              <div
                className='rounded-xl px-5 py-2 text-sm font-semibold text-white'
                style={{ backgroundColor: primaryColor }}
              >
                {previewStep === 4 ? 'Cetak tiket' : 'Lanjut'}
              </div>
            </div>
          </div>
          {showPoweredBy ? (
            <div className='mt-3 border-t border-slate-100 pt-3 text-center text-[11px] text-slate-400'>
              Powered by <span className='font-semibold text-slate-500'>Antreo</span>
            </div>
          ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}

function PreviewField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className='text-sm font-medium text-slate-800'>{label}</p>
      <div className='mt-2 rounded-xl border border-sky-100 bg-white px-4 py-3 text-sm text-slate-700'>
        {value}
      </div>
    </div>
  )
}

function PreviewSummaryCard({
  label,
  value,
  note,
  tone,
}: {
  label: string
  value: string
  note?: string
  tone: 'sky' | 'indigo' | 'emerald'
}) {
  const toneClass =
    tone === 'sky'
      ? 'border-sky-100 bg-[linear-gradient(180deg,#f8fbff_0%,#ffffff_100%)]'
      : tone === 'indigo'
        ? 'border-indigo-100 bg-[linear-gradient(180deg,#eef2ff_0%,#ffffff_100%)]'
        : 'border-emerald-100 bg-[linear-gradient(180deg,#ecfdf5_0%,#ffffff_100%)]'

  return (
    <div className={`rounded-xl border p-3 ${toneClass}`}>
      <p className='text-xs uppercase tracking-[0.16em] text-slate-400'>{label}</p>
      <p className='mt-1 font-medium text-slate-950'>{value}</p>
      {note ? <p className='mt-1 text-sm text-slate-500'>{note}</p> : null}
    </div>
  )
}

function buildPreviewServices(services: ServiceRecord[]) {
  if (services.length === 0) {
    return [
      {
        code: 'ADM',
        name: 'Administrasi Kependudukan',
        quota: '24 / 30',
        status: 'Tersedia',
        tone: 'available' as const,
        phoneLabel: 'Kontak',
        emailEnabled: true,
        notesEnabled: true,
      },
      {
        code: 'LIC',
        name: 'Perizinan',
        quota: '0 / 12',
        status: 'Penuh',
        tone: 'full' as const,
        phoneLabel: 'Kontak',
        emailEnabled: true,
        notesEnabled: true,
      },
    ]
  }

  return services.map((service, index) => {
    const bookingQuota = service.booking_quota ?? service.daily_quota ?? 0
    const remaining = bookingQuota > 0 ? Math.max(0, Math.ceil(bookingQuota * (index === 0 ? 0.8 : 0))) : null
    const tone = bookingQuota > 0 && remaining !== 0 ? 'available' : 'full'
    const status = tone === 'available' ? 'Tersedia' : 'Penuh'
    const phoneField = service.booking_fields.find((field) => field.key === 'visitor_phone')
    const emailField = service.booking_fields.find((field) => field.key === 'visitor_email')
    const notesField = service.booking_fields.find((field) => field.key === 'notes')

    return {
      code: service.code,
      name: service.name,
      quota: bookingQuota > 0 ? `${remaining ?? bookingQuota} / ${bookingQuota}` : 'Tak terbatas',
      status,
      tone,
      phoneLabel: phoneField?.label ?? 'Kontak',
      emailEnabled: emailField?.enabled ?? true,
      notesEnabled: notesField?.enabled ?? true,
    }
  })
}

function InfoPill({ label, value, icon }: { label: string; value: string; icon?: ReactNode }) {
  return (
    <div className='rounded-2xl border border-slate-200 bg-white px-3 py-2'>
      <div className='flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-slate-400'>
        {icon}
        <span>{label}</span>
      </div>
      <p className='mt-1 text-sm font-medium text-slate-700'>{value}</p>
    </div>
  )
}

function buildAbsoluteUrl(path: string) {
  if (typeof window === 'undefined') {
    return path
  }

  return new URL(path, window.location.origin).toString()
}

function hexToRgba(hex: string, alpha: number) {
  const normalized = hex.replace('#', '')
  const value = normalized.length === 3
    ? normalized.split('').map((char) => `${char}${char}`).join('')
    : normalized

  const numeric = Number.parseInt(value, 16)
  const r = (numeric >> 16) & 255
  const g = (numeric >> 8) & 255
  const b = numeric & 255

  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}
