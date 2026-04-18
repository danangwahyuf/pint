import { useMemo, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { CrudFoundationBanner } from '@/features/admin/components/crud-foundation-banner'
import { EntityStatusBadge } from '@/features/admin/components/entity-status-badge'
import {
  counterStatuses,
  createCounter,
  deleteCounter,
  fetchCounters,
  getDefaultCounterFormValues,
  mapCounterToFormValues,
  updateCounter,
  type CounterFormValues,
  type CounterRecord,
} from '@/lib/api/counters'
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
import { OfficerUserSelect } from '@/features/admin/components/officer-user-select'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { fetchServices } from '@/lib/api/services'

const counterFormSchema = z.object({
  location_id: z.string().min(1, 'Lokasi wajib dipilih'),
  current_user_id: z.string(),
  code: z.string().min(2, 'Kode minimal 2 karakter'),
  name: z.string().min(3, 'Nama loket minimal 3 karakter'),
  status: z.string().min(1, 'Pilih status'),
  is_active_for_calling: z.boolean(),
  service_ids: z.array(z.string()).min(1, 'Pilih minimal satu layanan'),
})

export function AdminCountersPage() {
  const queryClient = useQueryClient()
  const countersQuery = useQuery({ queryKey: ['counters', 'admin'], queryFn: fetchCounters })
  const servicesQuery = useQuery({ queryKey: ['services', 'admin', 'counter-form'], queryFn: fetchServices })
  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<CounterRecord | null>(null)
  const [deletingItem, setDeletingItem] = useState<CounterRecord | null>(null)

  const form = useForm<CounterFormValues>({
    resolver: zodResolver(counterFormSchema),
    defaultValues: getDefaultCounterFormValues(),
  })
  const selectedLocationId = form.watch('location_id')

  const items = countersQuery.data ?? []
  const services = servicesQuery.data ?? []
  const availableServices = useMemo(() => {
    if (!selectedLocationId) return []
    return services.filter((service) => service.location_id === Number(selectedLocationId))
  }, [selectedLocationId, services])

  const filteredItems = useMemo(() => {
    return items.filter((counter) => {
      const keyword = search.trim().toLowerCase()
      if (!keyword) return true

      return [
        counter.name,
        counter.code,
        counter.status,
        String(counter.location_id ?? ''),
        String(counter.current_user_id ?? ''),
        ...(counter.services ?? []).map((service) => `${service.name} ${service.code}`),
      ].some((value) => value.toLowerCase().includes(keyword))
    })
  }, [items, search])

  function handleLocationChange(value: string) {
    form.setValue('location_id', value, { shouldDirty: true, shouldValidate: true })

    const nextServiceIds = form
      .getValues('service_ids')
      .filter((serviceId) => services.some((service) => service.location_id === Number(value) && service.id === Number(serviceId)))

    form.setValue('service_ids', nextServiceIds, { shouldDirty: true, shouldValidate: true })
  }

  function toggleService(serviceId: string, checked: boolean) {
    const current = new Set(form.getValues('service_ids'))

    if (checked) {
      current.add(serviceId)
    } else {
      current.delete(serviceId)
    }

    form.setValue('service_ids', [...current], { shouldDirty: true, shouldValidate: true })
  }

  const saveMutation = useMutation({
    mutationFn: async (values: CounterFormValues) => {
      if (editingItem) {
        return updateCounter(editingItem.id, values)
      }

      return createCounter(values)
    },
    onSuccess: (_, values) => {
      const isEdit = editingItem != null
      toast.success(isEdit ? `Loket ${values.name} berhasil diperbarui.` : `Loket ${values.name} berhasil dibuat.`)
      setDialogOpen(false)
      setEditingItem(null)
      form.reset(getDefaultCounterFormValues())
      void queryClient.invalidateQueries({ queryKey: ['counters'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (counterId: number) => deleteCounter(counterId),
    onSuccess: () => {
      toast.success(`Loket ${deletingItem?.name ?? ''} berhasil dihapus.`)
      setDeleteOpen(false)
      setDeletingItem(null)
      void queryClient.invalidateQueries({ queryKey: ['counters'] })
    },
  })

  function openCreateDialog() {
    setEditingItem(null)
    form.reset(getDefaultCounterFormValues())
    setDialogOpen(true)
  }

  function openEditDialog(counter: CounterRecord) {
    setEditingItem(counter)
    form.reset(mapCounterToFormValues(counter))
    setDialogOpen(true)
  }

  function handleDeleteClick(counter: CounterRecord) {
    setDeletingItem(counter)
    setDeleteOpen(true)
  }

  function onSubmit(values: CounterFormValues) {
    saveMutation.mutate(values)
  }

  function confirmDelete() {
    if (!deletingItem) return
    deleteMutation.mutate(deletingItem.id)
  }

  return (
    <PageShell
      title='Loket'
      description='Kelola data loket dan petugas yang bertugas pada setiap loket.'
      actions={
        <Button className='gap-2' onClick={openCreateDialog}>
          <Plus className='size-4' />
          Tambah loket
        </Button>
      }
    >
      <CrudFoundationBanner
        title='Data loket pelayanan'
        description='Gunakan halaman ini untuk menambah, memperbarui, dan menghapus loket pelayanan.'
      />

      <Card>
        <CardHeader className='flex flex-col gap-4 md:flex-row md:items-center md:justify-between'>
          <div>
            <CardTitle>Daftar loket</CardTitle>
            <CardDescription>Kelola loket, petugas yang bertugas, dan status pemanggilan dalam satu halaman.</CardDescription>
          </div>
          <div className='relative w-full md:max-w-sm'>
            <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder='Cari nama, kode, status, lokasi, petugas' className='pl-9' />
          </div>
        </CardHeader>
        <CardContent>
          <div className='rounded-xl border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Loket</TableHead>
                  <TableHead>Penugasan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Pemanggilan</TableHead>
                  <TableHead className='text-right'>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {countersQuery.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className='h-24 text-center text-muted-foreground'>Memuat data loket...</TableCell>
                  </TableRow>
                ) : filteredItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className='h-24 text-center text-muted-foreground'>Belum ada loket yang cocok dengan pencarian.</TableCell>
                  </TableRow>
                ) : (
                  filteredItems.map((counter) => (
                    <TableRow key={counter.id}>
                      <TableCell>
                        <div>
                          <p className='font-medium'>{counter.name}</p>
                          <p className='text-xs text-muted-foreground'>{counter.code}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className='space-y-1 text-sm text-muted-foreground'>
                          <p>Lokasi: {counter.location_id ?? '-'}</p>
                          <p>Petugas: {counter.current_user_id ?? '-'}</p>
                          <p>Layanan: {(counter.services ?? []).length > 0 ? counter.services.map((service) => service.code).join(', ') : '-'}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <EntityStatusBadge value={counter.status} />
                      </TableCell>
                      <TableCell>
                        <EntityStatusBadge value={counter.is_active_for_calling ? 'ACTIVE' : 'INACTIVE'} />
                      </TableCell>
                      <TableCell className='text-right'>
                        <div className='flex justify-end gap-2'>
                          <Button variant='outline' size='sm' className='gap-2' onClick={() => openEditDialog(counter)}>
                            <Pencil className='size-4' />
                            Ubah
                          </Button>
                          <Button variant='outline' size='sm' className='gap-2' onClick={() => handleDeleteClick(counter)}>
                            <Trash2 className='size-4' />
                            Hapus
                          </Button>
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className='sm:max-w-2xl'>
          <DialogHeader>
            <DialogTitle>{editingItem ? 'Ubah loket' : 'Tambah loket'}</DialogTitle>
            <DialogDescription>
              Lengkapi data loket yang ingin ditambahkan atau diperbarui.
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className='grid gap-4 md:grid-cols-2'>
              <FormField control={form.control} name='code' render={({ field }) => (
                <FormItem>
                  <FormLabel>Kode</FormLabel>
                  <FormControl><Input placeholder='LKT-01' {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name='name' render={({ field }) => (
                <FormItem>
                  <FormLabel>Nama loket</FormLabel>
                  <FormControl><Input placeholder='Loket 1' {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name='location_id' render={({ field }) => (
                <FormItem>
                  <FormLabel>Lokasi</FormLabel>
                  <FormControl><LocationSelect value={field.value} onChange={handleLocationChange} /></FormControl>
                  <FormDescription>Pilih lokasi tempat loket ini beroperasi.</FormDescription>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name='current_user_id' render={({ field }) => (
                <FormItem>
                  <FormLabel>Petugas</FormLabel>
                  <FormControl><OfficerUserSelect value={field.value} onChange={field.onChange} /></FormControl>
                  <FormDescription>Biarkan kosong jika loket belum dipakai petugas.</FormDescription>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name='status' render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder='Pilih status' /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {counterStatuses.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name='is_active_for_calling' render={({ field }) => (
                <FormItem>
                  <FormLabel>Aktif untuk pemanggilan</FormLabel>
                  <FormControl>
                    <div className='flex h-10 items-center rounded-md border px-3'>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                      <span className='ml-3 text-sm text-muted-foreground'>{field.value ? 'Loket dapat memanggil antrean' : 'Loket tidak aktif memanggil antrean'}</span>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name='service_ids' render={({ field }) => (
                <FormItem className='md:col-span-2'>
                  <FormLabel>Layanan yang dilayani</FormLabel>
                  <FormControl>
                    <div className='grid gap-2 rounded-xl border p-4 md:grid-cols-2'>
                      {!selectedLocationId ? (
                        <p className='text-sm text-muted-foreground'>Pilih lokasi terlebih dahulu agar layanan yang sesuai bisa dipilih.</p>
                      ) : availableServices.length === 0 ? (
                        <p className='text-sm text-muted-foreground'>Belum ada layanan aktif di lokasi ini.</p>
                      ) : (
                        availableServices.map((service) => (
                          <label key={service.id} className='flex items-start gap-3 rounded-lg border p-3 text-sm'>
                            <Checkbox
                              aria-label={service.name}
                              checked={field.value.includes(String(service.id))}
                              onCheckedChange={(checked) => toggleService(String(service.id), checked === true)}
                            />
                            <span>
                              <span className='block font-medium'>{service.name}</span>
                              <span className='text-xs text-muted-foreground'>{service.code}</span>
                            </span>
                          </label>
                        ))
                      )}
                    </div>
                  </FormControl>
                  <FormDescription>Tentukan layanan apa saja yang boleh diproses oleh loket ini.</FormDescription>
                  <FormMessage />
                </FormItem>
              )} />
              <DialogFooter className='md:col-span-2'>
                <Button type='button' variant='outline' onClick={() => setDialogOpen(false)}>Batal</Button>
                <Button type='submit' disabled={saveMutation.isPending}>{editingItem ? 'Simpan perubahan' : 'Tambah loket'}</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title='Hapus loket?'
        desc={`Loket ${deletingItem?.name ?? ''} akan dihapus dari sistem.`}
        confirmText='Hapus loket'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={confirmDelete}
      />
    </PageShell>
  )
}
