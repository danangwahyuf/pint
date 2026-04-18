import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CheckCircle2, Search, Ticket } from 'lucide-react'
import { checkInBooking, lookupBookingByCode } from '@/lib/api/bookings'
import { fetchQueueTickets } from '@/lib/api/queue'
import { PageShell } from '@/components/page-shell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const today = new Date().toISOString().slice(0, 10)

export function OfficerSearchPage() {
  const [keyword, setKeyword] = useState('')
  const [checkInNotes, setCheckInNotes] = useState('')
  const queueQuery = useQuery({
    queryKey: ['officer-search-queue-tickets', today],
    queryFn: () => fetchQueueTickets({ queueDate: today }),
  })

  const bookingLookup = useMutation({
    mutationFn: (bookingCode: string) => lookupBookingByCode(bookingCode),
  })

  const bookingCheckIn = useMutation({
    mutationFn: () => checkInBooking(bookingLookup.data!.id, { notes: checkInNotes || undefined }),
  })

  const queueResults = useMemo(() => {
    const normalized = keyword.trim().toLowerCase()
    if (normalized === '') return []

    return (queueQuery.data ?? []).filter((item) =>
      [item.queue_code, item.visitor_name, item.visitor_phone, item.service?.name]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalized))
    )
  }, [keyword, queueQuery.data])

  const canCheckInBooking = bookingLookup.data?.status === 'BOOKED' && !bookingLookup.data?.queue_ticket
  const checkedInQueueCode = bookingCheckIn.data?.queue_code ?? bookingLookup.data?.queue_ticket?.queue_code ?? null

  return (
    <PageShell
      title='Cari Booking / Antrean'
      description='Cari cepat data booking atau antrean saat petugas membantu pengunjung di loket.'
    >
      <div className='grid gap-4 xl:grid-cols-[0.9fr,1.1fr]'>
        <Card>
          <CardHeader>
            <CardTitle>Cari Booking</CardTitle>
            <CardDescription>Masukkan kode booking untuk melihat detail booking dan status check-in.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='relative'>
              <Search className='absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                className='pl-9'
                value={keyword}
                onChange={(event) => setKeyword(event.target.value.toUpperCase())}
                placeholder='Contoh: BK-0001 atau nomor antrean'
              />
            </div>
            <Button
              disabled={bookingLookup.isPending || keyword.trim() === ''}
              onClick={() => bookingLookup.mutate(keyword)}
            >
              {bookingLookup.isPending ? 'Mencari booking...' : 'Cari booking berdasarkan kode'}
            </Button>

            {bookingLookup.data ? (
              <div className='rounded-xl border p-4 text-sm'>
                <div className='flex items-center justify-between gap-3'>
                  <div>
                    <p className='font-medium'>{bookingLookup.data.booking_code}</p>
                    <p className='text-muted-foreground'>{bookingLookup.data.visitor_name}</p>
                  </div>
                  <Badge variant={bookingLookup.data.status === 'BOOKED' ? 'default' : 'outline'}>
                    {bookingCheckIn.data?.status ?? bookingLookup.data.status}
                  </Badge>
                </div>
                <p className='mt-3'>Layanan: {bookingLookup.data.service?.name ?? '-'}</p>
                <p>Tanggal booking: {bookingLookup.data.booking_date}</p>
                <p>Nomor antrean: {checkedInQueueCode ?? 'Belum check-in'}</p>

                {checkedInQueueCode ? (
                  <div className='mt-4 rounded-xl border bg-emerald-50 p-4 text-emerald-950'>
                    <div className='flex items-center gap-2 font-medium'>
                      <CheckCircle2 className='size-4 text-emerald-700' />
                      Check-in berhasil
                    </div>
                    <div className='mt-3 flex items-center gap-2'>
                      <Ticket className='size-4 text-emerald-700' />
                      <p className='text-xl font-semibold'>{checkedInQueueCode}</p>
                    </div>
                  </div>
                ) : null}

                {canCheckInBooking ? (
                  <div className='mt-4 space-y-3'>
                    <Input
                      value={checkInNotes}
                      onChange={(event) => setCheckInNotes(event.target.value)}
                      placeholder='Catatan check-in jika diperlukan'
                    />
                    <Button disabled={bookingCheckIn.isPending} onClick={() => bookingCheckIn.mutate()}>
                      {bookingCheckIn.isPending ? 'Memproses check-in...' : 'Check-in booking'}
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {bookingLookup.isError ? (
              <p className='text-sm text-destructive'>Booking tidak ditemukan atau kode booking tidak valid.</p>
            ) : null}
            {bookingCheckIn.isError ? (
              <p className='text-sm text-destructive'>Booking gagal di-check-in. Coba ulangi atau periksa status booking.</p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cari Antrean Hari Ini</CardTitle>
            <CardDescription>Pencarian cepat untuk antrean hari ini berdasarkan nomor antrean, nama, telepon, atau layanan.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className='rounded-xl border'>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nomor Antrean</TableHead>
                    <TableHead>Pengunjung</TableHead>
                    <TableHead>Layanan</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Loket</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {queueQuery.isLoading ? (
                    <TableRow><TableCell colSpan={5} className='h-24 text-center text-muted-foreground'>Memuat antrean hari ini...</TableCell></TableRow>
                  ) : keyword.trim() === '' ? (
                    <TableRow><TableCell colSpan={5} className='h-24 text-center text-muted-foreground'>Masukkan kata kunci untuk mencari antrean.</TableCell></TableRow>
                  ) : queueResults.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className='h-24 text-center text-muted-foreground'>Tidak ada antrean yang cocok.</TableCell></TableRow>
                  ) : (
                    queueResults.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className='font-medium'>{item.queue_code}</TableCell>
                        <TableCell>{item.visitor_name ?? 'Pengunjung langsung'}</TableCell>
                        <TableCell>{item.service?.name ?? '-'}</TableCell>
                        <TableCell><Badge variant='outline'>{item.status}</Badge></TableCell>
                        <TableCell>{item.counter?.name ?? '-'}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </PageShell>
  )
}
