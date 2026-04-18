import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BadgeCheck,
  Building2,
  Globe2,
  Mail,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { CrudFoundationBanner } from '@/features/admin/components/crud-foundation-banner'
import { EntityStatusBadge } from '@/features/admin/components/entity-status-badge'
import {
  createTenant,
  deleteTenant,
  fetchTenants,
  getDefaultTenantFormValues,
  mapTenantToFormValues,
  tenantStatuses,
  updateTenant,
  type TenantFormValues,
  type TenantRecord,
} from '@/lib/api/tenants'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { PageShell } from '@/components/page-shell'
import { StatCard } from '@/components/stat-card'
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
import { useSessionStore } from '@/stores/session-store'

const tenantFormSchema = z.object({
  code: z.string().min(2, 'Code minimal 2 karakter'),
  name: z.string().min(3, 'Nama tenant minimal 3 karakter'),
  status: z.string().min(1, 'Pilih status'),
  timezone: z.string().min(3, 'Timezone wajib diisi'),
  contact_email: z.string().email('Email tidak valid').or(z.literal('')),
  contact_phone: z.string(),
})

export function AdminTenantsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const setTenantContext = useSessionStore((state) => state.setTenantContext)
  const activeTenantId = useSessionStore((state) => state.tenantId)
  const activeTenantName = useSessionStore((state) => state.tenantName)
  const activeTenantCode = useSessionStore((state) => state.tenantCode)
  const tenantsQuery = useQuery({ queryKey: ['tenants', 'admin'], queryFn: fetchTenants })
  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<TenantRecord | null>(null)
  const [deletingItem, setDeletingItem] = useState<TenantRecord | null>(null)

  const form = useForm<TenantFormValues>({
    resolver: zodResolver(tenantFormSchema),
    defaultValues: getDefaultTenantFormValues(),
  })

  const items = tenantsQuery.data ?? []
  const filteredItems = useMemo(() => {
    return items.filter((tenant) => {
      const keyword = search.trim().toLowerCase()
      if (!keyword) return true

      return [
        tenant.name,
        tenant.code,
        tenant.status,
        tenant.timezone,
        tenant.contact_email ?? '',
        tenant.contact_phone ?? '',
      ].some((value) => value.toLowerCase().includes(keyword))
    })
  }, [items, search])

  const activeCount = items.filter((tenant) => tenant.status === 'ACTIVE').length
  const inactiveCount = items.filter((tenant) => tenant.status !== 'ACTIVE').length
  const timezoneCount = new Set(items.map((tenant) => tenant.timezone).filter(Boolean)).size
  const contactCoverageCount = items.filter((tenant) => tenant.contact_email || tenant.contact_phone).length
  const currentTenant = items.find((tenant) => tenant.id === activeTenantId) ?? null

  const saveMutation = useMutation({
    mutationFn: async (values: TenantFormValues) => {
      if (editingItem) return updateTenant(editingItem.id, values)
      return createTenant(values)
    },
    onSuccess: (_, values) => {
      toast.success(editingItem ? `Tenant ${values.name} berhasil diperbarui.` : `Tenant ${values.name} berhasil dibuat.`)
      setDialogOpen(false)
      setEditingItem(null)
      form.reset(getDefaultTenantFormValues())
      void queryClient.invalidateQueries({ queryKey: ['tenants'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (tenantId: number) => deleteTenant(tenantId),
    onSuccess: () => {
      toast.success(`Tenant ${deletingItem?.name ?? ''} berhasil dihapus.`)
      setDeleteOpen(false)
      setDeletingItem(null)
      void queryClient.invalidateQueries({ queryKey: ['tenants'] })
    },
  })

  function openCreateDialog() {
    setEditingItem(null)
    form.reset(getDefaultTenantFormValues())
    setDialogOpen(true)
  }

  function openEditDialog(tenant: TenantRecord) {
    setEditingItem(tenant)
    form.reset(mapTenantToFormValues(tenant))
    setDialogOpen(true)
  }

  async function activateTenantContext(tenant: TenantRecord) {
    setTenantContext({
      tenantCode: tenant.code,
      tenantId: tenant.id,
      tenantName: tenant.name,
    })

    toast.success(`Tenant aktif berpindah ke ${tenant.name}.`)
    await queryClient.invalidateQueries()
    void navigate({ to: '/admin/dashboard' })
  }

  return (
    <PageShell
      title='Manajemen Tenant'
      description='Kelola tenant, pantau statusnya, dan pilih tenant yang ingin dibuka.'
      actions={<Button className='gap-2' onClick={openCreateDialog}><Plus className='size-4' />Tambah tenant</Button>}
    >
      <CrudFoundationBanner title='Pengelolaan tenant' description='Gunakan halaman ini untuk menambah tenant, memperbarui datanya, dan memilih tenant yang ingin dibuka.' />

      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
        <StatCard title='Total Tenant' value={String(items.length)} hint='Jumlah tenant yang terdaftar' icon={<Building2 className='size-4 text-muted-foreground' />} />
        <StatCard title='Tenant Aktif' value={String(activeCount)} hint='Tenant dengan status aktif' icon={<BadgeCheck className='size-4 text-muted-foreground' />} />
        <StatCard title='Tenant Nonaktif' value={String(inactiveCount)} hint='Tenant yang saat ini tidak aktif' icon={<ShieldCheck className='size-4 text-muted-foreground' />} />
        <StatCard title='Zona Waktu' value={String(timezoneCount)} hint={`${contactCoverageCount} tenant sudah memiliki kontak utama`} icon={<Globe2 className='size-4 text-muted-foreground' />} />
      </div>

      <div className='grid gap-4 xl:grid-cols-[1.1fr,0.9fr]'>
        <Card>
          <CardHeader>
            <CardTitle>Tenant aktif</CardTitle>
            <CardDescription>Tenant yang sedang aktif akan dipakai saat Anda membuka dashboard dan data utama.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='rounded-2xl border bg-muted/30 p-4'>
              <div className='flex items-center justify-between gap-3'>
                <div>
                  <p className='text-sm text-muted-foreground'>Tenant yang sedang digunakan</p>
                  <h2 className='text-2xl font-semibold'>{currentTenant?.name ?? (activeTenantName || 'Belum dipilih')}</h2>
                </div>
                <EntityStatusBadge value={currentTenant?.status ?? 'ACTIVE'} />
              </div>
              <p className='mt-2 text-sm text-muted-foreground'>Kode: {currentTenant?.code ?? (activeTenantCode || '-')}</p>
              <p className='text-sm text-muted-foreground'>Zona waktu: {currentTenant?.timezone ?? '-'}</p>
              <p className='text-sm text-muted-foreground'>Kontak: {currentTenant?.contact_email ?? currentTenant?.contact_phone ?? '-'}</p>
            </div>
            <div className='rounded-2xl border p-4 text-sm text-muted-foreground'>
              Gunakan tombol <span className='font-medium text-foreground'>Jadikan tenant aktif</span> pada tabel di bawah untuk berpindah tenant. Setelah dipilih, halaman admin akan menampilkan data tenant tersebut.
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Langkah awal</CardTitle>
            <CardDescription>Langkah singkat setelah tenant dibuat agar pengaturannya segera siap digunakan.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3 text-sm'>
            <div className='rounded-xl border p-3'>
              <p className='font-medium'>1. Tambahkan data tenant</p>
              <p className='mt-1 text-muted-foreground'>Lengkapi kode, zona waktu, dan kontak utama agar data tenant rapi sejak awal.</p>
            </div>
            <div className='rounded-xl border p-3'>
              <p className='font-medium'>2. Pilih tenant aktif</p>
              <p className='mt-1 text-muted-foreground'>Jadikan tenant yang baru dibuat sebagai tenant aktif, lalu buka dashboard atau data utamanya.</p>
            </div>
            <div className='rounded-xl border p-3'>
              <p className='font-medium'>3. Lengkapi pengaturan tenant</p>
              <p className='mt-1 text-muted-foreground'>Lanjutkan dengan mengisi lokasi layanan, jenis layanan, loket, kuota, dan pengaturan display.</p>
            </div>
            <div className='flex items-center gap-2 rounded-xl border p-3 text-muted-foreground'>
              <Mail className='size-4' />
              Setelah tenant aktif dipilih, lanjutkan dengan melengkapi lokasi, layanan, loket, kuota, dan tampilan layar antrean.
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className='flex flex-col gap-4 md:flex-row md:items-center md:justify-between'>
          <div>
            <CardTitle>Daftar tenant</CardTitle>
            <CardDescription>Kelola data tenant, status, zona waktu, kontak utama, dan pilih tenant yang sedang digunakan langsung dari tabel ini.</CardDescription>
          </div>
          <div className='relative w-full md:max-w-sm'>
            <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder='Cari tenant, kode, zona waktu, atau kontak' className='pl-9' />
          </div>
        </CardHeader>
        <CardContent>
          <div className='rounded-xl border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Zona waktu</TableHead>
                  <TableHead>Kontak</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Tenant aktif</TableHead>
                  <TableHead className='text-right'>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tenantsQuery.isLoading ? (
                  <TableRow><TableCell colSpan={6} className='h-24 text-center text-muted-foreground'>Memuat data tenant...</TableCell></TableRow>
                ) : filteredItems.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className='h-24 text-center text-muted-foreground'>Tidak ada tenant yang sesuai dengan pencarian.</TableCell></TableRow>
                ) : filteredItems.map((tenant) => {
                  const isCurrentTenant = tenant.id === activeTenantId

                  return (
                    <TableRow key={tenant.id}>
                      <TableCell>
                        <div>
                          <p className='font-medium'>{tenant.name}</p>
                          <p className='text-xs text-muted-foreground'>{tenant.code}</p>
                        </div>
                      </TableCell>
                      <TableCell>{tenant.timezone}</TableCell>
                      <TableCell>
                        <div className='space-y-1 text-sm text-muted-foreground'>
                          <p>{tenant.contact_email ?? '-'}</p>
                          <p>{tenant.contact_phone ?? '-'}</p>
                        </div>
                      </TableCell>
                      <TableCell><EntityStatusBadge value={tenant.status} /></TableCell>
                      <TableCell>
                        {isCurrentTenant ? <EntityStatusBadge value='ACTIVE' /> : <span className='text-sm text-muted-foreground'>Tidak aktif</span>}
                      </TableCell>
                      <TableCell className='text-right'>
                        <div className='flex justify-end gap-2'>
                          <Button variant={isCurrentTenant ? 'secondary' : 'outline'} size='sm' className='gap-2' disabled={isCurrentTenant} onClick={() => void activateTenantContext(tenant)}>
                            <ShieldCheck className='size-4' />
                            {isCurrentTenant ? 'Sedang aktif' : 'Jadikan tenant aktif'}
                          </Button>
                          <Button variant='outline' size='sm' className='gap-2' onClick={() => openEditDialog(tenant)}><Pencil className='size-4' />Ubah</Button>
                          <Button variant='outline' size='sm' className='gap-2' onClick={() => { setDeletingItem(tenant); setDeleteOpen(true) }}><Trash2 className='size-4' />Hapus</Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className='sm:max-w-3xl'>
          <DialogHeader>
            <DialogTitle>{editingItem ? 'Ubah tenant' : 'Tambah tenant'}</DialogTitle>
            <DialogDescription>Isi data tenant yang ingin ditambahkan atau diperbarui.</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))} className='grid gap-4 md:grid-cols-2'>
              <FormField control={form.control} name='code' render={({ field }) => <FormItem><FormLabel>Code</FormLabel><FormControl><Input placeholder='OMO' {...field} /></FormControl><FormMessage /></FormItem>} />
              <FormField control={form.control} name='name' render={({ field }) => <FormItem><FormLabel>Nama tenant</FormLabel><FormControl><Input placeholder='OMO Platform' {...field} /></FormControl><FormMessage /></FormItem>} />
              <FormField control={form.control} name='status' render={({ field }) => <FormItem><FormLabel>Status</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue placeholder='Pilih status' /></SelectTrigger></FormControl><SelectContent>{tenantStatuses.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>} />
              <FormField control={form.control} name='timezone' render={({ field }) => <FormItem><FormLabel>Zona waktu</FormLabel><FormControl><Input placeholder='Asia/Jakarta' {...field} /></FormControl><FormMessage /></FormItem>} />
              <FormField control={form.control} name='contact_email' render={({ field }) => <FormItem><FormLabel>Email kontak</FormLabel><FormControl><Input placeholder='admin@tenant.test' {...field} /></FormControl><FormMessage /></FormItem>} />
              <FormField control={form.control} name='contact_phone' render={({ field }) => <FormItem><FormLabel>Telepon kontak</FormLabel><FormControl><Input placeholder='021000000' {...field} /></FormControl><FormMessage /></FormItem>} />
              <DialogFooter className='md:col-span-2'>
                <Button type='button' variant='outline' onClick={() => setDialogOpen(false)}>Batal</Button>
                <Button type='submit' disabled={saveMutation.isPending}>{editingItem ? 'Simpan perubahan' : 'Simpan tenant'}</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={deleteOpen} onOpenChange={setDeleteOpen} title='Hapus tenant?' desc={`Tenant ${deletingItem?.name ?? ''} akan dihapus dari sistem.`} confirmText='Hapus tenant' destructive isLoading={deleteMutation.isPending} handleConfirm={() => deletingItem && deleteMutation.mutate(deletingItem.id)} />
    </PageShell>
  )
}
