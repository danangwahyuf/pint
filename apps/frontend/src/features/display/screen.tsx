import type { ReactNode } from 'react'
import { BellRing, MonitorSpeaker, WavesLadder } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export type DisplayRecentCall = {
  id: number | string
  status: string
  queueCode: string
  counterName: string
  occurredAtLabel: string
  action?: ReactNode
}

export type DisplayScreenProps = {
  title: string
  subtitle: string
  template?: 'CLASSIC' | 'FOCUS' | 'FORMAL' | 'BROADCAST'
  logoImageUrl?: string
  bannerImageUrl?: string
  backgroundImageUrl?: string
  primaryColor: string
  accentColor: string
  footerText?: string
  showClock: boolean
  showRecentCalls: boolean
  showStatusPanel: boolean
  showPoweredBy: boolean
  currentTimeLabel?: string
  currentCall: {
    queueCode: string
    counterName: string
    serviceName: string
  } | null
  scopeLabel: string
  statusPanelContent?: ReactNode
  recentCalls: DisplayRecentCall[]
  recentCallsEmptyLabel: string
}

export function DisplayScreen({
  title,
  subtitle,
  template = 'CLASSIC',
  logoImageUrl = '',
  bannerImageUrl = '',
  backgroundImageUrl = '',
  primaryColor,
  accentColor,
  footerText = '',
  showClock,
  showRecentCalls,
  showStatusPanel,
  showPoweredBy,
  currentTimeLabel = '',
  currentCall,
  scopeLabel,
  statusPanelContent,
  recentCalls,
  recentCallsEmptyLabel,
}: DisplayScreenProps) {
  const isFocusTemplate = template === 'FOCUS'
  const isFormalTemplate = template === 'FORMAL'
  const isBroadcastTemplate = template === 'BROADCAST'

  return (
    <div
      className='flex flex-1 flex-col gap-6'
      style={{
        backgroundImage: backgroundImageUrl.trim()
          ? `linear-gradient(135deg, rgba(2,6,23,0.88), rgba(2,6,23,0.78)), url(${backgroundImageUrl.trim()})`
          : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div
        className='overflow-hidden rounded-[2rem] border border-zinc-800/70 p-4'
        style={{
          background: bannerImageUrl.trim()
            ? `linear-gradient(135deg, ${hexToRgba(primaryColor, 0.76)}, ${hexToRgba(accentColor, 0.44)}), url(${bannerImageUrl.trim()}) center/cover`
            : `linear-gradient(135deg, ${isFormalTemplate ? '#1E3A5F' : isBroadcastTemplate ? '#08111F' : primaryColor}, ${isFormalTemplate ? '#355C7D' : isBroadcastTemplate ? '#153A63' : accentColor})`,
        }}
      >
        <div className='flex items-start justify-between gap-4 text-white'>
          <div className='flex items-start gap-3'>
            {logoImageUrl ? (
              <img
                src={logoImageUrl}
                alt='Logo display'
                className='h-14 w-14 rounded-2xl bg-white/95 object-cover p-1.5'
              />
            ) : null}
            <div>
              <p className='text-3xl font-semibold tracking-tight'>{title}</p>
              <p className='mt-1 text-sm text-white/85'>{subtitle}</p>
            </div>
          </div>
          {showClock ? (
            <div className='rounded-2xl bg-white/12 px-4 py-2 text-2xl font-semibold'>
              {currentTimeLabel}
            </div>
          ) : null}
        </div>
      </div>

      <div className={`grid gap-6 ${showStatusPanel ? 'xl:grid-cols-[1.4fr,0.6fr]' : ''}`}>
        <Card className='border-zinc-800 bg-zinc-900/92 text-zinc-50'>
          <CardHeader>
            <CardTitle className='flex items-center gap-3 text-zinc-200'>
              <WavesLadder className='size-5' style={{ color: accentColor }} />
              {isBroadcastTemplate ? 'Sedang Tayang' : isFocusTemplate ? 'Nomor Dipanggil' : 'Panggilan Saat Ini'}
            </CardTitle>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className={`rounded-3xl border border-zinc-800 bg-zinc-950/80 text-center ${isBroadcastTemplate ? 'p-14 xl:p-20' : isFocusTemplate ? 'p-12 xl:p-16' : 'p-8'} ${isFormalTemplate ? 'ring-1 ring-white/6' : ''}`}>
              <p className='text-sm uppercase tracking-[0.3em] text-zinc-500'>
                {isBroadcastTemplate ? 'Sekarang dilayani' : isFocusTemplate ? 'Nomor antrean' : 'Sedang dipanggil'}
              </p>
              <h1 className={`mt-4 font-semibold tracking-tight ${isBroadcastTemplate ? 'text-[8rem] xl:text-[11rem]' : isFocusTemplate ? 'text-[7rem] xl:text-[9rem]' : 'text-7xl'}`} style={{ color: accentColor }}>
                {currentCall?.queueCode ?? '--'}
              </h1>
              <p className={`mt-3 text-zinc-300 ${isBroadcastTemplate ? 'text-5xl xl:text-6xl font-semibold' : isFocusTemplate ? 'text-4xl xl:text-5xl' : 'text-2xl'}`}>
                {currentCall?.counterName ?? 'Menunggu panggilan berikutnya'}
              </p>
              <p className={`mt-2 text-zinc-500 ${isBroadcastTemplate ? 'text-lg' : isFocusTemplate ? 'text-base' : 'text-sm'}`}>
                {scopeLabel} | {currentCall?.serviceName ?? 'Belum ada antrean aktif'}
              </p>
            </div>
          </CardContent>
        </Card>

        {showStatusPanel ? (
          <Card className='border-zinc-800 bg-zinc-900/92 text-zinc-50'>
            <CardHeader>
              <CardTitle className='flex items-center gap-2 text-zinc-200'>
                <MonitorSpeaker className='size-5 text-cyan-400' />
                Status Layar
              </CardTitle>
            </CardHeader>
            <CardContent className='space-y-3 text-sm text-zinc-400'>
              {statusPanelContent}
            </CardContent>
          </Card>
        ) : null}
      </div>

      {showRecentCalls ? (
        <Card className='border-zinc-800 bg-zinc-900/92 text-zinc-50'>
          <CardHeader>
            <CardTitle className='flex items-center gap-2 text-zinc-200'>
              <BellRing className='size-5 text-amber-400' />
              {isBroadcastTemplate ? 'Antrian Terakhir' : isFormalTemplate ? 'Riwayat Panggilan' : 'Panggilan Terbaru'}
            </CardTitle>
          </CardHeader>
          <CardContent className={`grid gap-3 ${isBroadcastTemplate ? 'md:grid-cols-4 xl:grid-cols-8' : isFocusTemplate ? 'md:grid-cols-3 xl:grid-cols-6' : 'md:grid-cols-2 xl:grid-cols-4'}`}>
            {recentCalls.length === 0 ? (
              <div className='rounded-xl border border-zinc-800 p-4 text-sm text-zinc-400'>
                {recentCallsEmptyLabel}
              </div>
            ) : (
              recentCalls.map((item) => (
                <div key={item.id} className={`rounded-xl border border-zinc-800 p-4 ${isFormalTemplate || isBroadcastTemplate ? 'bg-zinc-950/50' : ''}`}>
                  <p className='text-xs uppercase tracking-[0.25em] text-zinc-500'>{item.status}</p>
                  <div className='mt-2 flex items-end justify-between gap-3'>
                    <p className={`${isBroadcastTemplate ? 'text-xl xl:text-2xl' : isFocusTemplate ? 'text-xl' : 'text-2xl'} font-semibold`}>{item.queueCode}</p>
                    <p className={`${isBroadcastTemplate ? 'text-xs' : 'text-sm'} text-zinc-400`}>{item.counterName}</p>
                  </div>
                  <p className='mt-1 text-xs text-zinc-500'>{item.occurredAtLabel}</p>
                  {item.action ? <div className='mt-3'>{item.action}</div> : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}

      {footerText.trim() ? (
        <div className={`rounded-2xl border border-zinc-800 bg-zinc-900/88 px-4 py-3 text-center text-zinc-300 ${isBroadcastTemplate ? 'text-base font-medium tracking-[0.08em] uppercase' : 'text-sm'}`}>
          {footerText}
        </div>
      ) : null}

      {showPoweredBy ? (
        <div className='text-center text-xs text-zinc-500'>
          Powered by <span className='font-semibold text-zinc-300'>Antreo</span>
        </div>
      ) : null}
    </div>
  )
}

export function hexToRgba(hex: string, alpha: number) {
  const normalized = hex.replace('#', '')
  const value =
    normalized.length === 3
      ? normalized
          .split('')
          .map((char) => `${char}${char}`)
          .join('')
      : normalized

  const numeric = Number.parseInt(value, 16)
  const r = (numeric >> 16) & 255
  const g = (numeric >> 8) & 255
  const b = numeric & 255

  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}
