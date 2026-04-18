import { type ReactNode, useMemo, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, CircleOff, Pencil, Plus, Power, Search, Trash2, X } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { CrudFoundationBanner } from '@/features/admin/components/crud-foundation-banner'
import { EntityStatusBadge } from '@/features/admin/components/entity-status-badge'
import {
  createService,
  deleteService,
  fetchServices,
  getDefaultServiceFormValues,
  mapServiceToFormValues,
  serviceQueueModes,
  serviceStatuses,
  updateService,
  type ServiceFormValues,
  type ServiceRecord,
} from '@/lib/api/services'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { PageShell } from '@/components/page-shell'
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
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { LocationSelect } from '@/features/admin/components/location-select'
import { Switch } from '@/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const serviceDetailsFormSchema = z.object({
  location_id: z.string().min(1, 'Lokasi wajib dipilih'),
  code: z.string().min(2, 'Kode minimal 2 karakter'),
  name: z.string().min(3, 'Nama layanan minimal 3 karakter'),
  queue_mode: z.string().min(1, 'Pilih mode antrean'),
  status: z.string().min(1, 'Pilih status'),
  queue_prefix: z.string().min(1, 'Awalan antrean wajib diisi'),
  queue_number_padding: z.string().min(1, 'Jumlah digit wajib diisi'),
  daily_quota: z.string().min(1, 'Kuota harian wajib diisi'),
  booking_quota: z.string().min(1, 'Kuota booking wajib diisi'),
  onsite_quota: z.string().min(1, 'Kuota langsung wajib diisi'),
  estimated_service_minutes: z.string().min(1, 'Estimasi layanan wajib diisi'),
  booking_fields: z.array(z.object({
    key: z.enum(['visitor_phone', 'visitor_email', 'notes']),
    label: z.string(),
    enabled: z.boolean(),
    required: z.boolean(),
  })).length(3),
})

const serviceScheduleFormSchema = z.object({
  weekly_schedule: z.array(z.object({
    weekday: z.string(),
    label: z.string(),
    is_open: z.boolean(),
    open_time: z.string().min(1, 'Jam buka wajib diisi'),
    close_time: z.string().min(1, 'Jam tutup wajib diisi'),
  })).length(7),
})

type ServiceDetailsFormValues = Omit<ServiceFormValues, 'weekly_schedule'>
type ServiceScheduleFormValues = Pick<ServiceFormValues, 'weekly_schedule'>

export function AdminServicesPage() {
  const queryClient = useQueryClient()
  const servicesQuery = useQuery({ queryKey: ['services', 'admin'], queryFn: fetchServices })
  const [search, setSearch] = useState('')
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false)
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ServiceRecord | null>(null)
  const [scheduleItem, setScheduleItem] = useState<ServiceRecord | null>(null)
  const [deletingItem, setDeletingItem] = useState<ServiceRecord | null>(null)

  const detailsForm = useForm<ServiceDetailsFormValues>({
    resolver: zodResolver(serviceDetailsFormSchema),
    defaultValues: getServiceDetailsFormValues(),
  })

  const scheduleForm = useForm<ServiceScheduleFormValues>({
    resolver: zodResolver(serviceScheduleFormSchema),
    defaultValues: getServiceScheduleFormValues(),
  })

  const items = servicesQuery.data ?? []
  const filteredItems = useMemo(() => {
    return items.filter((service) => {
      const keyword = search.trim().toLowerCase()
      if (!keyword) return true

      return [
        service.name,
        service.code,
        service.queue_mode,
        service.status,
        service.queue_prefix ?? '',
      ].some((value) => value.toLowerCase().includes(keyword))
    })
  }, [items, search])

  const saveDetailsMutation = useMutation({
    mutationFn: async (values: ServiceDetailsFormValues) => {
      const baseSchedule = editingItem
        ? mapServiceToFormValues(editingItem).weekly_schedule
        : getDefaultServiceFormValues().weekly_schedule

      const payload: ServiceFormValues = {
        ...values,
        weekly_schedule: baseSchedule,
      }

      if (editingItem) {
        return updateService(editingItem.id, payload)
      }

      return createService(payload)
    },
    onSuccess: (_, values) => {
      const isEdit = editingItem != null
      toast.success(isEdit ? `Layanan ${values.name} berhasil diperbarui.` : `Layanan ${values.name} berhasil dibuat.`)
      setDetailsDialogOpen(false)
      setEditingItem(null)
      detailsForm.reset(getServiceDetailsFormValues())
      void queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })

  const saveScheduleMutation = useMutation({
    mutationFn: async (values: ServiceScheduleFormValues) => {
      if (!scheduleItem) {
        throw new Error('Layanan tidak ditemukan.')
      }

      const currentValues = mapServiceToFormValues(scheduleItem)

      return updateService(scheduleItem.id, {
        ...currentValues,
        weekly_schedule: values.weekly_schedule,
      })
    },
    onSuccess: () => {
      toast.success(`Jadwal layanan ${scheduleItem?.name ?? ''} berhasil diperbarui.`)
      setScheduleDialogOpen(false)
      setScheduleItem(null)
      scheduleForm.reset(getServiceScheduleFormValues())
      void queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (serviceId: number) => deleteService(serviceId),
    onSuccess: () => {
      toast.success(`Layanan ${deletingItem?.name ?? ''} berhasil dihapus.`)
      setDeleteOpen(false)
      setDeletingItem(null)
      void queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })

  const toggleStatusMutation = useMutation({
    mutationFn: async (service: ServiceRecord) => {
      const currentValues = mapServiceToFormValues(service)
      const nextStatus = service.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'

      return updateService(service.id, {
        ...currentValues,
        status: nextStatus,
      })
    },
    onSuccess: (_, service) => {
      const nextLabel = service.status === 'ACTIVE' ? 'dinonaktifkan' : 'diaktifkan'
      toast.success(`Layanan ${service.name} berhasil ${nextLabel}.`)
      void queryClient.invalidateQueries({ queryKey: ['services'] })
    },
  })

  function openCreateDialog() {
    setEditingItem(null)
    detailsForm.reset(getServiceDetailsFormValues())
    setDetailsDialogOpen(true)
  }

  function openEditDialog(service: ServiceRecord) {
    setEditingItem(service)
    detailsForm.reset(getServiceDetailsFormValues(service))
    setDetailsDialogOpen(true)
  }

  function openScheduleDialog(service: ServiceRecord) {
    setScheduleItem(service)
    scheduleForm.reset(getServiceScheduleFormValues(service))
    setScheduleDialogOpen(true)
  }

  function handleDeleteClick(service: ServiceRecord) {
    setDeletingItem(service)
    setDeleteOpen(true)
  }

  function onSubmitDetails(values: ServiceDetailsFormValues) {
    saveDetailsMutation.mutate(values)
  }

  function onSubmitSchedule(values: ServiceScheduleFormValues) {
    saveScheduleMutation.mutate(values)
  }

  function confirmDelete() {
    if (!deletingItem) return
    deleteMutation.mutate(deletingItem.id)
  }

  return (
    <PageShell
      title='Layanan'
      description='Kelola data layanan antrean yang dipakai pada booking, kiosk, petugas, dan layar panggilan.'
      actions={
        <Button className='gap-2' onClick={openCreateDialog}>
          <Plus className='size-4' />
          Tambah layanan
        </Button>
      }
    >
      <CrudFoundationBanner
        title='Data layanan antrean'
        description='Gunakan halaman ini untuk menambah, memperbarui, dan menghapus layanan antrean.'
      />

      <Card>
        <CardHeader className='flex flex-col gap-4 md:flex-row md:items-center md:justify-between'>
          <div>
            <CardTitle>Daftar layanan</CardTitle>
            <CardDescription>Kelola layanan, mode antrean, awalan nomor, dan kuota harian pada satu halaman.</CardDescription>
          </div>
          <div className='relative w-full md:max-w-sm'>
            <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder='Cari nama, kode, mode, status, prefix' className='pl-9' />
          </div>
        </CardHeader>
        <CardContent>
          <div className='rounded-xl border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Layanan</TableHead>
                  <TableHead>Jadwal layanan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className='text-right'>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {servicesQuery.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={4} className='h-24 text-center text-muted-foreground'>Memuat data layanan...</TableCell>
                  </TableRow>
                ) : filteredItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className='h-24 text-center text-muted-foreground'>Belum ada layanan yang cocok dengan pencarian.</TableCell>
                  </TableRow>
                ) : (
                  filteredItems.map((service) => (
                    <TableRow key={service.id}>
                      <TableCell>
                        <div className='space-y-1'>
                          <p className='font-medium'>{service.name}</p>
                          <div className='flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground'>
                            <span>{service.code}</span>
                            <span>{service.queue_mode}</span>
                            <span>Awalan {service.queue_prefix ?? '-'}</span>
                            <span>Kuota {formatNullableNumber(service.daily_quota)}</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className='space-y-1 text-sm text-muted-foreground'>
                          <p>{formatScheduleSummary(service)}</p>
                          <p>{formatClosedWeekdays(service)}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <EntityStatusBadge value={service.status} />
                      </TableCell>
                      <TableCell className='text-right'>
                        <div className='flex justify-end gap-2'>
                          <ActionIconButton
                            label='Ubah data'
                            onClick={() => openEditDialog(service)}
                            icon={<Pencil className='size-4' />}
                          />
                          <ActionIconButton
                            label='Kelola jadwal'
                            onClick={() => openScheduleDialog(service)}
                            icon={<CalendarClock className='size-4' />}
                          />
                          <ActionIconButton
                            label={service.status === 'ACTIVE' ? 'Nonaktifkan layanan' : 'Aktifkan layanan'}
                            onClick={() => toggleStatusMutation.mutate(service)}
                            icon={service.status === 'ACTIVE' ? <CircleOff className='size-4' /> : <Power className='size-4' />}
                            disabled={toggleStatusMutation.isPending}
                          />
                          <ActionIconButton
                            label='Hapus layanan'
                            onClick={() => handleDeleteClick(service)}
                            icon={<Trash2 className='size-4' />}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
        <DialogContent className='flex max-h-[90vh] flex-col sm:max-w-3xl'>
          <DialogHeader>
            <DialogTitle>{editingItem ? 'Ubah data layanan' : 'Tambah layanan'}</DialogTitle>
            <DialogDescription>
              Kelola informasi inti layanan tanpa mengubah jadwal operasional hariannya.
            </DialogDescription>
          </DialogHeader>
          <Form {...detailsForm}>
            <form onSubmit={detailsForm.handleSubmit(onSubmitDetails)} className='flex min-h-0 flex-1 flex-col'>
              <div className='min-h-0 flex-1 overflow-y-auto pr-1'>
                <div className='grid gap-4 md:grid-cols-2'>
              <FormField control={detailsForm.control} name='code' render={({ field }) => (
                <FormItem>
                  <FormLabel>Kode</FormLabel>
                  <FormControl><Input placeholder='SRV-A' {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={detailsForm.control} name='name' render={({ field }) => (
                <FormItem>
                  <FormLabel>Nama layanan</FormLabel>
                  <FormControl><Input placeholder='Layanan administrasi' {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={detailsForm.control} name='location_id' render={({ field }) => (
                <FormItem>
                  <FormLabel>Lokasi</FormLabel>
                  <FormControl><LocationSelect value={field.value} onChange={field.onChange} /></FormControl>
                  <FormDescription>Pilih lokasi yang menyediakan layanan ini.</FormDescription>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={detailsForm.control} name='queue_mode' render={({ field }) => (
                <FormItem>
                  <FormLabel>Mode antrean</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder='Pilih mode antrean' /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {serviceQueueModes.map((mode) => <SelectItem key={mode} value={mode}>{mode}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={detailsForm.control} name='status' render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder='Pilih status' /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {serviceStatuses.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={detailsForm.control} name='queue_prefix' render={({ field }) => (
                <FormItem>
                  <FormLabel>Awalan antrean</FormLabel>
                  <FormControl><Input placeholder='A' {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={detailsForm.control} name='queue_number_padding' render={({ field }) => (
                <FormItem>
                  <FormLabel>Jumlah digit nomor</FormLabel>
                  <FormControl><Input placeholder='3' {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={detailsForm.control} name='daily_quota' render={({ field }) => (
                <FormItem>
                  <FormLabel>Kuota harian</FormLabel>
                  <FormControl><Input placeholder='100' {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={detailsForm.control} name='booking_quota' render={({ field }) => (
                <FormItem>
                  <FormLabel>Kuota booking</FormLabel>
                  <FormControl><Input placeholder='40' {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={detailsForm.control} name='onsite_quota' render={({ field }) => (
                <FormItem>
                  <FormLabel>Kuota langsung</FormLabel>
                  <FormControl><Input placeholder='60' {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
                <FormField control={detailsForm.control} name='estimated_service_minutes' render={({ field }) => (
                  <FormItem>
                    <FormLabel>Estimasi layanan (menit)</FormLabel>
                    <FormControl><Input placeholder='10' {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              <div className='md:col-span-2 rounded-xl border p-4'>
                <div className='mb-3'>
                  <p className='font-medium'>Field yang diisi saat booking</p>
                  <p className='text-sm text-muted-foreground'>Atur data tambahan apa saja yang harus diisi pengunjung saat booking online.</p>
                </div>
                <div className='rounded-lg border'>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Field</TableHead>
                        <TableHead className='w-[140px]'>Ditampilkan</TableHead>
                        <TableHead className='w-[140px]'>Wajib diisi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detailsForm.watch('booking_fields').map((fieldConfig, index) => (
                        <TableRow key={fieldConfig.key}>
                          <TableCell className='font-medium'>{fieldConfig.label}</TableCell>
                          <TableCell>
                            <FormField
                              control={detailsForm.control}
                              name={`booking_fields.${index}.enabled`}
                              render={({ field }) => (
                                <FormItem>
                                  <FormControl>
                                    <Switch
                                      checked={field.value}
                                      onCheckedChange={(checked) => {
                                        field.onChange(checked)
                                        if (!checked) {
                                          detailsForm.setValue(`booking_fields.${index}.required`, false, { shouldDirty: true })
                                        }
                                      }}
                                    />
                                  </FormControl>
                                </FormItem>
                              )}
                            />
                          </TableCell>
                          <TableCell>
                            <FormField
                              control={detailsForm.control}
                              name={`booking_fields.${index}.required`}
                              render={({ field }) => (
                                <FormItem>
                                  <FormControl>
                                    <Switch
                                      checked={field.value}
                                      disabled={!detailsForm.watch(`booking_fields.${index}.enabled`)}
                                      onCheckedChange={field.onChange}
                                    />
                                  </FormControl>
                                </FormItem>
                              )}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
                </div>
              </div>
              <DialogFooter className='mt-4'>
                <Button type='button' variant='outline' onClick={() => setDetailsDialogOpen(false)}>Batal</Button>
                <Button type='submit' disabled={saveDetailsMutation.isPending}>{editingItem ? 'Simpan perubahan' : 'Tambah layanan'}</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={scheduleDialogOpen} onOpenChange={setScheduleDialogOpen}>
        <DialogContent className='flex max-h-[90vh] flex-col sm:max-w-4xl'>
          <DialogHeader>
            <DialogTitle>Kelola jadwal layanan</DialogTitle>
            <DialogDescription>
              Atur hari buka dan jam operasional untuk {scheduleItem?.name ?? 'layanan ini'}.
            </DialogDescription>
          </DialogHeader>
          <Form {...scheduleForm}>
            <form onSubmit={scheduleForm.handleSubmit(onSubmitSchedule)} className='flex min-h-0 flex-1 flex-col'>
              <div className='min-h-0 flex-1 space-y-4 overflow-y-auto pr-1'>
                <div className='rounded-lg border bg-muted/30 p-4'>
                  <p className='text-sm font-medium'>Tambah hari layanan</p>
                  <p className='mt-1 text-sm text-muted-foreground'>
                    Pilih hari yang ingin dibuka. Hanya hari aktif yang akan muncul di daftar pengaturan jam.
                  </p>
                  <div className='mt-3 flex flex-wrap gap-2'>
                    {scheduleForm.watch('weekly_schedule').filter((day) => !day.is_open).map((day, index) => {
                      const actualIndex = scheduleForm.watch('weekly_schedule').findIndex((item) => item.weekday === day.weekday)

                      return (
                        <Button
                          key={day.weekday}
                          type='button'
                          variant='outline'
                          size='sm'
                          className='gap-2'
                          onClick={() => scheduleForm.setValue(`weekly_schedule.${actualIndex}.is_open`, true, { shouldDirty: true })}
                        >
                          <Plus className='size-4' />
                          {day.label}
                        </Button>
                      )
                    })}
                  </div>
                </div>

                {scheduleForm.watch('weekly_schedule').filter((day) => day.is_open).length === 0 ? (
                  <div className='rounded-lg border border-dashed p-6 text-sm text-muted-foreground'>
                    Belum ada hari layanan yang dibuka. Tambahkan minimal satu hari layanan.
                  </div>
                ) : null}

                {scheduleForm.watch('weekly_schedule').some((day) => day.is_open) ? (
                  <div className='rounded-lg border'>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Hari</TableHead>
                          <TableHead>Jam buka</TableHead>
                          <TableHead>Jam tutup</TableHead>
                          <TableHead className='w-[120px] text-right'>Aksi</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {scheduleForm.watch('weekly_schedule').map((day, index) => (
                          day.is_open ? (
                            <TableRow key={day.weekday}>
                              <TableCell className='font-medium'>{day.label}</TableCell>
                              <TableCell className='align-top'>
                                <FormField control={scheduleForm.control} name={`weekly_schedule.${index}.open_time`} render={({ field }) => (
                                  <FormItem>
                                    <FormControl><Input type='time' {...field} /></FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )} />
                              </TableCell>
                              <TableCell className='align-top'>
                                <FormField control={scheduleForm.control} name={`weekly_schedule.${index}.close_time`} render={({ field }) => (
                                  <FormItem>
                                    <FormControl><Input type='time' {...field} /></FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )} />
                              </TableCell>
                              <TableCell className='text-right align-top'>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      type='button'
                                      variant='destructive'
                                      size='icon'
                                      aria-label={`Tutup ${day.label}`}
                                      title={`Tutup ${day.label}`}
                                      onClick={() => scheduleForm.setValue(`weekly_schedule.${index}.is_open`, false, { shouldDirty: true })}
                                    >
                                      <X className='size-4' />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>{`Tutup ${day.label}`}</TooltipContent>
                                </Tooltip>
                              </TableCell>
                            </TableRow>
                          ) : null
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : null}
              </div>
              <DialogFooter className='mt-4'>
                <Button type='button' variant='outline' onClick={() => setScheduleDialogOpen(false)}>Batal</Button>
                <Button type='submit' disabled={saveScheduleMutation.isPending}>Simpan jadwal</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title='Hapus layanan?'
        desc={`Layanan ${deletingItem?.name ?? ''} akan dihapus dari sistem.`}
        confirmText='Hapus layanan'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={confirmDelete}
      />
    </PageShell>
  )
}

function formatNullableNumber(value: number | null) {
  return value == null ? '-' : String(value)
}

function ActionIconButton({
  label,
  icon,
  onClick,
  disabled = false,
}: {
  label: string
  icon: ReactNode
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type='button'
          variant='outline'
          size='icon'
          aria-label={label}
          title={label}
          onClick={onClick}
          disabled={disabled}
        >
          {icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function getServiceDetailsFormValues(service?: ServiceRecord | null): ServiceDetailsFormValues {
  const values = service ? mapServiceToFormValues(service) : getDefaultServiceFormValues()

  return {
    location_id: values.location_id,
    code: values.code,
    name: values.name,
    queue_mode: values.queue_mode,
    status: values.status,
    queue_prefix: values.queue_prefix,
    queue_number_padding: values.queue_number_padding,
    daily_quota: values.daily_quota,
    booking_quota: values.booking_quota,
    onsite_quota: values.onsite_quota,
    estimated_service_minutes: values.estimated_service_minutes,
    booking_fields: values.booking_fields,
  }
}

function getServiceScheduleFormValues(service?: ServiceRecord | null): ServiceScheduleFormValues {
  const values = service ? mapServiceToFormValues(service) : getDefaultServiceFormValues()

  return {
    weekly_schedule: values.weekly_schedule,
  }
}

function formatScheduleSummary(service: ServiceRecord) {
  const openDays = (service.weekly_schedule ?? []).filter((day) => day.is_open)

  if (openDays.length === 0) {
    return 'Tidak melayani'
  }

  const uniqueRanges = [...new Set(openDays.map((day) => `${day.open_time?.slice(0, 5) ?? '-'} - ${day.close_time?.slice(0, 5) ?? '-'}`))]

  if (uniqueRanges.length === 1) {
    return `${openDays.length} hari buka, ${uniqueRanges[0]}`
  }

  return `${openDays.length} hari buka, jam berbeda per hari`
}

function formatClosedWeekdays(service: ServiceRecord) {
  const closedDays = (service.weekly_schedule ?? []).filter((day) => !day.is_open)

  if (closedDays.length === 0) {
    return 'Buka setiap hari'
  }

  return `Tutup: ${closedDays
    .map((day) => day.label)
    .join(', ')
  }`
}
