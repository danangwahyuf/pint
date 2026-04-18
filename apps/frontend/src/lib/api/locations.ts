import { apiClient } from './client'

export type LocationRecord = {
  id: number
  tenant_id: number
  code: string
  name: string
  status: string
  timezone: string
  address: string | null
  contact_phone: string | null
  created_at: string | null
  updated_at: string | null
}

export type LocationFormValues = {
  code: string
  name: string
  status: string
  timezone: string
  address: string
  contact_phone: string
}

export const locationStatuses = ['ACTIVE', 'INACTIVE'] as const

export async function fetchLocations() {
  const response = await apiClient.get<{ data: LocationRecord[] }>('/locations')
  return response.data.data
}

export async function createLocation(payload: LocationFormValues) {
  const response = await apiClient.post<{ data: LocationRecord }>('/locations', mapLocationPayload(payload))
  return response.data.data
}

export async function updateLocation(locationId: number, payload: LocationFormValues) {
  const response = await apiClient.put<{ data: LocationRecord }>(`/locations/${locationId}`, mapLocationPayload(payload))
  return response.data.data
}

export async function deleteLocation(locationId: number) {
  await apiClient.delete(`/locations/${locationId}`)
}

export function getDefaultLocationFormValues(): LocationFormValues {
  return {
    code: '',
    name: '',
    status: 'ACTIVE',
    timezone: 'Asia/Jakarta',
    address: '',
    contact_phone: '',
  }
}

export function mapLocationToFormValues(location: LocationRecord): LocationFormValues {
  return {
    code: location.code,
    name: location.name,
    status: location.status,
    timezone: location.timezone,
    address: location.address ?? '',
    contact_phone: location.contact_phone ?? '',
  }
}

function mapLocationPayload(payload: LocationFormValues) {
  return {
    code: payload.code.trim().toUpperCase(),
    name: payload.name.trim(),
    status: payload.status,
    timezone: payload.timezone.trim(),
    address: payload.address.trim() === '' ? null : payload.address.trim(),
    contact_phone: payload.contact_phone.trim() === '' ? null : payload.contact_phone.trim(),
  }
}