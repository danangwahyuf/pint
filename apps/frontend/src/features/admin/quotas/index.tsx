import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, RefreshCcw, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { LocationSelect } from '@/features/admin/components/location-select'
import { fetchLocations } from '@/lib/api/locations'
import {
  deleteServiceDailyQuotaOverride,
  deleteServiceWeekdayQuotaDefault,
  fetchServiceDailyQuotaOverrides,
  fetchServiceDailyQuotas,
  upsertServiceDailyQuota,
  upsertServiceWeekdayQuotaDefault,
  type ServiceDailyQuotaRecord,
} from '@/lib/api/service-daily-quotas'
import { serviceWeekdayOptions } from '@/lib/api/services'
import { PageShell } from '@/components/page-shell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const today = new Date().toISOString().slice(0, 10)

type QuotaValues = {
  quota: string
}

type OverrideFormState = QuotaValues & {
  serviceId: string
  quotaDate: string
}

export function AdminQuotasPage() {
  const queryClient = useQueryClient()
  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(null)

  const [activeWeekday, setActiveWeekday] = useState<string | null>(null)
  const [dailyModalOpen, setDailyModalOpen] = useState(false)
  const [dailyDrafts, setDailyDrafts] = useState<Record<number, QuotaValues>>({})

  const [overrideModalOpen, setOverrideModalOpen] = useState(false)
  const [editingOverride, setEditingOverride] = useState<ServiceDailyQuotaRecord | null>(null)
  const [overrideForm, setOverrideForm] = useState<OverrideFormState>({
    serviceId: '',
    quotaDate: today,
    quota: '0',
  })

  const locationsQuery = useQuery({
    queryKey: ['locations', 'quotas'],
    queryFn: fetchLocations,
  })

  const overrideListQuery = useQuery({
    queryKey: ['service-daily-quota-overrides', selectedLocationId],
    queryFn: () => fetchServiceDailyQuotaOverrides({
      location_id: selectedLocationId ?? undefined,
    }),
  })

  const weekdaySummaryQueries = useQueries({
    queries: serviceWeekdayOptions.map((day) => ({
      queryKey: ['service-daily-quotas', 'weekday-summary', day.value, selectedLocationId],
      queryFn: () => fetchServiceDailyQuotas({
        quota_date: getSampleDateForWeekday(Number(day.value)),
        location_id: selectedLocationId ?? undefined,
      }),
    })),
  })

  const weekdaySampleDate = useMemo(
    () => getSampleDateForWeekday(Number(activeWeekday ?? '0')),
    [activeWeekday]
  )

  const weekdayRowsQuery = useQuery({
    queryKey: ['service-daily-quotas', 'weekday-modal', weekdaySampleDate, selectedLocationId],
    queryFn: () => fetchServiceDailyQuotas({
      quota_date: weekdaySampleDate,
      location_id: selectedLocationId ?? undefined,
    }),
    enabled: dailyModalOpen && activeWeekday !== null,
  })

  const overrideServiceOptionsQuery = useQuery({
    queryKey: ['service-daily-quotas', 'override-form', overrideForm.quotaDate, selectedLocationId],
    queryFn: () => fetchServiceDailyQuotas({
      quota_date: overrideForm.quotaDate,
      location_id: selectedLocationId ?? undefined,
    }),
    enabled: overrideModalOpen,
  })

  useEffect(() => {
    if (!dailyModalOpen) return

    setDailyDrafts(
      Object.fromEntries(
        (weekdayRowsQuery.data ?? []).map((row) => [
          row.service_id,
          {
            quota: String(row.weekday_default_quota.daily_quota ?? row.base_quota.daily_quota),
          },
        ])
      )
    )
  }, [dailyModalOpen, weekdayRowsQuery.data])

  useEffect(() => {
    if (!overrideModalOpen) return
    if (editingOverride) return

    const firstService = overrideServiceOptionsQuery.data?.[0]
    if (!firstService) return
    if (overrideForm.serviceId !== '') return

    setOverrideForm((current) => ({
      ...current,
      serviceId: String(firstService.service_id),
    }))
  }, [editingOverride, overrideForm.serviceId, overrideModalOpen, overrideServiceOptionsQuery.data])

  const locationsById = useMemo(
    () => new Map((locationsQuery.data ?? []).map((location) => [location.id, location])),
    [locationsQuery.data]
  )
  const overrideRows = overrideListQuery.data ?? []
  const weekdaySummaries = serviceWeekdayOptions.map((day, index) => {
    const rows = weekdaySummaryQueries[index]?.data ?? []

    return {
      ...day,
      serviceCount: rows.length,
      dailyQuota: rows.reduce((total, row) => total + (row.weekday_default_quota.daily_quota ?? row.base_quota.daily_quota), 0),
      bookingQuota: rows.reduce((total, row) => total + (row.weekday_default_quota.booking_quota ?? row.base_quota.booking_quota), 0),
      onsiteQuota: rows.reduce((total, row) => total + (row.weekday_default_quota.onsite_quota ?? row.base_quota.onsite_quota), 0),
      isLoading: weekdaySummaryQueries[index]?.isLoading ?? false,
    }
  })

  const saveWeekdayQuotaMutation = useMutation({
    mutationFn: async (params: { serviceId: number; weekday: number; values: QuotaValues }) => {
      const quota = Number(params.values.quota)
      return upsertServiceWeekdayQuotaDefault(params.serviceId, params.weekday, {
        daily_quota: quota,
        booking_quota: quota,
        onsite_quota: quota,
      })
    },
    onSuccess: (_, variables) => {
      const row = weekdayRowsQuery.data?.find((item) => item.service_id === variables.serviceId)
      toast.success(`Kuota harian ${row?.service_name ?? 'layanan'} disimpan.`)
      void queryClient.invalidateQueries({ queryKey: ['service-daily-quotas'] })
    },
  })

  const resetWeekdayQuotaMutation = useMutation({
    mutationFn: async (params: { serviceId: number; weekday: number }) => {
      return deleteServiceWeekdayQuotaDefault(params.serviceId, params.weekday)
    },
    onSuccess: (_, variables) => {
      const row = weekdayRowsQuery.data?.find((item) => item.service_id === variables.serviceId)
      toast.success(`Kuota harian ${row?.service_name ?? 'layanan'} dikembalikan ke bawaan.`)
      void queryClient.invalidateQueries({ queryKey: ['service-daily-quotas'] })
    },
  })

  const saveOverrideMutation = useMutation({
    mutationFn: async () => {
      const quota = Number(overrideForm.quota)
      return upsertServiceDailyQuota(Number(overrideForm.serviceId), {
        quota_date: overrideForm.quotaDate,
        daily_quota: quota,
        booking_quota: quota,
        onsite_quota: quota,
      })
    },
    onSuccess: (_, __) => {
      toast.success(`Override tanggal ${overrideForm.quotaDate} disimpan.`)
      setOverrideModalOpen(false)
      setEditingOverride(null)
      void queryClient.invalidateQueries({ queryKey: ['service-daily-quotas'] })
      void queryClient.invalidateQueries({ queryKey: ['service-daily-quota-overrides'] })
    },
  })

  const deleteOverrideMutation = useMutation({
    mutationFn: async () => {
      return deleteServiceDailyQuotaOverride(Number(overrideForm.serviceId), overrideForm.quotaDate)
    },
    onSuccess: () => {
      toast.success(`Override tanggal ${overrideForm.quotaDate} dihapus.`)
      setOverrideModalOpen(false)
      setEditingOverride(null)
      void queryClient.invalidateQueries({ queryKey: ['service-daily-quotas'] })
      void queryClient.invalidateQueries({ queryKey: ['service-daily-quota-overrides'] })
    },
  })

  function openWeekdayModal(weekday: string) {
    setActiveWeekday(weekday)
    setDailyModalOpen(true)
  }

  function updateDailyDraft(serviceId: number, field: keyof QuotaValues, value: string) {
    setDailyDrafts((current) => ({
      ...current,
      [serviceId]: {
        ...(current[serviceId] ?? { quota: '0' }),
        [field]: value,
      },
    }))
  }

  function openCreateOverrideModal() {
    setEditingOverride(null)
    setOverrideForm({
      serviceId: '',
      quotaDate: today,
      quota: '0',
    })
    setOverrideModalOpen(true)
  }

  function openEditOverrideModal(row: ServiceDailyQuotaRecord) {
    setEditingOverride(row)
    setOverrideForm({
      serviceId: String(row.service_id),
      quotaDate: row.quota_date,
      quota: String(row.override_quota.daily_quota ?? row.effective_quota.daily_quota),
    })
    setOverrideModalOpen(true)
  }

  const overrideServiceOptions = overrideServiceOptionsQuery.data ?? []
  const selectedOverrideService = overrideServiceOptions.find(
    (row) => String(row.service_id) === overrideForm.serviceId
  )

  return (
    <PageShell
      title='Kuota'
      description='Kelola kuota harian per hari dan override tanggal tertentu.'
      actions={
        <Button
          variant='outline'
          className='gap-2'
          onClick={() => {
            void queryClient.invalidateQueries({ queryKey: ['service-daily-quotas'] })
            void queryClient.invalidateQueries({ queryKey: ['service-daily-quota-overrides'] })
          }}
        >
          <RefreshCcw className='size-4' />
          Muat ulang
        </Button>
      }
    >
      <div className='mb-4 space-y-2'>
        <p className='text-sm font-medium'>Lokasi</p>
        <LocationSelect
          value={selectedLocationId == null ? '__empty__' : String(selectedLocationId)}
          onChange={(value) => setSelectedLocationId(value === '__empty__' ? null : Number(value))}
          allowEmpty
          emptyLabel='Semua lokasi aktif'
          placeholder='Pilih lokasi'
        />
      </div>

      <Tabs defaultValue='daily' className='space-y-4'>
        <TabsList>
          <TabsTrigger value='daily'>Kuota per Hari</TabsTrigger>
          <TabsTrigger value='override'>Override Tanggal</TabsTrigger>
        </TabsList>

        <TabsContent value='daily'>
          <Card>
            <CardHeader>
              <CardTitle>Daftar Hari</CardTitle>
              <CardDescription>Lihat total kuota per hari, lalu klik `Atur` untuk membuka modal pengaturan layanan di hari tersebut.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className='rounded-xl border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Hari</TableHead>
                      <TableHead>Jumlah Layanan</TableHead>
                      <TableHead>Total Kuota</TableHead>
                      <TableHead className='text-right'>Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {weekdaySummaries.map((day) => (
                      <TableRow key={day.value}>
                        <TableCell>
                          <p className='font-medium'>{day.label}</p>
                        </TableCell>
                        <TableCell>
                          <p className='text-sm text-muted-foreground'>{day.isLoading ? 'Memuat...' : `${day.serviceCount} layanan`}</p>
                        </TableCell>
                        <TableCell>{day.isLoading ? '-' : day.dailyQuota}</TableCell>
                        <TableCell className='text-right'>
                          <Button variant='outline' size='sm' onClick={() => openWeekdayModal(day.value)}>
                            Atur
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value='override'>
          <Card>
            <CardHeader className='flex flex-row items-center justify-between space-y-0'>
              <div className='space-y-1'>
                <CardTitle>Daftar Override</CardTitle>
                <CardDescription>Daftar tanggal yang memiliki kuota khusus. Anda bisa tambah baru atau edit yang sudah ada.</CardDescription>
              </div>
              <Button className='gap-2' onClick={openCreateOverrideModal}>
                <Plus className='size-4' />
                Tambah Override
              </Button>
            </CardHeader>
            <CardContent>
              <div className='rounded-xl border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tanggal</TableHead>
                      <TableHead>Layanan</TableHead>
                      <TableHead>Lokasi</TableHead>
                      <TableHead>Kuota Override</TableHead>
                      <TableHead>Terpakai</TableHead>
                      <TableHead className='text-right'>Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {overrideListQuery.isLoading ? (
                      <TableRow><TableCell colSpan={6} className='h-24 text-center text-muted-foreground'>Memuat daftar override...</TableCell></TableRow>
                    ) : overrideRows.length === 0 ? (
                      <TableRow><TableCell colSpan={6} className='h-24 text-center text-muted-foreground'>Belum ada override tanggal.</TableCell></TableRow>
                    ) : (
                      overrideRows.map((row) => (
                        <TableRow key={`${row.service_id}-${row.quota_date}`}>
                          <TableCell>
                            <div>
                              <p className='font-medium'>{formatDateLabel(row.quota_date)}</p>
                              <p className='text-xs text-muted-foreground'>{row.weekday_label}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>
                              <p className='font-medium'>{row.service_name}</p>
                              <p className='text-xs text-muted-foreground'>{row.service_code}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <p className='text-sm text-muted-foreground'>{locationsById.get(row.location_id ?? 0)?.name ?? 'Tanpa lokasi khusus'}</p>
                          </TableCell>
                          <TableCell>
                            <p className='text-sm text-muted-foreground'>{row.override_quota.daily_quota ?? row.effective_quota.daily_quota}</p>
                          </TableCell>
                          <TableCell>
                            <p className='text-sm text-muted-foreground'>{row.usage.daily_used}</p>
                          </TableCell>
                          <TableCell className='text-right'>
                            <Button variant='outline' size='sm' className='gap-2' onClick={() => openEditOverrideModal(row)}>
                              <Pencil className='size-4' />
                              Edit
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={dailyModalOpen} onOpenChange={setDailyModalOpen}>
        <DialogContent className='!inset-0 !left-0 !top-0 !h-screen !w-screen !max-w-none !translate-x-0 !translate-y-0 !rounded-none !border-0 !p-0 sm:!max-w-none overflow-hidden'>
          <DialogHeader>
            <div className='border-b px-6 py-4'>
              <DialogTitle>Set Kuota Harian {serviceWeekdayOptions.find((day) => day.value === activeWeekday)?.label ?? ''}</DialogTitle>
              <DialogDescription>Atur kuota layanan untuk hari ini. Simpan per layanan setelah mengubah nilainya.</DialogDescription>
            </div>
          </DialogHeader>
          <div className='h-[calc(100vh-88px)] overflow-auto px-6 py-4'>
            <div className='rounded-xl border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Layanan</TableHead>
                  <TableHead>Lokasi</TableHead>
                  <TableHead>Kuota</TableHead>
                  <TableHead className='text-right'>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {weekdayRowsQuery.isLoading ? (
                  <TableRow><TableCell colSpan={4} className='h-24 text-center text-muted-foreground'>Memuat layanan...</TableCell></TableRow>
                ) : (weekdayRowsQuery.data ?? []).length === 0 ? (
                  <TableRow><TableCell colSpan={4} className='h-24 text-center text-muted-foreground'>Belum ada layanan aktif.</TableCell></TableRow>
                ) : (
                  (weekdayRowsQuery.data ?? []).map((row) => {
                    const draft = dailyDrafts[row.service_id] ?? createQuotaValues(row)
                    const isSaving = saveWeekdayQuotaMutation.isPending && saveWeekdayQuotaMutation.variables?.serviceId === row.service_id
                    const isResetting = resetWeekdayQuotaMutation.isPending && resetWeekdayQuotaMutation.variables?.serviceId === row.service_id

                    return (
                      <TableRow key={row.service_id}>
                        <TableCell>
                          <div>
                            <p className='font-medium'>{row.service_name}</p>
                            <p className='text-xs text-muted-foreground'>{row.service_code}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <p className='text-sm text-muted-foreground'>{locationsById.get(row.location_id ?? 0)?.name ?? 'Tanpa lokasi khusus'}</p>
                        </TableCell>
                        <TableCell>
                          <Input
                            aria-label={`Kuota ${row.service_name}`}
                            value={draft.quota}
                            onChange={(event) => updateDailyDraft(row.service_id, 'quota', event.target.value)}
                          />
                        </TableCell>
                        <TableCell className='text-right'>
                          <div className='flex justify-end gap-2'>
                            <Button
                              variant='outline'
                              size='sm'
                              disabled={!row.has_weekday_default || isResetting}
                              onClick={() => resetWeekdayQuotaMutation.mutate({
                                serviceId: row.service_id,
                                weekday: Number(activeWeekday),
                              })}
                            >
                              <RotateCcw className='mr-2 size-4' />
                              {isResetting ? 'Menghapus...' : 'Reset'}
                            </Button>
                            <Button
                              size='sm'
                              disabled={isSaving}
                              onClick={() => saveWeekdayQuotaMutation.mutate({
                                serviceId: row.service_id,
                                weekday: Number(activeWeekday),
                                values: draft,
                              })}
                            >
                              {isSaving ? 'Menyimpan...' : 'Simpan'}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={overrideModalOpen} onOpenChange={setOverrideModalOpen}>
        <DialogContent className='sm:max-w-2xl'>
          <DialogHeader>
            <DialogTitle>{editingOverride ? 'Edit Override' : 'Tambah Override'}</DialogTitle>
            <DialogDescription>Tentukan tanggal, layanan, dan kuota override yang akan dipakai pada tanggal tersebut.</DialogDescription>
          </DialogHeader>

          <div className='grid gap-4 md:grid-cols-2'>
            <div className='space-y-2'>
              <p className='text-sm font-medium'>Tanggal</p>
              <Input
                aria-label='Tanggal override'
                type='date'
                value={overrideForm.quotaDate}
                onChange={(event) => {
                  const nextDate = event.target.value
                  setOverrideForm((current) => ({
                    ...current,
                    quotaDate: nextDate,
                    serviceId: editingOverride ? current.serviceId : '',
                  }))
                }}
              />
            </div>
            <div className='space-y-2'>
              <p className='text-sm font-medium'>Layanan</p>
              <Select
                value={overrideForm.serviceId}
                onValueChange={(value) => setOverrideForm((current) => ({ ...current, serviceId: value }))}
                disabled={editingOverride !== null}
              >
                <SelectTrigger>
                  <SelectValue placeholder='Pilih layanan' />
                </SelectTrigger>
                <SelectContent>
                  {overrideServiceOptions.map((row) => (
                    <SelectItem key={row.service_id} value={String(row.service_id)}>
                      {row.service_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className='space-y-2'>
              <p className='text-sm font-medium'>Kuota</p>
              <Input
                aria-label='Kuota'
                value={overrideForm.quota}
                onChange={(event) => setOverrideForm((current) => ({ ...current, quota: event.target.value }))}
              />
            </div>
          </div>

          {selectedOverrideService ? (
            <div className='rounded-xl border bg-muted/30 p-4 text-sm text-muted-foreground'>
              <p className='font-medium text-foreground'>{selectedOverrideService.service_name}</p>
              <p className='mt-1'>Kuota aktif saat ini untuk {formatDateLabel(overrideForm.quotaDate)}:</p>
              <p className='mt-2'>Kuota: {selectedOverrideService.effective_quota.daily_quota}</p>
            </div>
          ) : null}

          <DialogFooter className='justify-between'>
            <Button
              type='button'
              variant='outline'
              disabled={!editingOverride || deleteOverrideMutation.isPending}
              onClick={() => deleteOverrideMutation.mutate()}
            >
              <RotateCcw className='mr-2 size-4' />
              {deleteOverrideMutation.isPending ? 'Menghapus...' : 'Hapus Override'}
            </Button>
            <div className='flex gap-2'>
              <Button type='button' variant='outline' onClick={() => setOverrideModalOpen(false)}>Batal</Button>
              <Button
                type='button'
                disabled={overrideForm.serviceId === '' || saveOverrideMutation.isPending}
                onClick={() => saveOverrideMutation.mutate()}
              >
                {saveOverrideMutation.isPending ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}

function createQuotaValues(row: ServiceDailyQuotaRecord): QuotaValues {
  return {
    quota: String(row.weekday_default_quota.daily_quota ?? row.base_quota.daily_quota),
  }
}

function getSampleDateForWeekday(weekday: number) {
  const baseSunday = new Date('2026-01-04T00:00:00')
  const result = new Date(baseSunday)
  result.setDate(baseSunday.getDate() + weekday)
  return result.toISOString().slice(0, 10)
}

function getWeekdayLabel(date: string) {
  const weekday = new Date(`${date}T00:00:00`).getDay()
  return serviceWeekdayOptions.find((item) => Number(item.value) === weekday)?.label ?? 'Tidak diketahui'
}

function formatDateLabel(value: string) {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${value}T00:00:00`))
}
