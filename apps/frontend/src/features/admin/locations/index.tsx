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
  createLocation,
  deleteLocation,
  fetchLocations,
  getDefaultLocationFormValues,
  locationStatuses,
  mapLocationToFormValues,
  updateLocation,
  type LocationFormValues,
  type LocationRecord,
} from '@/lib/api/locations'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'

const locationFormSchema = z.object({
  code: z.string().min(2, 'Kode minimal 2 karakter'),
  name: z.string().min(3, 'Nama lokasi minimal 3 karakter'),
  status: z.string().min(1, 'Pilih status'),
  timezone: z.string().min(3, 'Zona waktu wajib diisi'),
  address: z.string(),
  contact_phone: z.string(),
})

export function AdminLocationsPage() {
  const queryClient = useQueryClient()
  const locationsQuery = useQuery({ queryKey: ['locations', 'admin'], queryFn: fetchLocations })
  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<LocationRecord | null>(null)
  const [deletingItem, setDeletingItem] = useState<LocationRecord | null>(null)

  const form = useForm<LocationFormValues>({
    resolver: zodResolver(locationFormSchema),
    defaultValues: getDefaultLocationFormValues(),
  })

  const items = locationsQuery.data ?? []
  const filteredItems = useMemo(() => {
    return items.filter((location) => {
      const keyword = search.trim().toLowerCase()
      if (!keyword) return true

      return [
        location.name,
        location.code,
        location.status,
        location.timezone,
        location.contact_phone ?? '',
        location.address ?? '',
      ].some((value) => value.toLowerCase().includes(keyword))
    })
  }, [items, search])

  const saveMutation = useMutation({
    mutationFn: async (values: LocationFormValues) => {
      if (editingItem) return updateLocation(editingItem.id, values)
      return createLocation(values)
    },
    onSuccess: (_, values) => {
      toast.success(editingItem ? `Lokasi ${values.name} berhasil diperbarui.` : `Lokasi ${values.name} berhasil dibuat.`)
      setDialogOpen(false)
      setEditingItem(null)
      form.reset(getDefaultLocationFormValues())
      void queryClient.invalidateQueries({ queryKey: ['locations'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (locationId: number) => deleteLocation(locationId),
    onSuccess: () => {
      toast.success(`Lokasi ${deletingItem?.name ?? ''} berhasil dihapus.`)
      setDeleteOpen(false)
      setDeletingItem(null)
      void queryClient.invalidateQueries({ queryKey: ['locations'] })
    },
  })

  function openCreateDialog() {
    setEditingItem(null)
    form.reset(getDefaultLocationFormValues())
    setDialogOpen(true)
  }

  function openEditDialog(location: LocationRecord) {
    setEditingItem(location)
    form.reset(mapLocationToFormValues(location))
    setDialogOpen(true)
  }

  return (
    <PageShell
      title='Lokasi'
      description='Kelola data lokasi pelayanan yang dipakai di seluruh area operasional.'
      actions={<Button className='gap-2' onClick={openCreateDialog}><Plus className='size-4' />Tambah lokasi</Button>}
    >
      <CrudFoundationBanner title='Data lokasi pelayanan' description='Data lokasi di halaman ini dipakai ulang saat memilih lokasi pada formulir dan pengaturan lain.' />
      <Card>
        <CardHeader className='flex flex-col gap-4 md:flex-row md:items-center md:justify-between'>
          <div>
            <CardTitle>Daftar lokasi</CardTitle>
            <CardDescription>Kelola lokasi layanan, zona waktu, alamat, dan kontak yang digunakan operasional.</CardDescription>
          </div>
          <div className='relative w-full md:max-w-sm'>
            <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder='Cari lokasi, kode, zona waktu, atau telepon' className='pl-9' />
          </div>
        </CardHeader>
        <CardContent>
          <div className='rounded-xl border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lokasi</TableHead>
                  <TableHead>Zona waktu</TableHead>
                  <TableHead>Kontak</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className='text-right'>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {locationsQuery.isLoading ? (
                  <TableRow><TableCell colSpan={5} className='h-24 text-center text-muted-foreground'>Memuat data lokasi...</TableCell></TableRow>
                ) : filteredItems.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className='h-24 text-center text-muted-foreground'>Belum ada lokasi yang cocok dengan filter.</TableCell></TableRow>
                ) : filteredItems.map((location) => (
                  <TableRow key={location.id}>
                    <TableCell>
                      <div>
                        <p className='font-medium'>{location.name}</p>
                        <p className='text-xs text-muted-foreground'>{location.code}</p>
                      </div>
                    </TableCell>
                    <TableCell>{location.timezone}</TableCell>
                    <TableCell>
                      <div className='space-y-1 text-sm text-muted-foreground'>
                        <p>{location.contact_phone ?? '-'}</p>
                        <p className='line-clamp-2'>{location.address ?? '-'}</p>
                      </div>
                    </TableCell>
                    <TableCell><EntityStatusBadge value={location.status} /></TableCell>
                    <TableCell className='text-right'>
                      <div className='flex justify-end gap-2'>
                        <Button variant='outline' size='sm' className='gap-2' onClick={() => openEditDialog(location)}><Pencil className='size-4' />Ubah</Button>
                        <Button variant='outline' size='sm' className='gap-2' onClick={() => { setDeletingItem(location); setDeleteOpen(true) }}><Trash2 className='size-4' />Hapus</Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className='sm:max-w-3xl'>
          <DialogHeader>
            <DialogTitle>{editingItem ? 'Ubah lokasi' : 'Tambah lokasi'}</DialogTitle>
            <DialogDescription>Lengkapi data lokasi yang ingin ditambahkan atau diperbarui.</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))} className='grid gap-4 md:grid-cols-2'>
              <FormField control={form.control} name='code' render={({ field }) => <FormItem><FormLabel>Kode</FormLabel><FormControl><Input placeholder='MALL-1' {...field} /></FormControl><FormMessage /></FormItem>} />
              <FormField control={form.control} name='name' render={({ field }) => <FormItem><FormLabel>Nama lokasi</FormLabel><FormControl><Input placeholder='Ruang layanan utama' {...field} /></FormControl><FormMessage /></FormItem>} />
              <FormField control={form.control} name='status' render={({ field }) => <FormItem><FormLabel>Status</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue placeholder='Pilih status' /></SelectTrigger></FormControl><SelectContent>{locationStatuses.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>} />
              <FormField control={form.control} name='timezone' render={({ field }) => <FormItem><FormLabel>Zona waktu</FormLabel><FormControl><Input placeholder='Asia/Jakarta' {...field} /></FormControl><FormMessage /></FormItem>} />
              <FormField control={form.control} name='contact_phone' render={({ field }) => <FormItem><FormLabel>Nomor telepon</FormLabel><FormControl><Input placeholder='021000000' {...field} /></FormControl><FormMessage /></FormItem>} />
              <FormField control={form.control} name='address' render={({ field }) => <FormItem className='md:col-span-2'><FormLabel>Alamat</FormLabel><FormControl><Textarea placeholder='Alamat lokasi pelayanan' {...field} /></FormControl><FormMessage /></FormItem>} />
              <DialogFooter className='md:col-span-2'>
                <Button type='button' variant='outline' onClick={() => setDialogOpen(false)}>Batal</Button>
                <Button type='submit' disabled={saveMutation.isPending}>{editingItem ? 'Simpan perubahan' : 'Tambah lokasi'}</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={deleteOpen} onOpenChange={setDeleteOpen} title='Hapus lokasi?' desc={`Lokasi ${deletingItem?.name ?? ''} akan dihapus dari sistem.`} confirmText='Hapus lokasi' destructive isLoading={deleteMutation.isPending} handleConfirm={() => deletingItem && deleteMutation.mutate(deletingItem.id)} />
    </PageShell>
  )
}