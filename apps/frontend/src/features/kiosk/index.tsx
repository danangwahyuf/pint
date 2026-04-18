import { useMemo, useState } from 'react'
import { useMutation, useQueries, useQuery } from '@tanstack/react-query'
import { CheckCircle2, Clock3, Printer, Ticket, TouchpadOff } from 'lucide-react'
import { toast } from 'sonner'
import { previewQueueNumber, takeOnsiteQueue } from '@/lib/api/queue'
import { fetchServices } from '@/lib/api/services'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const today = new Date().toISOString().slice(0, 10)

export function KioskHomePage() {
  const [latestTicket, setLatestTicket] = useState<Awaited<ReturnType<typeof takeOnsiteQueue>> | null>(null)
  const servicesQuery = useQuery({ queryKey: ['services', 'kiosk'], queryFn: fetchServices })
  const services = useMemo(
    () =>
      (servicesQuery.data ?? []).filter(
        (service) => service.status === 'ACTIVE' && (service.queue_mode === 'ONSITE' || service.queue_mode === 'HYBRID')
      ),
    [servicesQuery.data]
  )

  const previewQueries = useQueries({
    queries: services.map((service) => ({
      queryKey: ['queue-preview', service.id, today],
      queryFn: () => previewQueueNumber(service.id, today),
      staleTime: 15000,
    })),
  })

  const previewByServiceId = useMemo(() => {
    return new Map(services.map((service, index) => [service.id, previewQueries[index]?.data ?? null]))
  }, [previewQueries, services])

  const takeQueueMutation = useMutation({
    mutationFn: (serviceId: number) =>
      takeOnsiteQueue({
        service_id: serviceId,
        channel: 'KIOSK',
        queue_date: today,
      }),
    onSuccess: (ticket) => {
      setLatestTicket(ticket)
      toast.success(`Nomor antrean ${ticket.queue_code} berhasil diambil.`)
    },
  })

  const handlePrintTicket = () => {
    if (typeof window === 'undefined' || !latestTicket) {
      return
    }

    window.print()
  }

  return (
    <>
      <div className='hidden print:block'>
        <div className='mx-auto w-[320px] p-6 font-sans text-black'>
          <div className='border-b border-dashed border-black pb-4 text-center'>
            <p className='text-xs uppercase tracking-[0.35em]'>Tiket Antrean</p>
            <h1 className='mt-2 text-4xl font-bold'>{latestTicket?.queue_code ?? '--'}</h1>
            <p className='mt-2 text-sm'>{latestTicket?.service?.name ?? 'Layanan'}</p>
          </div>
          <div className='space-y-2 py-4 text-sm'>
            <div className='flex items-center justify-between'>
              <span>Tanggal</span>
              <span>{formatTicketDate(today)}</span>
            </div>
            <div className='flex items-center justify-between'>
              <span>Jam cetak</span>
              <span>{formatTicketTime(new Date().toISOString())}</span>
            </div>
            <div className='flex items-center justify-between'>
              <span>Kanal</span>
              <span>{latestTicket?.channel ?? 'KIOSK'}</span>
            </div>
            <div className='flex items-center justify-between'>
              <span>Status</span>
              <span>{latestTicket?.status ?? 'WAITING'}</span>
            </div>
          </div>
          <div className='border-t border-dashed border-black pt-4 text-center text-xs'>
            <p>Tunggu panggilan Anda di monitor antrean.</p>
            <p className='mt-2'>Simpan tiket ini sampai layanan selesai.</p>
          </div>
        </div>
      </div>

      <div className='flex flex-1 flex-col justify-between gap-8 print:hidden'>
        <div className='space-y-4'>
          <p className='text-sm font-medium uppercase tracking-[0.25em] text-slate-300'>Layar Pengambilan Antrean</p>
          <div>
            <h1 className='text-4xl font-semibold tracking-tight md:text-6xl'>Ambil Nomor Antrean</h1>
            <p className='mt-3 max-w-3xl text-lg text-slate-300'>Pilih layanan untuk mengambil nomor antrean. Sistem akan langsung membuat antrean baru untuk kunjungan langsung.</p>
          </div>
        </div>

        {latestTicket ? (
          <Card className='border-emerald-500/40 bg-emerald-950/30 text-white shadow-2xl'>
            <CardHeader>
              <CardTitle className='flex items-center gap-3 text-2xl'><CheckCircle2 className='size-6 text-emerald-300' />Nomor Antrean Anda</CardTitle>
              <CardDescription className='text-emerald-100/80'>Simpan nomor ini dan tunggu panggilan di monitor antrean.</CardDescription>
            </CardHeader>
            <CardContent className='space-y-4'>
              <div className='rounded-3xl border border-emerald-400/30 bg-emerald-900/30 p-8 text-center'>
                <p className='text-sm uppercase tracking-[0.3em] text-emerald-200/70'>Nomor Antrean</p>
                <h2 className='mt-4 text-6xl font-semibold tracking-tight'>{latestTicket.queue_code}</h2>
                <p className='mt-3 text-lg text-emerald-100/80'>{latestTicket.service?.name ?? 'Layanan terpilih'}</p>
              </div>
              <div className='grid gap-3 md:grid-cols-3'>
                <div className='rounded-2xl border border-emerald-400/20 bg-emerald-950/30 p-4'>
                  <p className='text-xs uppercase tracking-[0.25em] text-emerald-200/70'>Tanggal</p>
                  <p className='mt-2 text-lg font-semibold'>{formatTicketDate(latestTicket.queue_date)}</p>
                </div>
                <div className='rounded-2xl border border-emerald-400/20 bg-emerald-950/30 p-4'>
                  <p className='text-xs uppercase tracking-[0.25em] text-emerald-200/70'>Status</p>
                  <p className='mt-2 text-lg font-semibold'>{latestTicket.status}</p>
                </div>
                <div className='rounded-2xl border border-emerald-400/20 bg-emerald-950/30 p-4'>
                  <p className='text-xs uppercase tracking-[0.25em] text-emerald-200/70'>Kanal</p>
                  <p className='mt-2 text-lg font-semibold'>{latestTicket.channel}</p>
                </div>
              </div>
              <div className='grid gap-3 md:grid-cols-2'>
                <Button
                  variant='outline'
                  className='h-14 w-full gap-2 border-emerald-300/30 bg-transparent text-white hover:bg-emerald-900/40'
                  onClick={handlePrintTicket}
                >
                  <Printer className='size-4' />
                  Cetak tiket
                </Button>
                <Button variant='outline' className='h-14 w-full border-emerald-300/30 bg-transparent text-white hover:bg-emerald-900/40' onClick={() => setLatestTicket(null)}>
                  Ambil Nomor Lagi
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}

        <div className='grid gap-4 md:grid-cols-2'>
          {servicesQuery.isLoading ? (
            <div className='rounded-2xl border border-slate-700 bg-slate-900/50 p-8 text-slate-300'>Memuat layanan...</div>
          ) : services.length === 0 ? (
            <div className='rounded-2xl border border-slate-700 bg-slate-900/50 p-8 text-slate-300'>Belum ada layanan onsite atau hybrid yang aktif.</div>
          ) : (
            services.map((service) => {
              const preview = previewByServiceId.get(service.id)
              return (
                <Card key={service.id} className='border-slate-700 bg-slate-900/70 text-white shadow-2xl'>
                  <CardHeader>
                    <CardTitle className='flex items-center gap-3 text-2xl'><Ticket className='size-6 text-cyan-300' />{service.name}</CardTitle>
                    <CardDescription className='text-slate-300'>Mode antrean: {service.queue_mode} | Prefix {service.queue_prefix ?? '-'}</CardDescription>
                  </CardHeader>
                  <CardContent className='space-y-4'>
                    <div className='grid gap-3 sm:grid-cols-2'>
                      <div className='rounded-2xl border border-slate-700 bg-slate-950/60 p-4'>
                        <p className='text-xs uppercase tracking-[0.25em] text-slate-400'>Perkiraan nomor berikutnya</p>
                        <p className='mt-2 text-2xl font-semibold'>{preview?.queue_code ?? '...'}</p>
                      </div>
                      <div className='rounded-2xl border border-slate-700 bg-slate-950/60 p-4'>
                        <p className='text-xs uppercase tracking-[0.25em] text-slate-400'>Estimasi layanan</p>
                        <p className='mt-2 flex items-center gap-2 text-lg font-semibold'>
                          <Clock3 className='size-4 text-cyan-300' />
                          {service.estimated_service_minutes ?? 10} menit
                        </p>
                      </div>
                    </div>
                    <Button className='h-16 w-full text-lg' disabled={takeQueueMutation.isPending} onClick={() => takeQueueMutation.mutate(service.id)}>
                      Ambil antrean
                    </Button>
                  </CardContent>
                </Card>
              )
            })
          )}
        </div>

        <div className='flex items-center gap-3 rounded-2xl border border-slate-700 bg-slate-900/50 p-4 text-slate-300'>
          <TouchpadOff className='size-5' />
          Kiosk menampilkan perkiraan nomor berikutnya, estimasi durasi layanan, dan tiket yang bisa langsung dicetak dari browser.
        </div>
      </div>
    </>
  )
}

function formatTicketDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatTicketTime(value: string) {
  return new Date(value).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  })
}
