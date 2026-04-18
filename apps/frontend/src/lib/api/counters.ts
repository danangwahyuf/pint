import { apiClient } from './client'

export type CounterRecord = {
  id: number
  tenant_id: number
  location_id: number | null
  current_user_id: number | null
  code: string
  name: string
  status: string
  is_active_for_calling: boolean
  service_ids: number[]
  services: Array<{
    id: number
    location_id: number | null
    code: string
    name: string
    status: string
  }>
  created_at: string | null
  updated_at: string | null
}

export type CounterFormValues = {
  location_id: string
  current_user_id: string
  code: string
  name: string
  status: string
  is_active_for_calling: boolean
  service_ids: string[]
}

export const counterStatuses = ['ACTIVE', 'INACTIVE'] as const

export async function fetchCounters() {
  const response = await apiClient.get<{ data: CounterRecord[] }>('/counters')
  return response.data.data
}

export async function createCounter(payload: CounterFormValues) {
  const response = await apiClient.post<{ data: CounterRecord }>('/counters', mapCounterPayload(payload))
  return response.data.data
}

export async function updateCounter(counterId: number, payload: CounterFormValues) {
  const response = await apiClient.put<{ data: CounterRecord }>(`/counters/${counterId}`, mapCounterPayload(payload))
  return response.data.data
}

export async function deleteCounter(counterId: number) {
  await apiClient.delete(`/counters/${counterId}`)
}

export function getDefaultCounterFormValues(): CounterFormValues {
  return {
    location_id: '',
    current_user_id: '',
    code: '',
    name: '',
    status: 'ACTIVE',
    is_active_for_calling: true,
    service_ids: [],
  }
}

export function mapCounterToFormValues(counter: CounterRecord): CounterFormValues {
  return {
    location_id: counter.location_id == null ? '' : String(counter.location_id),
    current_user_id: counter.current_user_id == null ? '' : String(counter.current_user_id),
    code: counter.code,
    name: counter.name,
    status: counter.status,
    is_active_for_calling: counter.is_active_for_calling,
    service_ids: (counter.service_ids ?? []).map(String),
  }
}

function mapCounterPayload(payload: CounterFormValues) {
  return {
    location_id: Number(payload.location_id),
    current_user_id: payload.current_user_id.trim() === '' ? null : Number(payload.current_user_id),
    code: payload.code.trim().toUpperCase(),
    name: payload.name.trim(),
    status: payload.status,
    is_active_for_calling: payload.is_active_for_calling,
    service_ids: payload.service_ids.map(Number),
  }
}
