import { apiClient } from './client'

export type TenantRecord = {
  id: number
  code: string
  name: string
  status: string
  timezone: string
  contact_email: string | null
  contact_phone: string | null
  settings: Record<string, unknown>
  created_at: string | null
  updated_at: string | null
}

export type TenantFormValues = {
  code: string
  name: string
  status: string
  timezone: string
  contact_email: string
  contact_phone: string
}

export const tenantStatuses = ['ACTIVE', 'INACTIVE'] as const

export async function fetchTenants() {
  const response = await apiClient.get<{ data: TenantRecord[] }>('/tenants')
  return response.data.data
}

export async function createTenant(payload: TenantFormValues) {
  const response = await apiClient.post<{ data: TenantRecord }>('/tenants', mapTenantPayload(payload))
  return response.data.data
}

export async function updateTenant(tenantId: number, payload: TenantFormValues) {
  const response = await apiClient.put<{ data: TenantRecord }>(`/tenants/${tenantId}`, mapTenantPayload(payload))
  return response.data.data
}

export async function deleteTenant(tenantId: number) {
  await apiClient.delete(`/tenants/${tenantId}`)
}

export function getTenantPublicBookingUrl(tenantCode: string) {
  const normalizedCode = tenantCode.trim().toUpperCase()
  return `/public/booking?tenant=${encodeURIComponent(normalizedCode)}`
}

export function getTenantPublicCheckInUrl(tenantCode: string) {
  const normalizedCode = tenantCode.trim().toUpperCase()
  return `/public/check-in?tenant=${encodeURIComponent(normalizedCode)}`
}

export function getDefaultTenantFormValues(): TenantFormValues {
  return {
    code: '',
    name: '',
    status: 'ACTIVE',
    timezone: 'Asia/Jakarta',
    contact_email: '',
    contact_phone: '',
  }
}

export function mapTenantToFormValues(tenant: TenantRecord): TenantFormValues {
  return {
    code: tenant.code,
    name: tenant.name,
    status: tenant.status,
    timezone: tenant.timezone,
    contact_email: tenant.contact_email ?? '',
    contact_phone: tenant.contact_phone ?? '',
  }
}

function mapTenantPayload(payload: TenantFormValues) {
  return {
    code: payload.code.trim().toUpperCase(),
    name: payload.name.trim(),
    status: payload.status,
    timezone: payload.timezone.trim(),
    contact_email: payload.contact_email.trim() === '' ? null : payload.contact_email.trim(),
    contact_phone: payload.contact_phone.trim() === '' ? null : payload.contact_phone.trim(),
  }
}
