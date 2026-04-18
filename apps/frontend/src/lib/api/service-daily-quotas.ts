import { apiClient } from './client'

export type ServiceDailyQuotaRecord = {
  service_id: number
  service_code: string
  service_name: string
  location_id: number | null
  queue_mode: string
  estimated_service_minutes: number | null
  open_time: string | null
  close_time: string | null
  closed_weekdays: number[]
  weekly_schedule: Array<{
    weekday: number
    label: string
    is_open: boolean
    open_time: string
    close_time: string
  }>
  booking_fields: Array<{
    key: 'visitor_phone' | 'visitor_email' | 'notes'
    label: string
    enabled: boolean
    required: boolean
  }>
  quota_date: string
  weekday: number
  weekday_label: string
  base_quota: {
    daily_quota: number
    booking_quota: number
    onsite_quota: number
  }
  weekday_default_quota: {
    id: number | null
    daily_quota: number | null
    booking_quota: number | null
    onsite_quota: number | null
  }
  override_quota: {
    id: number | null
    daily_quota: number | null
    booking_quota: number | null
    onsite_quota: number | null
  }
  effective_quota: {
    daily_quota: number
    booking_quota: number
    onsite_quota: number
  }
  usage: {
    daily_used: number
    booking_used: number
    onsite_used: number
  }
  remaining: {
    daily_remaining: number | null
    booking_remaining: number | null
    onsite_remaining: number | null
  }
  effective_source: 'SERVICE_BASE' | 'WEEKDAY_DEFAULT' | 'DATE_OVERRIDE'
  has_weekday_default: boolean
  has_override: boolean
}

export async function fetchPublicBookingAvailability(params: { quota_date: string; tenantCode?: string }) {
  const response = await apiClient.get<{ data: ServiceDailyQuotaRecord[] }>('/bookings/availability', {
    params: { quota_date: params.quota_date },
    headers: params.tenantCode ? { 'X-Tenant-Code': params.tenantCode.trim().toUpperCase() } : undefined,
  })

  return response.data.data
}

export async function fetchServiceDailyQuotas(params: { quota_date: string; location_id?: number }) {
  const response = await apiClient.get<{ data: ServiceDailyQuotaRecord[] }>('/quotas/services', {
    params,
  })
  return response.data.data
}

export async function fetchServiceDailyQuotaOverrides(params?: { quota_date?: string; location_id?: number }) {
  const response = await apiClient.get<{ data: ServiceDailyQuotaRecord[] }>('/quotas/services/overrides', {
    params,
  })
  return response.data.data
}

export async function upsertServiceDailyQuota(serviceId: number, payload: {
  quota_date: string
  daily_quota?: number | null
  booking_quota?: number | null
  onsite_quota?: number | null
}) {
  const response = await apiClient.put<{ data: ServiceDailyQuotaRecord }>(`/quotas/services/${serviceId}`, payload)
  return response.data.data
}

export async function deleteServiceDailyQuotaOverride(serviceId: number, quotaDate: string) {
  await apiClient.delete(`/quotas/services/${serviceId}`, {
    params: { quota_date: quotaDate },
  })
}

export async function upsertServiceWeekdayQuotaDefault(serviceId: number, weekday: number, payload: {
  daily_quota?: number | null
  booking_quota?: number | null
  onsite_quota?: number | null
}) {
  const response = await apiClient.put<{ data: ServiceDailyQuotaRecord }>(`/quotas/services/${serviceId}/weekday/${weekday}`, payload)
  return response.data.data
}

export async function deleteServiceWeekdayQuotaDefault(serviceId: number, weekday: number) {
  await apiClient.delete(`/quotas/services/${serviceId}/weekday/${weekday}`)
}
