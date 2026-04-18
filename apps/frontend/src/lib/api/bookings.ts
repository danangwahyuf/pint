import { apiClient } from './client'

export type BookingRecord = {
  id: number
  tenant_id: number
  location_id: number
  service_id: number
  booking_code: string
  visitor_name: string
  visitor_phone: string | null
  visitor_email: string | null
  booking_date: string
  slot_start_at: string
  slot_end_at: string
  status: string
  checked_in_at: string | null
  cancelled_at: string | null
  notes: string | null
  service?: {
    id: number | null
    code: string | null
    name: string | null
  }
  location?: {
    id: number | null
    code: string | null
    name: string | null
  }
  queue_ticket?: {
    id: number
    queue_code: string
    status: string
  } | null
  created_at: string | null
  updated_at: string | null
}

export type BookingFormValues = {
  service_id: string
  visitor_name: string
  visitor_phone: string
  visitor_email: string
  booking_date: string
  slot_start_time: string
  slot_end_time: string
  notes: string
}

export async function createPublicBooking(payload: BookingFormValues, options?: { tenantCode?: string }) {
  const response = await apiClient.post<{ data: BookingRecord }>(
    '/bookings',
    {
      service_id: Number(payload.service_id),
      channel: 'WEB',
      visitor_name: payload.visitor_name.trim(),
      visitor_phone: payload.visitor_phone.trim() || null,
      visitor_email: payload.visitor_email.trim() || null,
      booking_date: payload.booking_date,
      slot_start_at: `${payload.booking_date}T${payload.slot_start_time}:00`,
      slot_end_at: `${payload.booking_date}T${payload.slot_end_time}:00`,
      notes: payload.notes.trim() || null,
    },
    {
      headers: buildTenantHeaders(options),
    }
  )

  return response.data.data
}

export async function lookupBookingByCode(bookingCode: string, options?: { tenantCode?: string }) {
  const response = await apiClient.get<{ data: BookingRecord }>('/bookings/lookup', {
    params: { booking_code: bookingCode.trim().toUpperCase() },
    headers: buildTenantHeaders(options),
  })

  return response.data.data
}

export async function checkInBooking(bookingId: number, payload?: { notes?: string }, options?: { tenantCode?: string }) {
  const response = await apiClient.post<{ data: { queue_code: string; status: string } }>(
    `/bookings/${bookingId}/check-in`,
    {
      channel: 'WEB',
      notes: payload?.notes ?? null,
    },
    {
      headers: buildTenantHeaders(options),
    }
  )

  return response.data.data
}

export function getDefaultBookingFormValues(): BookingFormValues {
  const today = new Date().toISOString().slice(0, 10)
  return {
    service_id: '',
    visitor_name: '',
    visitor_phone: '',
    visitor_email: '',
    booking_date: today,
    slot_start_time: '09:00',
    slot_end_time: '09:30',
    notes: '',
  }
}

function buildTenantHeaders(options?: { tenantCode?: string }) {
  if (!options?.tenantCode) {
    return undefined
  }

  return {
    'X-Tenant-Code': options.tenantCode.trim().toUpperCase(),
  }
}
