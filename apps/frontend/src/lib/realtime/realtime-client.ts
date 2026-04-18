import { useSessionStore } from '@/stores/session-store'

export type QueueRealtimePayload = {
  event_id?: number
  event_type: string
  occurred_at: string
  from_status?: string | null
  to_status?: string | null
  queue_ticket?: {
    id: number
    queue_code: string
    queue_number?: number
    queue_date?: string
    status: string
    channel?: string | null
    current_counter_id: number | null
    visitor_name?: string | null
    service?: {
      id: number | null
      name: string | null
      code: string | null
    }
    counter?: {
      id: number | null
      name: string | null
      code: string | null
    }
    called_at?: string | null
    serving_started_at?: string | null
    completed_at?: string | null
    skipped_at?: string | null
    updated_at?: string | null
  } | null
  notes?: string | null
  metadata?: Record<string, unknown> | null
}

export type QueueRealtimeSubscription = {
  disconnect: () => void
}

type QueueRealtimeOptions = {
  counterId?: number
  locationId?: number
  onConnected?: () => void
  onDisconnected?: () => void
  queueDate?: string
  serviceId?: number
}

function getApiBaseUrl() {
  return import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000/api'
}

function buildStreamUrl(options: QueueRealtimeOptions, lastEventId: number) {
  const baseUrl = getApiBaseUrl().endsWith('/') ? getApiBaseUrl() : `${getApiBaseUrl()}/`
  const url = new URL('queue/events/stream', baseUrl)

  if (lastEventId > 0) {
    url.searchParams.set('last_event_id', String(lastEventId))
  }
  if (options.locationId) {
    url.searchParams.set('location_id', String(options.locationId))
  }
  if (options.serviceId) {
    url.searchParams.set('service_id', String(options.serviceId))
  }
  if (options.counterId) {
    url.searchParams.set('counter_id', String(options.counterId))
  }
  if (options.queueDate) {
    url.searchParams.set('queue_date', options.queueDate)
  }

  return url.toString()
}

function parseSseChunk(buffer: string, onEvent: (rawEvent: { id?: string; event?: string; data?: string }) => void) {
  const messages = buffer.split('\n\n')
  const remainder = messages.pop() ?? ''

  for (const message of messages) {
    const rawEvent: { id?: string; event?: string; data?: string } = {}

    for (const line of message.split('\n')) {
      if (!line || line.startsWith(':')) {
        continue
      }

      const separatorIndex = line.indexOf(':')
      const field = separatorIndex === -1 ? line : line.slice(0, separatorIndex)
      const value = separatorIndex === -1 ? '' : line.slice(separatorIndex + 1).trimStart()

      if (field === 'id') {
        rawEvent.id = value
      }
      if (field === 'event') {
        rawEvent.event = value
      }
      if (field === 'data') {
        rawEvent.data = rawEvent.data ? `${rawEvent.data}\n${value}` : value
      }
    }

    onEvent(rawEvent)
  }

  return remainder
}

export function subscribeQueueUpdates(channel: string, onMessage: (payload: QueueRealtimePayload) => void, options: QueueRealtimeOptions = {}): QueueRealtimeSubscription {
  const driver = import.meta.env.VITE_REALTIME_DRIVER ?? 'stream'

  if (typeof window === 'undefined') {
    return { disconnect: () => undefined }
  }

  if (driver === 'mock') {
    options.onConnected?.()
    const timer = window.setInterval(() => {
      onMessage({ event_type: `heartbeat:${channel}`, occurred_at: new Date().toISOString() })
    }, 30000)
    return {
      disconnect: () => {
        window.clearInterval(timer)
        options.onDisconnected?.()
      },
    }
  }

  let aborted = false
  let abortController: AbortController | null = null
  let reconnectTimer: number | null = null
  let lastEventId = 0

  const connect = async () => {
    const session = useSessionStore.getState()
    abortController = new AbortController()

    try {
      const response = await fetch(buildStreamUrl(options, lastEventId), {
        method: 'GET',
        headers: {
          Accept: 'text/event-stream',
          'X-Tenant-Id': String(session.tenantId),
          ...(session.userId ? { 'X-User-Id': String(session.userId) } : {}),
        },
        signal: abortController.signal,
      })

      if (!response.ok || !response.body) {
        throw new Error(`Queue stream returned ${response.status}`)
      }

      options.onConnected?.()

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (!aborted) {
        const result = await reader.read()
        if (result.done) {
          break
        }

        buffer += decoder.decode(result.value, { stream: true }).replace(/\r\n/g, '\n')
        buffer = parseSseChunk(buffer, (rawEvent) => {
          if (rawEvent.id && Number.isFinite(Number(rawEvent.id))) {
            lastEventId = Number(rawEvent.id)
          }

          if (!rawEvent.data) {
            return
          }

          try {
            const payload = JSON.parse(rawEvent.data) as QueueRealtimePayload
            onMessage(payload)
          } catch {
            // Ignore malformed SSE payloads and keep the connection alive.
          }
        })
      }
    } catch {
      if (aborted) {
        return
      }
    } finally {
      if (!aborted) {
        options.onDisconnected?.()
        reconnectTimer = window.setTimeout(() => {
          void connect()
        }, 2000)
      }
    }
  }

  void connect()

  return {
    disconnect: () => {
      aborted = true
      if (reconnectTimer != null) {
        window.clearTimeout(reconnectTimer)
      }
      abortController?.abort()
      options.onDisconnected?.()
    },
  }
}
