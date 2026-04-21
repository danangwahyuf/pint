import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CheckCircle2, Printer } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { createPublicBooking, getDefaultBookingFormValues, type BookingFormValues } from '@/lib/api/bookings'
import { fetchPublicSiteSettings } from '@/lib/api/public-site-settings'
import { fetchPublicBookingAvailability, type ServiceDailyQuotaRecord } from '@/lib/api/service-daily-quotas'
import { PageShell } from '@/components/page-shell'
import { Badge } from '@/components/ui/badge'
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
import { Textarea } from '@/components/ui/textarea'

const today = new Date().toISOString().slice(0, 10)
const bookingFormSchema = z.object({
  service_id: z.string().min(1, 'Pilih layanan booking'),
  visitor_name: z.string().min(3, 'Nama minimal 3 karakter'),
  visitor_phone: z.string(),
  visitor_email: z.string(),
  booking_date: z.string().min(1, 'Tanggal booking wajib diisi'),
  slot_start_time: z.string().min(1, 'Jam mulai wajib diisi'),
  slot_end_time: z.string().min(1, 'Jam selesai wajib diisi'),
  notes: z.string(),
})

function timeToMinutes(timeValue: string) {
  const [hours, minutes] = timeValue.split(':').map(Number)
  return hours * 60 + minutes
}

function minutesToTime(totalMinutes: number) {
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

function addMinutesToTime(timeValue: string, minutesToAdd: number) {
  return minutesToTime(timeToMinutes(timeValue) + minutesToAdd)
}

function formatDateLabel(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

function getScheduleForBookingDate(service: ServiceDailyQuotaRecord | null, bookingDate: string) {
  if (!service || !bookingDate) {
    return null
  }

  const weekday = getBookingWeekday(bookingDate)
  return (service.weekly_schedule ?? []).find((day) => day.weekday === weekday) ?? null
}

function getServiceBusinessHours(service: ServiceDailyQuotaRecord | null, bookingDate: string) {
  const schedule = getScheduleForBookingDate(service, bookingDate)

  return {
    start: schedule?.open_time?.slice(0, 5) ?? service?.open_time?.slice(0, 5) ?? '08:00',
    end: schedule?.close_time?.slice(0, 5) ?? service?.close_time?.slice(0, 5) ?? '16:00',
  }
}

function getBookingWeekday(value: string) {
  return new Date(`${value}T00:00:00`).getDay()
}

export function PublicBookingPage() {
  const tenantCode = getTenantCodeFromCurrentUrl()
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1)
  const form = useForm<BookingFormValues>({
    resolver: zodResolver(bookingFormSchema),
    defaultValues: {
      ...getDefaultBookingFormValues(),
      booking_date: today,
    },
  })

  const bookingMutation = useMutation({
    mutationFn: (values: BookingFormValues) =>
      tenantCode ? createPublicBooking(values, { tenantCode }) : createPublicBooking(values),
  })
  const selectedServiceId = form.watch('service_id')
  const bookingDate = form.watch('booking_date')
  const slotStartTime = form.watch('slot_start_time')
  const publicSiteSettingsQuery = useQuery({
    queryKey: ['public-site-settings', tenantCode || 'default'],
    queryFn: () => fetchPublicSiteSettings(tenantCode),
  })
  const availabilityQuery = useQuery({
    queryKey: ['booking-availability', tenantCode ?? 'default', bookingDate || 'empty'],
    queryFn: () => fetchPublicBookingAvailability({ quota_date: bookingDate, tenantCode }),
    enabled: bookingDate !== '',
  })
  const booked = bookingMutation.data

  const availableServices = availabilityQuery.data ?? []
  const publicSiteSettings = publicSiteSettingsQuery.data
  const selectedService = useMemo(() => {
    return availableServices.find((service) => String(service.service_id) === selectedServiceId) ?? null
  }, [availableServices, selectedServiceId])

  const estimatedMinutes = selectedService?.estimated_service_minutes ?? 30
  const dailySchedule = useMemo(() => getScheduleForBookingDate(selectedService, bookingDate), [bookingDate, selectedService])
  const businessHours = useMemo(() => getServiceBusinessHours(selectedService, bookingDate), [bookingDate, selectedService])
  const isClosedDay = useMemo(() => {
    if (!selectedService || !bookingDate) {
      return false
    }

    if (dailySchedule) {
      return !dailySchedule.is_open
    }

    return (selectedService.closed_weekdays ?? []).includes(getBookingWeekday(bookingDate))
  }, [bookingDate, dailySchedule, selectedService])
  const slotSuggestions = useMemo(() => {
    if (isClosedDay) {
      return []
    }

    const startMinutes = timeToMinutes(businessHours.start)
    const endMinutes = timeToMinutes(businessHours.end)
    const now = new Date()
    const isToday = bookingDate === today
    const currentMinutes = now.getHours() * 60 + now.getMinutes()
    const minimumStart = isToday ? Math.max(startMinutes, currentMinutes + 30) : startMinutes
    const roundedMinimum = Math.ceil(minimumStart / 15) * 15
    const slots: Array<{ start: string; end: string; disabled: boolean }> = []

    for (let start = startMinutes; start + estimatedMinutes <= endMinutes; start += 30) {
      const disabled = start < roundedMinimum
      slots.push({
        start: minutesToTime(start),
        end: minutesToTime(start + estimatedMinutes),
        disabled,
      })
    }

    return slots
  }, [bookingDate, businessHours.end, businessHours.start, estimatedMinutes, isClosedDay])

  const bookingFieldMap = useMemo(() => {
    const entries = selectedService?.booking_fields ?? []
    return new Map(entries.map((field) => [field.key, field]))
  }, [selectedService?.booking_fields])

  useEffect(() => {
    if (!slotStartTime) {
      return
    }

    form.setValue('slot_end_time', addMinutesToTime(slotStartTime, estimatedMinutes), { shouldDirty: true })
  }, [estimatedMinutes, form, slotStartTime])

  useEffect(() => {
    if (!selectedService || isClosedDay) {
      return
    }

    const earliestAvailableSlot = slotSuggestions.find((slot) => !slot.disabled)
    if (!earliestAvailableSlot) {
      return
    }

    const currentValue = form.getValues('slot_start_time')
    const currentSuggestion = slotSuggestions.find((slot) => slot.start === currentValue)

    if (!currentSuggestion || currentSuggestion.disabled) {
      form.setValue('slot_start_time', earliestAvailableSlot.start, { shouldDirty: true })
      form.setValue('slot_end_time', earliestAvailableSlot.end, { shouldDirty: true })
    }
  }, [form, isClosedDay, selectedService, slotSuggestions])

  useEffect(() => {
    for (const key of ['visitor_phone', 'visitor_email', 'notes'] as const) {
      if (!isBookingFieldEnabled(bookingFieldMap, key)) {
        form.setValue(key, '', { shouldDirty: true })
      }
    }
  }, [bookingFieldMap, form])

  useEffect(() => {
    if (form.getValues('booking_date') === '') {
      form.setValue('booking_date', today, { shouldDirty: false })
    }
  }, [form])

  useEffect(() => {
    form.setValue('service_id', '', { shouldDirty: true })
    form.setValue('slot_start_time', '', { shouldDirty: true })
    form.setValue('slot_end_time', '', { shouldDirty: true })
    setCurrentStep(1)
  }, [bookingDate, form])

  useEffect(() => {
    if (booked) {
      setCurrentStep(4)
    }
  }, [booked])

  const template = publicSiteSettings?.template ?? 'MINIMAL'
  const tenantLabel = publicSiteSettings?.title ?? formatTenantDisplayName(tenantCode)
  const tenantSubtitle = publicSiteSettings?.subtitle?.trim() || 'Pilih tanggal kunjungan dan layanan yang tersedia.'
  const primaryColor = publicSiteSettings?.primary_color ?? '#2563EB'
  const accentColor = publicSiteSettings?.accent_color ?? '#0EA5E9'
  const isFormalTemplate = template === 'FORMAL'
  const pageDescription = template === 'MINIMAL' ? tenantSubtitle : `Booking publik ${publicSiteSettings?.tenant_name ?? tenantLabel}`
  const selectedServiceQuota = selectedService?.effective_quota.booking_quota ?? 0
  const selectedServiceRemaining = selectedService?.remaining.booking_remaining
  const selectedDateLabel = bookingDate ? formatDateLabel(bookingDate) : '-'
  const hasAutoSlot = slotStartTime !== '' && form.getValues('slot_end_time') !== ''
  const canContinueToStep2 = Boolean(selectedService) && !isClosedDay && hasAutoSlot
  const stepItems = [
    { id: 1, label: 'Pilih Layanan' },
    { id: 2, label: 'Isi Data' },
    { id: 3, label: 'Ringkasan' },
    { id: 4, label: 'Kode Booking' },
  ] as const
  const progressPercent = (currentStep / stepItems.length) * 100
  const showPoweredBy = publicSiteSettings?.show_powered_by ?? true

  function handlePrintTicket() {
    if (typeof window !== 'undefined') {
      window.print()
    }
  }

  async function handleContinueToStep2() {
    if (canContinueToStep2) {
      setCurrentStep(2)
      return
    }

    if (!selectedService) {
      form.setError('service_id', { type: 'manual', message: 'Pilih layanan terlebih dahulu.' })
      return
    }

    if (isClosedDay || !hasAutoSlot) {
      form.setError('service_id', { type: 'manual', message: 'Layanan ini belum tersedia untuk tanggal yang dipilih.' })
    }
  }

  async function handleContinueToStep3() {
    const fieldsToValidate: Array<keyof BookingFormValues> = ['visitor_name']

    for (const key of ['visitor_phone', 'visitor_email', 'notes'] as const) {
      if (isBookingFieldEnabled(bookingFieldMap, key)) {
        fieldsToValidate.push(key)
      }
    }

    const isFormValid = await form.trigger(fieldsToValidate)
    const isDynamicValid = validateDynamicBookingFields(
      form.getValues(),
      bookingFieldMap,
      form.setError,
      form.clearErrors
    )

    if (isFormValid && isDynamicValid) {
      setCurrentStep(3)
    }
  }

  return (
    <PageShell hideHeader title={tenantLabel} description={pageDescription} className='mx-auto flex w-full max-w-[30rem] gap-1.5 bg-[linear-gradient(180deg,#f8fbff_0%,#ffffff_100%)] px-2.5 pb-2.5 pt-0 sm:px-3 sm:pb-3 sm:pt-0'>
      <Card className={`overflow-hidden rounded-[1.35rem] border-0 bg-white/95 py-0 shadow-[0_12px_30px_rgba(15,23,42,0.07)] backdrop-blur ${isFormalTemplate ? 'ring-1 ring-slate-200' : ''}`}>
        {template !== 'MINIMAL' ? (
          <>
            <div
              className='relative overflow-hidden px-4 py-3.5 text-white'
              style={{
                background: publicSiteSettings?.banner_image_url
                  ? `linear-gradient(135deg, ${hexToRgba(primaryColor, isFormalTemplate ? 0.76 : 0.58)}, ${hexToRgba(accentColor, isFormalTemplate ? 0.52 : 0.44)}), url(${publicSiteSettings.banner_image_url}) center/cover`
                  : `linear-gradient(135deg, ${isFormalTemplate ? '#1E3A5F' : primaryColor}, ${isFormalTemplate ? '#355C7D' : accentColor})`,
              }}
            >
              {isFormalTemplate ? <div className='absolute inset-0 bg-[linear-gradient(180deg,rgba(15,23,42,0.08)_0%,rgba(15,23,42,0.38)_100%)]' /> : null}
              <div className='relative'>
                {publicSiteSettings?.logo_image_url ? (
                  <img src={publicSiteSettings.logo_image_url} alt='Logo tenant' className='mb-2.5 h-9 w-9 rounded-xl bg-white/95 object-cover p-1.5' />
                ) : null}
                <h2 className={`text-lg font-semibold tracking-tight ${isFormalTemplate ? 'tracking-[0.01em]' : ''}`}>{tenantLabel}</h2>
                <p className='mt-1 max-w-[18rem] text-xs text-white/85'>{tenantSubtitle}</p>
              </div>
            </div>
            {template === 'INFORMATION' || template === 'FORMAL' ? (
              <div className='grid gap-2 px-4 py-2.5'>
                {publicSiteSettings?.announcement ? (
                  <div className='rounded-xl border px-3 py-2.5' style={{ borderColor: hexToRgba(accentColor, 0.2), backgroundColor: hexToRgba(accentColor, 0.08) }}>
                    <p className='text-xs font-semibold uppercase tracking-[0.16em] text-slate-500'>Pengumuman</p>
                    <p className='mt-1 text-xs text-slate-700'>{publicSiteSettings.announcement}</p>
                  </div>
                ) : null}
                {(publicSiteSettings?.contact_phone || publicSiteSettings?.operational_info || publicSiteSettings?.address) ? (
                  <div className='rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600'>
                    {publicSiteSettings?.operational_info ? <p>{publicSiteSettings.operational_info}</p> : null}
                    {publicSiteSettings?.contact_phone ? <p>{publicSiteSettings.contact_label ?? 'Kontak'}: {publicSiteSettings.contact_phone}</p> : null}
                    {publicSiteSettings?.address ? <p>{publicSiteSettings.address}</p> : null}
                  </div>
                ) : null}
                {publicSiteSettings?.requirements ? (
                  <div className={`rounded-xl border px-3 py-2.5 text-xs text-slate-600 ${isFormalTemplate ? 'border-slate-300 bg-slate-50' : 'border-slate-200 bg-white'}`}>
                    <p className='text-xs font-semibold uppercase tracking-[0.16em] text-slate-500'>Persyaratan</p>
                    <p className='mt-1 whitespace-pre-line'>{publicSiteSettings.requirements}</p>
                  </div>
                ) : null}
              </div>
            ) : publicSiteSettings?.announcement ? (
              <div className='px-4 py-2.5'>
                <div className='rounded-xl border px-3 py-2.5 text-xs text-slate-700' style={{ borderColor: hexToRgba(accentColor, 0.2), backgroundColor: hexToRgba(accentColor, 0.08) }}>
                  {publicSiteSettings.announcement}
                </div>
              </div>
            ) : null}
          </>
        ) : null}
        <CardHeader className='pb-2.5 pt-3' style={{ background: template !== 'MINIMAL' ? 'transparent' : `linear-gradient(180deg, #ffffff 0%, ${hexToRgba(accentColor, 0.06)} 100%)` }}>
          <div className='space-y-2'>
            <div className='flex items-start justify-between gap-4'>
              <div>
                <CardTitle className='text-base text-slate-950'>
                  {currentStep === 1
                    ? 'Pilih tanggal dan layanan'
                    : currentStep === 2
                      ? 'Isi data pengunjung'
                      : currentStep === 3
                        ? 'Periksa ringkasan'
                        : 'Kode booking Anda'}
                </CardTitle>
                <CardDescription className='text-xs'>
                  {currentStep === 1
                    ? 'Mulai dari tanggal kunjungan, lalu pilih layanan yang masih tersedia.'
                    : currentStep === 2
                      ? 'Lengkapi data dasar untuk booking.'
                      : currentStep === 3
                        ? 'Pastikan data sudah benar sebelum booking disimpan.'
                        : 'Simpan atau cetak tiket booking untuk check-in nanti.'}
                </CardDescription>
              </div>
              <span className='rounded-full px-2.5 py-1 text-xs font-semibold' style={{ backgroundColor: hexToRgba(primaryColor, 0.12), color: primaryColor, boxShadow: `inset 0 0 0 1px ${hexToRgba(primaryColor, 0.14)}` }}>
                {Math.round(progressPercent)}%
              </span>
            </div>
            <div className='space-y-1.5'>
              <div className='flex items-center justify-between gap-3 text-xs uppercase tracking-[0.16em] text-slate-400'>
                <span>Langkah {currentStep} dari {stepItems.length}</span>
                <span>{stepItems[currentStep - 1]?.label}</span>
              </div>
              <div className='h-2 overflow-hidden rounded-full bg-sky-50 ring-1 ring-sky-100'>
                <div
                  className='h-full rounded-full transition-all duration-300'
                  style={{ width: `${progressPercent}%`, background: `linear-gradient(90deg, ${accentColor} 0%, ${primaryColor} 100%)` }}
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className='px-3.5 pb-3 pt-1.5 sm:px-4 sm:pb-3.5'>
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit((values) => {
                  const isValid = validateDynamicBookingFields(values, bookingFieldMap, form.setError, form.clearErrors)
                  if (!isValid) {
                    return
                  }
                  bookingMutation.mutate(values)
                })}
                className='space-y-3.5'
              >
                {currentStep === 1 ? (
                  <>
                    <FormField control={form.control} name='booking_date' render={({ field }) => (
                      <FormItem>
                        <FormLabel>Tanggal kunjungan</FormLabel>
                        <FormControl><Input type='date' min={today} className='h-11 rounded-xl border-sky-100 bg-sky-50/60 text-sm' {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name='service_id' render={({ field }) => (
                      <FormItem>
                        <FormLabel>Layanan</FormLabel>
                        <FormControl>
                          <div className='grid gap-2'>
                            {availabilityQuery.isLoading ? (
                              <div className='rounded-xl border border-dashed border-sky-200 bg-sky-50/60 p-4 text-sm text-slate-500'>Memuat layanan...</div>
                            ) : availableServices.length === 0 ? (
                              <div className='rounded-xl border border-dashed border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-800'>Tidak ada layanan yang tersedia pada tanggal ini.</div>
                            ) : (
                              availableServices.map((service) => {
                                const bookingRemaining = service.remaining.booking_remaining
                                const bookingQuota = service.effective_quota.booking_quota
                                const isClosed = !((service.weekly_schedule ?? []).find((day) => day.weekday === getBookingWeekday(bookingDate))?.is_open ?? true)
                                const isFull = bookingRemaining !== null && bookingRemaining <= 0
                                const isDisabled = isClosed || isFull
                                const isSelected = field.value === String(service.service_id)
                                const statusLabel = isClosed ? 'Tutup' : isFull ? 'Penuh' : 'Tersedia'

                                return (
                                  <button
                                    key={service.service_id}
                                    type='button'
                                    disabled={isDisabled}
                                    className={`group w-full rounded-xl border px-3 py-2.5 text-left transition ${isSelected ? 'shadow-[0_4px_12px_rgba(37,99,235,0.08)]' : 'border-slate-200 bg-white hover:bg-slate-50'} ${isDisabled ? 'cursor-not-allowed opacity-60' : ''}`}
                                    style={isSelected ? { borderColor: hexToRgba(primaryColor, 0.5), backgroundColor: hexToRgba(accentColor, 0.08) } : undefined}
                                    onClick={() => field.onChange(String(service.service_id))}
                                  >
                                    <div className='grid grid-cols-[1fr_auto] gap-2.5 items-center'>
                                      <div className='min-w-0'>
                                        <div className='flex flex-wrap items-center gap-2'>
                                          <span
                                            className='inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500'
                                            style={isSelected ? { backgroundColor: hexToRgba(primaryColor, 0.12), color: primaryColor } : undefined}
                                          >
                                            {service.service_code}
                                          </span>
                                          <span className='text-[11px] text-slate-400'>{formatTimeRange(service)}</span>
                                          <span
                                            className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                              isClosed
                                                ? 'border-rose-200 bg-rose-50 text-rose-700'
                                                : isFull
                                                  ? 'border-amber-200 bg-amber-50 text-amber-700'
                                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                            }`}
                                          >
                                            {statusLabel}
                                          </span>
                                        </div>
                                        <p className='mt-1 truncate text-sm font-semibold text-slate-950'>{service.service_name}</p>
                                        <p className='mt-1 text-[11px] text-slate-400'>
                                          {isClosed ? 'Tutup pada tanggal ini' : isFull ? 'Kuota booking hari ini habis' : 'Masih bisa dibooking'}
                                        </p>
                                      </div>
                                      {!isClosed ? (
                                        <div className={`rounded-lg px-2.5 py-2 text-right ${isSelected ? 'bg-white' : 'bg-slate-50'}`} style={isSelected ? { boxShadow: `inset 0 0 0 1px ${hexToRgba(primaryColor, 0.16)}` } : undefined}>
                                          <p className='text-[10px] uppercase tracking-[0.16em] text-slate-400'>Sisa Kuota</p>
                                          <p className='mt-1 text-base font-semibold leading-none text-slate-950'>
                                            {bookingRemaining ?? bookingQuota}
                                            <span className='ml-1 text-xs font-medium text-slate-500'>/ {bookingQuota > 0 ? bookingQuota : 'Tak terbatas'}</span>
                                          </p>
                                        </div>
                                      ) : null}
                                    </div>
                                  </button>
                                )
                              })
                            )}
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    {selectedService && (!hasAutoSlot || isClosedDay) ? (
                        <div className='rounded-xl border border-amber-200 bg-[linear-gradient(180deg,#fffbeb_0%,#fff7ed_100%)] px-3 py-2.5 text-sm text-amber-800'>
                          Layanan ini belum bisa dibooking pada tanggal yang dipilih. Silakan pilih tanggal atau layanan lain.
                        </div>
                    ) : null}
                    <div className='flex justify-end pt-0.5'>
                      <Button type='button' className='rounded-xl px-5' onClick={handleContinueToStep2} style={{ backgroundColor: primaryColor }}>
                        Lanjut
                      </Button>
                    </div>
                  </>
                ) : null}

                {currentStep === 2 ? (
                  <>
                    <div className='rounded-xl border border-sky-100 bg-[linear-gradient(180deg,#f0f9ff_0%,#ffffff_100%)] p-3 text-sm text-slate-600'>
                      <p className='font-medium text-slate-900'>{selectedService?.service_name}</p>
                      <p>{selectedDateLabel}</p>
                    </div>
                    <div className='grid gap-2.5'>
                      <FormField control={form.control} name='visitor_name' render={({ field }) => (
                        <FormItem>
                          <FormLabel>Nama</FormLabel>
                          <FormControl><Input className='h-11 rounded-xl border-sky-100 bg-white text-sm' placeholder='Nama Anda' {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      {isBookingFieldEnabled(bookingFieldMap, 'visitor_phone') ? (
                        <FormField control={form.control} name='visitor_phone' render={({ field }) => (
                          <FormItem>
                            <FormLabel>{getBookingFieldLabel(bookingFieldMap, 'visitor_phone')}{isBookingFieldRequired(bookingFieldMap, 'visitor_phone') ? ' *' : ''}</FormLabel>
                          <FormControl><Input className='h-11 rounded-xl border-sky-100 bg-white text-sm' placeholder='08xxxxxxxxxx' {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                      ) : null}
                      {isBookingFieldEnabled(bookingFieldMap, 'visitor_email') ? (
                        <FormField control={form.control} name='visitor_email' render={({ field }) => (
                          <FormItem>
                            <FormLabel>{getBookingFieldLabel(bookingFieldMap, 'visitor_email')}{isBookingFieldRequired(bookingFieldMap, 'visitor_email') ? ' *' : ''}</FormLabel>
                            <FormControl><Input className='h-11 rounded-xl border-sky-100 bg-white text-sm' placeholder='nama@email.test' {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                      ) : null}
                      {isBookingFieldEnabled(bookingFieldMap, 'notes') ? (
                        <FormField control={form.control} name='notes' render={({ field }) => (
                          <FormItem>
                            <FormLabel>{getBookingFieldLabel(bookingFieldMap, 'notes')}{isBookingFieldRequired(bookingFieldMap, 'notes') ? ' *' : ''}</FormLabel>
                            <FormControl><Textarea className='min-h-24 rounded-xl border-sky-100 bg-white text-sm' placeholder='Catatan tambahan bila diperlukan' {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                      ) : null}
                    </div>
                    <div className='flex items-center justify-between gap-3 pt-0.5'>
                      <Button type='button' variant='outline' className='rounded-xl' onClick={() => setCurrentStep(1)}>Kembali</Button>
                      <Button type='button' className='rounded-xl px-5' onClick={handleContinueToStep3} style={{ backgroundColor: primaryColor }}>
                        Lanjut
                      </Button>
                    </div>
                  </>
                ) : null}

                {currentStep === 3 ? (
                  <>
                    <div className='space-y-2'>
                      <div className='rounded-xl border border-sky-100 bg-[linear-gradient(180deg,#f8fbff_0%,#ffffff_100%)] p-3'>
                        <p className='text-xs uppercase tracking-[0.16em] text-slate-400'>Tanggal</p>
                        <p className='mt-1 font-medium text-slate-950'>{selectedDateLabel}</p>
                      </div>
                      <div className='rounded-xl border border-indigo-100 bg-[linear-gradient(180deg,#eef2ff_0%,#ffffff_100%)] p-3'>
                        <p className='text-xs uppercase tracking-[0.16em] text-slate-400'>Layanan</p>
                        <p className='mt-1 font-medium text-slate-950'>{selectedService?.service_name ?? '-'}</p>
                        <p className='mt-1 text-sm text-slate-500'>{selectedServiceRemaining ?? selectedServiceQuota} slot tersisa</p>
                      </div>
                      <div className='rounded-xl border border-emerald-100 bg-[linear-gradient(180deg,#ecfdf5_0%,#ffffff_100%)] p-3'>
                        <p className='text-xs uppercase tracking-[0.16em] text-slate-400'>Data pengunjung</p>
                        <p className='mt-1 font-medium text-slate-950'>{form.getValues('visitor_name') || '-'}</p>
                        {isBookingFieldEnabled(bookingFieldMap, 'visitor_phone') && form.getValues('visitor_phone') ? <p className='mt-1 text-sm text-slate-600'>{form.getValues('visitor_phone')}</p> : null}
                        {isBookingFieldEnabled(bookingFieldMap, 'visitor_email') && form.getValues('visitor_email') ? <p className='mt-1 text-sm text-slate-600'>{form.getValues('visitor_email')}</p> : null}
                        {isBookingFieldEnabled(bookingFieldMap, 'notes') && form.getValues('notes') ? <p className='mt-1 text-sm text-slate-600'>{form.getValues('notes')}</p> : null}
                      </div>
                    </div>
                    <div className='flex items-center justify-between gap-3 pt-0.5'>
                      <Button type='button' variant='outline' className='rounded-xl' onClick={() => setCurrentStep(2)}>Kembali</Button>
                      <Button type='submit' className='rounded-xl px-5' disabled={bookingMutation.isPending || !canContinueToStep2} style={{ backgroundColor: primaryColor }}>
                        {bookingMutation.isPending ? 'Menyimpan...' : 'Simpan booking'}
                      </Button>
                    </div>
                  </>
                ) : null}

                {currentStep === 4 && booked ? (
                  <>
                    <div className='space-y-3 print:space-y-2.5'>
                      <div className='rounded-xl border border-emerald-200 bg-[linear-gradient(180deg,#ecfdf5_0%,#f0fdf4_100%)] p-3 text-emerald-950 print:border-black print:bg-white'>
                        <div className='flex items-center gap-3'>
                          <CheckCircle2 className='size-5 text-emerald-700 print:text-black' />
                          <div>
                            <p className='font-semibold'>Booking berhasil</p>
                            <p className='text-sm text-emerald-900/80 print:text-black'>Tunjukkan tiket ini saat check-in.</p>
                          </div>
                        </div>
                      </div>

                      <div className='rounded-[1.1rem] border-2 border-dashed border-sky-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fbff_100%)] p-3.5 shadow-[0_8px_20px_rgba(14,165,233,0.06)] print:border-black print:shadow-none'>
                        <div className='border-b border-dashed border-slate-200 pb-3 print:border-black'>
                          <p className='text-xs uppercase tracking-[0.16em] text-slate-400 print:text-black'>Tiket Booking</p>
                          <p className='mt-2 text-2xl font-semibold text-slate-950'>{booked.booking_code}</p>
                        </div>
                        <div className='mt-3 grid gap-2.5 text-sm text-slate-700 print:text-black'>
                          <div>
                            <p className='text-xs uppercase tracking-[0.16em] text-slate-400 print:text-black'>Tenant</p>
                            <p className='mt-1 font-medium'>{tenantLabel}</p>
                          </div>
                          <div>
                            <p className='text-xs uppercase tracking-[0.16em] text-slate-400 print:text-black'>Layanan</p>
                            <p className='mt-1 font-medium'>{booked.service?.name ?? selectedService?.service_name ?? '-'}</p>
                          </div>
                          <div>
                            <p className='text-xs uppercase tracking-[0.16em] text-slate-400 print:text-black'>Tanggal Kunjungan</p>
                            <p className='mt-1 font-medium'>{selectedDateLabel}</p>
                          </div>
                          <div>
                            <p className='text-xs uppercase tracking-[0.16em] text-slate-400 print:text-black'>Nama Pengunjung</p>
                            <p className='mt-1 font-medium'>{form.getValues('visitor_name') || '-'}</p>
                          </div>
                          <div>
                            <p className='text-xs uppercase tracking-[0.16em] text-slate-400 print:text-black'>Waktu Booking</p>
                            <p className='mt-1 font-medium'>{new Date(booked.slot_start_at).toLocaleString('id-ID')}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className='flex items-center justify-between gap-3 print:hidden'>
                      <Button type='button' variant='outline' className='rounded-xl' onClick={() => setCurrentStep(3)}>
                        Kembali
                      </Button>
                      <Button type='button' className='rounded-xl px-5' onClick={handlePrintTicket} style={{ backgroundColor: primaryColor }}>
                        <Printer className='size-4' />
                        Cetak tiket
                      </Button>
                    </div>
                  </>
                ) : null}
              </form>
            </Form>
            {showPoweredBy ? (
              <div className='mt-3 border-t border-slate-100 pt-3 text-center text-[11px] text-slate-400 print:hidden'>
                Powered by <span className='font-semibold text-slate-500'>Antreo</span>
              </div>
            ) : null}
          </CardContent>
        </Card>
    </PageShell>
  )
}

function formatTimeRange(service: ServiceDailyQuotaRecord) {
  const start = service.open_time?.slice(0, 5) ?? '08:00'
  const end = service.close_time?.slice(0, 5) ?? '16:00'

  return `${start} - ${end}`
}

function formatTenantDisplayName(tenantCode: string) {
  if (!tenantCode) {
    return 'Antrean Appointment'
  }

  return tenantCode
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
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

function getTenantCodeFromCurrentUrl() {
  if (typeof window === 'undefined') {
    return ''
  }

  return new URLSearchParams(window.location.search).get('tenant')?.trim().toUpperCase() ?? ''
}

function isBookingFieldEnabled(bookingFieldMap: Map<string, { enabled: boolean }>, key: string) {
  return bookingFieldMap.get(key)?.enabled ?? true
}

function isBookingFieldRequired(bookingFieldMap: Map<string, { required: boolean }>, key: string) {
  return bookingFieldMap.get(key)?.required ?? false
}

function getBookingFieldLabel(bookingFieldMap: Map<string, { label: string }>, key: string) {
  return bookingFieldMap.get(key)?.label ?? key
}

function validateDynamicBookingFields(
  values: BookingFormValues,
  bookingFieldMap: Map<string, { label: string; enabled: boolean; required: boolean }>,
  setError: ReturnType<typeof useForm<BookingFormValues>>['setError'],
  clearErrors: ReturnType<typeof useForm<BookingFormValues>>['clearErrors']
) {
  clearErrors(['visitor_phone', 'visitor_email', 'notes'])

  let isValid = true
  for (const key of ['visitor_phone', 'visitor_email', 'notes'] as const) {
    const config = bookingFieldMap.get(key)
    if (!config?.enabled) {
      continue
    }

    const value = values[key].trim()
    if (config.required && value === '') {
      setError(key, { type: 'manual', message: `${config.label} wajib diisi.` })
      isValid = false
      continue
    }

    if (key === 'visitor_email' && value !== '' && !z.string().email().safeParse(value).success) {
      setError(key, { type: 'manual', message: 'Email tidak valid' })
      isValid = false
    }
  }

  return isValid
}
