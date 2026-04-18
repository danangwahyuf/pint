import { apiClient } from './client'

export type QueueTicketRecord = {
  id: number
  tenant_id: number
  location_id: number
  service_id: number
  booking_id: number | null
  current_counter_id: number | null
  queue_code: string
  queue_number: number
  queue_date: string
  channel: string
  status: string
  visitor_name: string | null
  visitor_phone: string | null
  service?: {
    id: number | null
    code: string | null
    name: string | null
  }
  counter?: {
    id: number | null
    code: string | null
    name: string | null
  }
  booked_at: string | null
  checked_in_at: string | null
  waiting_at: string | null
  called_at: string | null
  serving_started_at: string | null
  completed_at: string | null
  skipped_at: string | null
  cancelled_at: string | null
  notes: string | null
  created_at: string | null
  updated_at: string | null
}

export type QueuePreviewRecord = {
  queue_code: string
  queue_date: string
  queue_number: number
}

export type FetchQueueTicketsParams = {
  locationId?: number
  serviceId?: number
  counterId?: number
  queueDate?: string
  statuses?: string[]
}

export async function fetchQueueTickets(params: FetchQueueTicketsParams) {
  const response = await apiClient.get<{ data: QueueTicketRecord[] }>('/queue/tickets', {
    params: {
      location_id: params.locationId,
      service_id: params.serviceId,
      counter_id: params.counterId,
      queue_date: params.queueDate,
      statuses: params.statuses?.join(','),
    },
  })

  return response.data.data
}

export async function previewQueueNumber(serviceId: number, queueDate?: string) {
  const response = await apiClient.get<{ data: QueuePreviewRecord }>('/queue/preview-number', {
    params: {
      service_id: serviceId,
      queue_date: queueDate,
    },
  })

  return response.data.data
}

export async function takeOnsiteQueue(payload: {
  service_id: number
  channel: 'KIOSK' | 'WEB' | 'OFFICER'
  queue_date?: string
  visitor_name?: string
  visitor_phone?: string
  notes?: string
}) {
  const response = await apiClient.post<{ data: QueueTicketRecord }>('/queue/tickets', payload)
  return response.data.data
}

export async function callNextQueue(payload: { service_id: number; counter_id: number; queue_date?: string }) {
  const response = await apiClient.post<{ data: QueueTicketRecord }>('/queue/call-next', payload)
  return response.data.data
}

export async function startQueueService(queueTicketId: number, payload: { counter_id?: number }) {
  const response = await apiClient.post<{ data: QueueTicketRecord }>(`/queue/tickets/${queueTicketId}/start-service`, payload)
  return response.data.data
}

export async function finishQueueService(queueTicketId: number, payload: { notes?: string }) {
  const response = await apiClient.post<{ data: QueueTicketRecord }>(`/queue/tickets/${queueTicketId}/finish-service`, payload)
  return response.data.data
}

export async function skipQueueTicket(queueTicketId: number, payload: { notes?: string }) {
  const response = await apiClient.post<{ data: QueueTicketRecord }>(`/queue/tickets/${queueTicketId}/skip`, payload)
  return response.data.data
}

export async function transferQueueTicket(
  queueTicketId: number,
  payload: { to_service_id?: number; to_counter_id?: number; reason?: string }
) {
  const response = await apiClient.post<{ data: QueueTicketRecord }>(`/queue/tickets/${queueTicketId}/transfer`, payload)
  return response.data.data
}
