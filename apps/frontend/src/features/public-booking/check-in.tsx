import { useEffect, useMemo, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { AlertCircle, CheckCircle2, Search, Ticket } from 'lucide-react'
import { checkInBooking, lookupBookingByCode, type BookingRecord } from '@/lib/api/bookings'
import { PageShell } from '@/components/page-shell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

export function PublicCheckInPage() {
  const tenantCode = getTenantCodeFromCurrentUrl()
  const [bookingCode, setBookingCode] = useState('')
  const [notes, setNotes] = useState('')
  const [booking, setBooking] = useState<BookingRecord | null>(null)
  const [checkedInQueueCode, setCheckedInQueueCode] = useState<string | null>(null)

  useEffect(() => {
    setBooking(null)
    setCheckedInQueueCode(null)
  }, [bookingCode])

  const lookupMutation = useMutation({
    mutationFn: () => (tenantCode ? lookupBookingByCode(bookingCode, { tenantCode }) : lookupBookingByCode(bookingCode)),
    onSuccess: (payload) => {
      setBooking(payload)
      setCheckedInQueueCode(payload.queue_ticket?.queue_code ?? null)
    },
  })

  const checkInMutation = useMutation({
    mutationFn: () =>
      tenantCode
        ? checkInBooking(booking!.id, { notes }, { tenantCode })
        : checkInBooking(booking!.id, { notes }),
    onSuccess: (ticket) => {
      setCheckedInQueueCode(ticket.queue_code)
      setBooking((current) => {
        if (!current) return current
        return {
          ...current,
          status: ticket.status,
          queue_ticket: current.queue_ticket
            ? { ...current.queue_ticket, queue_code: ticket.queue_code, status: ticket.status }
            : { id: 0, queue_code: ticket.queue_code, status: ticket.status },
        }
      })
    },
  })

  const statusTone = useMemo(() => getBookingStatusTone(booking?.status), [booking?.status])
  const canCheckIn = booking?.status === 'BOOKED' && checkedInQueueCode == null

  return (
    <PageShell title='Check-in reservasi' description='Masukkan kode reservasi untuk validasi kedatangan dan mendapatkan nomor antrean jika diperlukan.'>
      {tenantCode ? (
        <div className='mb-4 rounded-2xl border bg-muted/30 px-4 py-3 text-sm text-muted-foreground'>
          Link ini terkunci untuk tenant <span className='font-medium text-foreground'>{tenantCode}</span>.
        </div>
      ) : null}
      <div className='grid gap-4 xl:grid-cols-[0.9fr,1.1fr]'>
        <Card>
          <CardHeader>
            <CardTitle>Cari reservasi</CardTitle>
            <CardDescription>Gunakan kode reservasi yang Anda terima saat membuat pemesanan.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='flex gap-3'>
              <Input
                value={bookingCode}
                onChange={(event) => setBookingCode(event.target.value.toUpperCase())}
                placeholder='Masukkan kode reservasi'
              />
              <Button
                className='gap-2'
                disabled={lookupMutation.isPending || bookingCode.trim() === ''}
                onClick={() => lookupMutation.mutate()}
              >
                <Search className='size-4' />Cari
              </Button>
            </div>
            <div className='space-y-2'>
              <p className='text-sm font-medium'>Catatan check-in</p>
              <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder='Catatan tambahan bila diperlukan' />
            </div>
            <div className='rounded-2xl border bg-muted/30 p-4 text-sm text-muted-foreground'>
              <p className='font-medium text-foreground'>Status</p>
              <p className='mt-1'>{getCheckInActionMessage(booking, checkedInQueueCode)}</p>
            </div>
            <Button disabled={!canCheckIn || checkInMutation.isPending} onClick={() => checkInMutation.mutate()}>
              {checkInMutation.isPending ? 'Memproses...' : 'Validasi dan check-in'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Status reservasi</CardTitle>
            <CardDescription>Informasi reservasi dan hasil nomor antrean setelah check-in.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            {!booking ? (
              <div className='rounded-2xl border bg-muted/30 p-6 text-sm text-muted-foreground'>
                Belum ada reservasi yang ditampilkan. Masukkan kode reservasi lalu klik cari.
              </div>
            ) : (
              <>
                <div className='rounded-2xl border p-4 text-sm text-muted-foreground'>
                  <div className='mb-3 flex items-center justify-between gap-3'>
                    <p className='font-medium text-foreground'>{booking.visitor_name}</p>
                    <Badge variant={statusTone}>{booking.status}</Badge>
                  </div>
                  <div className='grid gap-2 md:grid-cols-2'>
                    <p>Kode reservasi: {booking.booking_code}</p>
                    <p>Layanan: {booking.service?.name ?? booking.service_id}</p>
                    <p>Lokasi: {booking.location?.name ?? booking.location_id}</p>
                    <p>Telepon: {booking.visitor_phone ?? '-'}</p>
                    <p>Mulai: {new Date(booking.slot_start_at).toLocaleString('id-ID')}</p>
                    <p>Selesai: {new Date(booking.slot_end_at).toLocaleString('id-ID')}</p>
                  </div>
                </div>
                {checkedInQueueCode ? (
                  <div className='rounded-2xl border bg-emerald-50 p-6 text-emerald-950'>
                    <div className='mb-3 flex items-center gap-3'>
                      <CheckCircle2 className='size-5 text-emerald-700' />
                      <h2 className='font-semibold'>Check-in berhasil</h2>
                    </div>
                    <p className='text-sm text-emerald-900/80'>Nomor antrean Anda:</p>
                    <div className='mt-4 flex items-center gap-3'>
                      <Ticket className='size-5 text-emerald-700' />
                      <p className='text-3xl font-semibold tracking-tight'>{checkedInQueueCode}</p>
                    </div>
                  </div>
                ) : booking.status !== 'BOOKED' ? (
                  <div className='rounded-2xl border bg-amber-50 p-6 text-amber-950'>
                    <div className='mb-3 flex items-center gap-3'>
                      <AlertCircle className='size-5 text-amber-700' />
                      <h2 className='font-semibold'>Reservasi tidak bisa diproses</h2>
                    </div>
                    <p className='text-sm text-amber-900/80'>Status reservasi saat ini adalah {booking.status}. Hanya reservasi yang masih aktif yang bisa diproses menjadi antrean.</p>
                  </div>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </PageShell>
  )
}

function getCheckInActionMessage(booking: BookingRecord | null, checkedInQueueCode: string | null) {
  if (!booking) return 'Cari reservasi terlebih dahulu sebelum memproses check-in.'
  if (checkedInQueueCode) return `Reservasi ini sudah memiliki nomor antrean ${checkedInQueueCode}.`
  if (booking.status !== 'BOOKED') return `Status ${booking.status} tidak bisa diproses untuk check-in.`
  return 'Reservasi valid dan siap diproses.'
}

function getBookingStatusTone(status: string | null | undefined): 'default' | 'secondary' | 'destructive' | 'outline' {
  if (status === 'BOOKED') return 'default'
  if (status === 'CHECKED_IN') return 'secondary'
  if (status === 'CANCELLED') return 'destructive'
  return 'outline'
}

function getTenantCodeFromCurrentUrl() {
  if (typeof window === 'undefined') {
    return ''
  }

  return new URLSearchParams(window.location.search).get('tenant')?.trim().toUpperCase() ?? ''
}
