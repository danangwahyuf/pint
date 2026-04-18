import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertCircle, CalendarDays, CheckCircle2, ChevronRight, Clock3, Landmark, TicketCheck } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { createPublicBooking, getDefaultBookingFormValues, type BookingFormValues } from '@/lib/api/bookings'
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
  const form = useForm<BookingFormValues>({
    resolver: zodResolver(bookingFormSchema),
    defaultValues: {
      ...getDefaultBookingFormValues(),
      booking_date: '',
    },
  })

  const bookingMutation = useMutation({
    mutationFn: (values: BookingFormValues) =>
      tenantCode ? createPublicBooking(values, { tenantCode }) : createPublicBooking(values),
  })
  const selectedServiceId = form.watch('service_id')
  const bookingDate = form.watch('booking_date')
  const slotStartTime = form.watch('slot_start_time')
  const availabilityQuery = useQuery({
    queryKey: ['booking-availability', tenantCode ?? 'default', bookingDate || 'empty'],
    queryFn: () => fetchPublicBookingAvailability({ quota_date: bookingDate, tenantCode }),
    enabled: bookingDate !== '',
  })
  const booked = bookingMutation.data

  const availableServices = availabilityQuery.data ?? []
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

  const availabilityHint = useMemo(() => {
    if (!selectedService) {
      return 'Pilih layanan terlebih dahulu untuk melihat pilihan waktu yang tersedia.'
    }

    if (isClosedDay) {
      return `Layanan ini tidak melayani pada ${formatDateLabel(bookingDate)}. Silakan pilih tanggal lain.`
    }

    const quotaValue = selectedService.effective_quota.booking_quota ?? 0
    if (quotaValue <= 0) {
      return 'Layanan ini tidak memiliki batas kuota booking. Pilihan waktu di bawah dapat dipakai sebagai panduan kunjungan.'
    }

    return `Kuota booking layanan ini adalah ${quotaValue} per hari. Pilihan waktu di bawah membantu Anda memilih jam kunjungan yang sesuai pada hari tersebut.`
  }, [bookingDate, isClosedDay, selectedService])

  const selectedSlotSuggestion = slotSuggestions.find((slot) => slot.start === slotStartTime) ?? null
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
    form.setValue('service_id', '', { shouldDirty: true })
    form.setValue('slot_start_time', '', { shouldDirty: true })
    form.setValue('slot_end_time', '', { shouldDirty: true })
  }, [bookingDate, form])

  const heroService = selectedService ?? availableServices[0] ?? null
  const heroHours = heroService ? formatTimeRange(heroService) : '08:00 - 16:00'
  const tenantLabel = formatTenantDisplayName(tenantCode)

  return (
    <PageShell title='Antrean Appointment' description={tenantLabel} className='gap-4 p-0 md:p-0'>
      <div className='overflow-hidden rounded-[2rem] bg-linear-to-br from-sky-100 via-indigo-100 to-white shadow-sm ring-1 ring-border'>
        <div className='relative px-5 py-6 md:px-7 md:py-8'>
          <div className='absolute inset-y-0 right-0 w-2/5 bg-radial-[circle_at_center] from-white/80 via-white/20 to-transparent' />
          <div className='absolute -right-8 bottom-0 h-32 w-32 rounded-full bg-indigo-200/60 blur-2xl' />
          <div className='absolute -top-8 left-1/3 h-24 w-24 rounded-full bg-sky-200/70 blur-2xl' />
          <div className='relative max-w-md space-y-4'>
            <div className='inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-2 text-sm font-medium text-emerald-700'>
              <span className='size-2 rounded-full bg-emerald-500' />
              BUKA | {heroHours}
            </div>
            <div>
              <h2 className='text-3xl font-semibold tracking-tight text-slate-900'>{tenantLabel}</h2>
              <p className='mt-2 text-sm leading-6 text-slate-600'>Pilih tanggal kunjungan lalu pilih layanan yang masih punya slot booking pada hari tersebut.</p>
            </div>
          </div>
          <div className='absolute top-5 right-5 flex size-11 items-center justify-center rounded-2xl bg-white/85 text-amber-700 shadow-sm'>
            <Landmark className='size-5' />
          </div>
        </div>
      </div>

      {tenantCode ? (
        <div className='rounded-2xl border bg-muted/30 px-4 py-3 text-sm text-muted-foreground'>
          Link ini terkunci untuk tenant <span className='font-medium text-foreground'>{tenantCode}</span>.
        </div>
      ) : null}
      <div className='grid gap-4'>
        <Card>
          <CardHeader>
            <CardTitle>Buat Booking</CardTitle>
            <CardDescription>Mulai dari memilih tanggal kunjungan, lalu pilih layanan dan isi data pengunjung.</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit((values) => {
                const isValid = validateDynamicBookingFields(values, bookingFieldMap, form.setError, form.clearErrors)
                if (!isValid) {
                  return
                }

                bookingMutation.mutate(values)
              })} className='grid gap-4 md:grid-cols-2'>
                <div className='md:col-span-2 rounded-2xl border bg-muted/20 p-4'>
                  <p className='text-sm font-medium text-foreground'>1. Pilih tanggal kunjungan</p>
                  <p className='mt-1 text-sm text-muted-foreground'>Tanggal kunjungan menentukan layanan dan slot waktu yang akan ditampilkan.</p>
                </div>
                <FormField control={form.control} name='booking_date' render={({ field }) => (
                  <FormItem className='md:col-span-2'>
                    <FormLabel>Tanggal kunjungan</FormLabel>
                    <FormControl><Input type='date' min={today} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <div className='md:col-span-2 rounded-2xl border bg-muted/20 p-4'>
                  <p className='text-sm font-medium text-foreground'>2. Pilih layanan</p>
                  <p className='mt-1 text-sm text-muted-foreground'>
                    {bookingDate
                      ? 'Pilih layanan yang ingin dibooking pada tanggal tersebut.'
                      : 'Pilih tanggal kunjungan terlebih dahulu agar layanan bisa dipilih.'}
                  </p>
                </div>
                <FormField control={form.control} name='service_id' render={({ field }) => (
                  <FormItem className='md:col-span-2'>
                    <FormLabel>Layanan</FormLabel>
                    <FormControl>
                      <div className='grid gap-3 md:grid-cols-2'>
                        {!bookingDate ? (
                          <div className='rounded-2xl border border-dashed p-6 text-sm text-muted-foreground'>
                            Pilih tanggal kunjungan terlebih dahulu.
                          </div>
                        ) : availabilityQuery.isLoading ? (
                          <div className='rounded-2xl border border-dashed p-6 text-sm text-muted-foreground'>
                            Memuat layanan yang tersedia...
                          </div>
                        ) : availableServices.length === 0 ? (
                          <div className='rounded-2xl border border-dashed p-6 text-sm text-muted-foreground'>
                            Tidak ada layanan booking yang tersedia pada tanggal ini.
                          </div>
                        ) : (
                          availableServices.map((service) => {
                            const bookingRemaining = service.remaining.booking_remaining
                            const bookingQuota = service.effective_quota.booking_quota
                            const isClosed = !((service.weekly_schedule ?? []).find((day) => day.weekday === getBookingWeekday(bookingDate))?.is_open ?? true)
                            const isFull = bookingRemaining !== null && bookingRemaining <= 0
                            const isDisabled = isClosed || isFull
                            const isSelected = field.value === String(service.service_id)

                            return (
                              <button
                                key={service.service_id}
                                type='button'
                                disabled={isDisabled}
                                className={`w-full overflow-hidden rounded-[1.75rem] text-left shadow-sm transition ring-1 ${isSelected ? 'ring-primary' : 'ring-border'} ${isDisabled ? 'cursor-not-allowed opacity-60' : 'hover:-translate-y-0.5 hover:ring-primary/50'}`}
                                onClick={() => field.onChange(String(service.service_id))}
                              >
                                <div className='grid min-h-36 grid-cols-[1.25fr,1fr] bg-white'>
                                  <div className='flex flex-col justify-between p-5'>
                                    <div>
                                      <p className='text-2xl font-semibold tracking-tight'>{service.service_name}</p>
                                      <p className='mt-2 text-sm text-muted-foreground'>{service.service_code} | {service.queue_mode}</p>
                                    </div>
                                    <div className='space-y-1 text-sm text-muted-foreground'>
                                      <p>1 sesi waktu</p>
                                      <p>{service.estimated_service_minutes ?? 30} menit per kunjungan</p>
                                    </div>
                                  </div>
                                  <div className={`flex flex-col justify-between p-5 text-white ${isDisabled ? 'bg-slate-500' : isSelected ? 'bg-sky-700' : 'bg-sky-800'}`}>
                                    <div className='flex items-start justify-between gap-3'>
                                      <div className='space-y-2'>
                                        <p className='text-sm font-medium text-white/85'>Total Slot Tersedia</p>
                                        <div className='flex items-end gap-1'>
                                          <span className='text-5xl font-semibold leading-none'>{bookingRemaining ?? bookingQuota}</span>
                                          <span className='pb-1 text-lg font-medium text-white/80'>/{bookingQuota > 0 ? bookingQuota : '∞'}</span>
                                        </div>
                                      </div>
                                      <ChevronRight className='mt-1 size-5 shrink-0 text-white/80' />
                                    </div>
                                    <div className='space-y-2'>
                                      <p className='text-xs text-white/80'>{isClosed ? 'Tutup pada tanggal ini' : isFull ? 'Kuota penuh' : `${formatTimeRange(service)} WIB`}</p>
                                      {!isClosed && !isFull ? (
                                        <div className='flex items-center gap-1 text-xs font-medium text-white'>
                                          <TicketCheck className='size-4' />
                                          Tersedia
                                        </div>
                                      ) : null}
                                      {isSelected ? <Badge className='w-fit bg-white text-sky-800 hover:bg-white'>Dipilih</Badge> : null}
                                    </div>
                                  </div>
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
                {bookingDate && selectedService ? (
                  <>
                <div className='md:col-span-2 rounded-[1.75rem] border bg-slate-50 p-5'>
                  <p className='text-sm font-medium text-foreground'>3. Isi data pengunjung</p>
                  <p className='mt-1 text-sm text-muted-foreground'>Lengkapi data sesuai layanan yang dipilih, lalu tentukan jam kunjungan.</p>
                </div>
                <FormField control={form.control} name='visitor_name' render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nama</FormLabel>
                    <FormControl><Input className='h-12 rounded-2xl bg-white' placeholder='Nama Anda' {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                {isBookingFieldEnabled(bookingFieldMap, 'visitor_phone') ? (
                  <FormField control={form.control} name='visitor_phone' render={({ field }) => (
                    <FormItem>
                      <FormLabel>{getBookingFieldLabel(bookingFieldMap, 'visitor_phone')}{isBookingFieldRequired(bookingFieldMap, 'visitor_phone') ? ' *' : ''}</FormLabel>
                      <FormControl><Input className='h-12 rounded-2xl bg-white' placeholder='08xxxxxxxxxx' {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                ) : null}
                {isBookingFieldEnabled(bookingFieldMap, 'visitor_email') ? (
                  <FormField control={form.control} name='visitor_email' render={({ field }) => (
                    <FormItem className='md:col-span-2'>
                      <FormLabel>{getBookingFieldLabel(bookingFieldMap, 'visitor_email')}{isBookingFieldRequired(bookingFieldMap, 'visitor_email') ? ' *' : ''}</FormLabel>
                      <FormControl><Input className='h-12 rounded-2xl bg-white' placeholder='nama@email.test' {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                ) : null}
                <div className='rounded-[1.5rem] border bg-white p-4 text-sm text-muted-foreground'>
                  <div className='mb-2 flex items-center gap-2 text-foreground'><Clock3 className='size-4 text-primary' />Jam operasional</div>
                  <p>{selectedService ? (isClosedDay ? 'Tutup' : `${businessHours.start} - ${businessHours.end}`) : 'Pilih layanan terlebih dahulu'}</p>
                  <p className='mt-1 text-xs'>Slot waktu di bawah disesuaikan dengan durasi layanan dan jam operasional.</p>
                  <p className='mt-1 text-xs'>Hari tutup: {formatClosedWeekdays(selectedService)}</p>
                </div>
                <FormField control={form.control} name='slot_start_time' render={({ field }) => (
                  <FormItem>
                    <FormLabel>Jam mulai</FormLabel>
                    <FormControl><Input type='time' min={businessHours.start} max={businessHours.end} className='h-12 rounded-2xl bg-white' disabled={!selectedService || isClosedDay} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name='slot_end_time' render={({ field }) => (
                  <FormItem>
                    <FormLabel>Jam selesai</FormLabel>
                    <FormControl><Input type='time' min={businessHours.start} max={businessHours.end} className='h-12 rounded-2xl bg-white' disabled={!selectedService || isClosedDay} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className='md:col-span-2 rounded-[1.5rem] border bg-white p-4'>
                  <div className='flex items-center gap-2 text-sm font-medium text-foreground'>
                    <CalendarDays className='size-4 text-primary' />
                    Pilihan waktu
                  </div>
                  <p className='mt-2 text-sm text-muted-foreground'>{availabilityHint}</p>
                  <div className='mt-3 flex flex-wrap gap-2'>
                    {slotSuggestions.length === 0 ? (
                      <div className='flex items-center gap-2 text-sm text-amber-700'>
                        <AlertCircle className='size-4' />
                        {isClosedDay
                          ? 'Layanan tidak melayani pada hari yang dipilih.'
                          : 'Tidak ada waktu yang tersedia dalam jam operasional untuk durasi layanan ini.'}
                      </div>
                    ) : (
                      slotSuggestions.map((slot) => {
                        const isSelected = slot.start === slotStartTime
                        return (
                          <Button
                            key={`${slot.start}-${slot.end}`}
                            type='button'
                            variant={isSelected ? 'default' : 'outline'}
                            size='sm'
                            disabled={slot.disabled}
                            onClick={() => {
                              form.setValue('slot_start_time', slot.start, { shouldDirty: true })
                              form.setValue('slot_end_time', slot.end, { shouldDirty: true })
                            }}
                          >
                            {slot.start} - {slot.end}
                          </Button>
                        )
                      })
                    )}
                  </div>
                </div>
                {isBookingFieldEnabled(bookingFieldMap, 'notes') ? (
                  <FormField control={form.control} name='notes' render={({ field }) => (
                    <FormItem className='md:col-span-2'>
                      <FormLabel>{getBookingFieldLabel(bookingFieldMap, 'notes')}{isBookingFieldRequired(bookingFieldMap, 'notes') ? ' *' : ''}</FormLabel>
                      <FormControl><Textarea className='min-h-28 rounded-2xl bg-white' placeholder='Catatan tambahan bila diperlukan' {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                ) : null}
                <div className='md:col-span-2'>
                  <Button type='submit' className='h-12 w-full rounded-2xl text-base font-semibold md:w-auto' disabled={bookingMutation.isPending || !bookingDate || !selectedService || isClosedDay}>Simpan booking</Button>
                </div>
                  </>
                ) : null}
              </form>
            </Form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Hasil Booking</CardTitle>
            <CardDescription>Kode booking akan ditampilkan di sini setelah berhasil.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            {selectedService ? (
              <div className='rounded-2xl border bg-muted/30 p-4 text-sm text-muted-foreground'>
                <div className='mb-2 flex items-center gap-2 text-foreground'><Clock3 className='size-4 text-primary' />Ringkasan layanan</div>
                <div className='flex items-center justify-between gap-3'>
                  <p>Layanan: {selectedService.service_name}</p>
                  <Badge variant='outline'>{selectedService.queue_mode}</Badge>
                </div>
                <p>Estimasi durasi: {estimatedMinutes} menit</p>
                <p>Tanggal kunjungan: {bookingDate ? formatDateLabel(bookingDate) : '-'}</p>
                <p>Waktu terpilih: {slotStartTime || '-'} {selectedSlotSuggestion ? `- ${selectedSlotSuggestion.end}` : ''}</p>
                <p>Kuota booking: {selectedService.effective_quota.booking_quota || 'Tanpa batas'}</p>
                <p>Sisa booking: {selectedService.remaining.booking_remaining ?? 'Tanpa batas'}</p>
                <p>Hari tutup: {formatClosedWeekdays(selectedService)}</p>
              </div>
            ) : null}
            {booked ? (
              <>
                <div className='rounded-2xl border bg-emerald-50 p-6 text-emerald-950'>
                  <div className='mb-3 flex items-center gap-3'><CheckCircle2 className='size-5 text-emerald-700' /><h2 className='font-semibold'>Booking berhasil</h2></div>
                  <p className='text-sm text-emerald-900/80'>Simpan kode ini untuk check-in saat Anda datang ke lokasi.</p>
                  <p className='mt-4 text-3xl font-semibold tracking-tight'>{booked.booking_code}</p>
                </div>
                <div className='rounded-2xl border p-4 text-sm text-muted-foreground'>
                  <p>Layanan: {booked.service?.name ?? booked.service_id}</p>
                  <p>Tanggal: {booked.booking_date}</p>
                  <p>Mulai: {new Date(booked.slot_start_at).toLocaleString('id-ID')}</p>
                  <p>Selesai: {new Date(booked.slot_end_at).toLocaleString('id-ID')}</p>
                </div>
              </>
            ) : (
              <div className='rounded-2xl border bg-muted/30 p-6'>
                <div className='mb-3 flex items-center gap-3'><CalendarDays className='size-5 text-primary' /><h2 className='font-semibold'>Booking tersedia</h2></div>
                <p className='text-sm text-muted-foreground'>Pilih layanan, tentukan tanggal dan waktu kunjungan, lalu simpan booking untuk mendapatkan kode kunjungan.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PageShell>
  )
}

function formatClosedWeekdays(service: ServiceDailyQuotaRecord | null) {
  if (!service) {
    return 'Belum dipilih'
  }

  const closedDays = (service.weekly_schedule ?? []).filter((day) => !day.is_open)

  if (closedDays.length === 0) {
    return 'Tidak ada'
  }

  return closedDays
    .map((day) => day.label)
    .join(', ')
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
