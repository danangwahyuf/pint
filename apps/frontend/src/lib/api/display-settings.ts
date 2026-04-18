import { apiClient } from './client'

export type DisplaySettings = {
  location_id: number | null
  scope: 'tenant' | 'location'
  announcement_template: string
  audio_enabled: boolean
}

export async function fetchDisplaySettings(locationId?: number | null) {
  const response = await apiClient.get<{ data: DisplaySettings }>('/display/settings', {
    params: locationId ? { location_id: locationId } : undefined,
  })
  return response.data.data
}

export async function updateDisplaySettings(payload: {
  location_id?: number | null
  announcement_template: string
  audio_enabled: boolean
}) {
  const response = await apiClient.put<{ data: DisplaySettings }>('/display/settings', {
    location_id: payload.location_id ?? null,
    announcement_template: payload.announcement_template,
    audio_enabled: payload.audio_enabled,
  })
  return response.data.data
}
