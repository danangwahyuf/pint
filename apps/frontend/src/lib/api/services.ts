import { apiClient } from './client'

export type ServiceRecord = {
  id: number
  tenant_id: number
  location_id: number | null
  code: string
  name: string
  queue_mode: string
  status: string
  queue_prefix: string | null
  queue_number_padding: number | null
  daily_quota: number | null
  booking_quota: number | null
  onsite_quota: number | null
  estimated_service_minutes: number | null
  open_time: string | null
  close_time: string | null
  closed_weekdays: number[]
  weekly_schedule: ServiceScheduleDay[]
  booking_fields: BookingFieldConfig[]
  created_at: string | null
  updated_at: string | null
}

export type BookingFieldConfig = {
  key: 'visitor_phone' | 'visitor_email' | 'notes'
  label: string
  enabled: boolean
  required: boolean
}

export type ServiceScheduleDay = {
  weekday: number
  label: string
  is_open: boolean
  open_time: string
  close_time: string
}

export type ServiceFormValues = {
  location_id: string
  code: string
  name: string
  queue_mode: string
  status: string
  queue_prefix: string
  queue_number_padding: string
  daily_quota: string
  booking_quota: string
  onsite_quota: string
  estimated_service_minutes: string
  weekly_schedule: ServiceScheduleDayFormValue[]
  booking_fields: BookingFieldConfig[]
}

export type ServiceScheduleDayFormValue = {
  weekday: string
  label: string
  is_open: boolean
  open_time: string
  close_time: string
}

export const serviceQueueModes = ['ONSITE', 'BOOKING', 'HYBRID'] as const
export const serviceStatuses = ['ACTIVE', 'INACTIVE'] as const
export const serviceWeekdayOptions = [
  { value: '0', label: 'Minggu' },
  { value: '1', label: 'Senin' },
  { value: '2', label: 'Selasa' },
  { value: '3', label: 'Rabu' },
  { value: '4', label: 'Kamis' },
  { value: '5', label: 'Jumat' },
  { value: '6', label: 'Sabtu' },
] as const

export async function fetchServices(options?: { tenantCode?: string }) {
  const response = await apiClient.get<{ data: ServiceRecord[] }>('/services', {
    headers: buildTenantHeaders(options),
  })
  return response.data.data
}

export async function createService(payload: ServiceFormValues) {
  const response = await apiClient.post<{ data: ServiceRecord }>('/services', mapServicePayload(payload))
  return response.data.data
}

export async function updateService(serviceId: number, payload: ServiceFormValues) {
  const response = await apiClient.put<{ data: ServiceRecord }>(`/services/${serviceId}`, mapServicePayload(payload))
  return response.data.data
}

export async function deleteService(serviceId: number) {
  await apiClient.delete(`/services/${serviceId}`)
}

export function getDefaultServiceFormValues(): ServiceFormValues {
  return {
    location_id: '',
    code: '',
    name: '',
    queue_mode: 'ONSITE',
    status: 'ACTIVE',
    queue_prefix: '',
    queue_number_padding: '3',
    daily_quota: '0',
    booking_quota: '0',
    onsite_quota: '0',
    estimated_service_minutes: '10',
    weekly_schedule: getDefaultWeeklySchedule(),
    booking_fields: getDefaultBookingFields(),
  }
}

export function mapServiceToFormValues(service: ServiceRecord): ServiceFormValues {
  return {
    location_id: service.location_id == null ? '' : String(service.location_id),
    code: service.code,
    name: service.name,
    queue_mode: service.queue_mode,
    status: service.status,
    queue_prefix: service.queue_prefix ?? '',
    queue_number_padding: service.queue_number_padding == null ? '' : String(service.queue_number_padding),
    daily_quota: service.daily_quota == null ? '' : String(service.daily_quota),
    booking_quota: service.booking_quota == null ? '' : String(service.booking_quota),
    onsite_quota: service.onsite_quota == null ? '' : String(service.onsite_quota),
    estimated_service_minutes: service.estimated_service_minutes == null ? '' : String(service.estimated_service_minutes),
    weekly_schedule: mapWeeklyScheduleToFormValues(service),
    booking_fields: mapBookingFieldsToFormValues(service),
  }
}

function mapServicePayload(payload: ServiceFormValues) {
  return {
    location_id: Number(payload.location_id),
    code: payload.code.trim().toUpperCase(),
    name: payload.name.trim(),
    queue_mode: payload.queue_mode,
    status: payload.status,
    queue_prefix: payload.queue_prefix.trim().toUpperCase(),
    queue_number_padding: Number(payload.queue_number_padding),
    daily_quota: Number(payload.daily_quota || 0),
    booking_quota: Number(payload.booking_quota || 0),
    onsite_quota: Number(payload.onsite_quota || 0),
    estimated_service_minutes: payload.estimated_service_minutes.trim() === '' ? null : Number(payload.estimated_service_minutes),
    weekly_schedule: payload.weekly_schedule.map((day) => ({
      weekday: Number(day.weekday),
      is_open: day.is_open,
      open_time: day.open_time,
      close_time: day.close_time,
    })),
    booking_fields: payload.booking_fields.map((field) => ({
      key: field.key,
      label: field.label,
      enabled: field.enabled,
      required: field.enabled ? field.required : false,
    })),
  }
}

function formatServiceTime(value: string | null, fallback: string) {
  if (!value) return fallback
  return value.slice(0, 5)
}

function getDefaultWeeklySchedule(): ServiceScheduleDayFormValue[] {
  return serviceWeekdayOptions.map((weekday) => ({
    weekday: weekday.value,
    label: weekday.label,
    is_open: weekday.value !== '0',
    open_time: '08:00',
    close_time: '16:00',
  }))
}

function mapWeeklyScheduleToFormValues(service: ServiceRecord): ServiceScheduleDayFormValue[] {
  const fallbackOpenTime = formatServiceTime(service.open_time, '08:00')
  const fallbackCloseTime = formatServiceTime(service.close_time, '16:00')
  const legacyClosedWeekdays = new Set((service.closed_weekdays ?? []).map(String))
  const daysByWeekday = new Map((service.weekly_schedule ?? []).map((day) => [String(day.weekday), day]))

  return serviceWeekdayOptions.map((weekday) => {
    const configured = daysByWeekday.get(weekday.value)

    return {
      weekday: weekday.value,
      label: weekday.label,
      is_open: configured?.is_open ?? !legacyClosedWeekdays.has(weekday.value),
      open_time: formatServiceTime(configured?.open_time ?? service.open_time, fallbackOpenTime),
      close_time: formatServiceTime(configured?.close_time ?? service.close_time, fallbackCloseTime),
    }
  })
}

function getDefaultBookingFields(): BookingFieldConfig[] {
  return [
    { key: 'visitor_phone', label: 'Nomor telepon', enabled: true, required: true },
    { key: 'visitor_email', label: 'Email', enabled: true, required: false },
    { key: 'notes', label: 'Catatan', enabled: true, required: false },
  ]
}

function mapBookingFieldsToFormValues(service: ServiceRecord): BookingFieldConfig[] {
  const configured = new Map((service.booking_fields ?? []).map((field) => [field.key, field]))

  return getDefaultBookingFields().map((field) => {
    const override = configured.get(field.key)

    return {
      key: field.key,
      label: override?.label ?? field.label,
      enabled: override?.enabled ?? field.enabled,
      required: override?.required ?? field.required,
    }
  })
}

function buildTenantHeaders(options?: { tenantCode?: string }) {
  if (!options?.tenantCode) {
    return undefined
  }

  return {
    'X-Tenant-Code': options.tenantCode.trim().toUpperCase(),
  }
}
