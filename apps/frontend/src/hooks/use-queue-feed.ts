import { useEffect, useRef, useState } from 'react'
import { type QueueRealtimePayload, subscribeQueueUpdates } from '@/lib/realtime/realtime-client'

type UseQueueFeedOptions = {
  counterId?: number
  enabled?: boolean
  limit?: number
  locationId?: number
  onMessage?: (payload: QueueRealtimePayload) => void
  queueDate?: string
  serviceId?: number
}

export function useQueueFeed(channel: string, options: UseQueueFeedOptions = {}) {
  const [events, setEvents] = useState<QueueRealtimePayload[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const onMessageRef = useRef(options.onMessage)
  const driver = import.meta.env.VITE_REALTIME_DRIVER ?? 'stream'

  useEffect(() => {
    onMessageRef.current = options.onMessage
  }, [options.onMessage])

  useEffect(() => {
    if (options.enabled === false) {
      setIsConnected((current) => (current ? false : current))
      setEvents((current) => (current.length > 0 ? [] : current))
      return undefined
    }

    const subscription = subscribeQueueUpdates(
      channel,
      (payload) => {
        setEvents((current) => [payload, ...current].slice(0, options.limit ?? 10))
        onMessageRef.current?.(payload)
      },
      {
        counterId: options.counterId,
        locationId: options.locationId,
        onConnected: () => setIsConnected(true),
        onDisconnected: () => setIsConnected(false),
        queueDate: options.queueDate,
        serviceId: options.serviceId,
      }
    )

    return () => subscription.disconnect()
  }, [channel, options.counterId, options.enabled, options.limit, options.locationId, options.queueDate, options.serviceId])

  return { driver, events, isConnected }
}
