import { apiClient } from './client'

export type DisplaySettings = {
  location_id: number | null
  scope: 'tenant' | 'location'
  announcement_template: string
  audio_enabled: boolean
  screen_title: string
  screen_subtitle: string
  template: 'CLASSIC' | 'FOCUS' | 'FORMAL' | 'BROADCAST'
  logo_image_url: string
  banner_image_url: string
  background_image_url: string
  primary_color: string
  accent_color: string
  footer_text: string
  show_clock: boolean
  show_recent_calls: boolean
  show_status_panel: boolean
  show_powered_by: boolean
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
  screen_title: string
  screen_subtitle?: string
  template?: 'CLASSIC' | 'FOCUS' | 'FORMAL' | 'BROADCAST'
  logo_image_url?: string
  banner_image_url?: string
  background_image_url?: string
  primary_color: string
  accent_color: string
  footer_text?: string
  show_clock: boolean
  show_recent_calls: boolean
  show_status_panel: boolean
  show_powered_by: boolean
}) {
  const response = await apiClient.put<{ data: DisplaySettings }>('/display/settings', {
    location_id: payload.location_id ?? null,
    announcement_template: payload.announcement_template,
    audio_enabled: payload.audio_enabled,
    screen_title: payload.screen_title,
    screen_subtitle: payload.screen_subtitle ?? '',
    template: payload.template ?? 'CLASSIC',
    logo_image_url: payload.logo_image_url ?? '',
    banner_image_url: payload.banner_image_url ?? '',
    background_image_url: payload.background_image_url ?? '',
    primary_color: payload.primary_color,
    accent_color: payload.accent_color,
    footer_text: payload.footer_text ?? '',
    show_clock: payload.show_clock,
    show_recent_calls: payload.show_recent_calls,
    show_status_panel: payload.show_status_panel,
    show_powered_by: payload.show_powered_by,
  })
  return response.data.data
}

export async function uploadDisplayAsset(assetType: 'logo' | 'banner' | 'background', file: File) {
  const formData = new FormData()
  formData.append('asset_type', assetType)
  formData.append('file', file)

  const response = await apiClient.post<{ data: { asset_type: string; asset_url: string; settings: DisplaySettings } }>('/display/assets', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })

  return response.data.data
}
