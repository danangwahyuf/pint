import { apiClient } from './client'

export type PublicSiteTemplate = 'MINIMAL' | 'BANNER' | 'INFORMATION' | 'FORMAL'

export type PublicSiteSettings = {
  tenant_id: number
  tenant_code: string
  tenant_name: string
  template: PublicSiteTemplate
  title: string | null
  subtitle: string | null
  banner_image_url: string | null
  logo_image_url: string | null
  primary_color: string
  accent_color: string
  announcement: string | null
  requirements: string | null
  contact_label: string | null
  contact_phone: string | null
  address: string | null
  operational_info: string | null
  show_powered_by: boolean
}

export type PublicSiteAssetUploadResult = {
  asset_type: 'banner' | 'logo'
  asset_url: string
  settings: PublicSiteSettings
}

export type PublicSiteSettingsFormValues = {
  template: PublicSiteTemplate
  title: string
  subtitle: string
  banner_image_url: string
  logo_image_url: string
  primary_color: string
  accent_color: string
  announcement: string
  requirements: string
  contact_label: string
  contact_phone: string
  address: string
  operational_info: string
  show_powered_by: boolean
}

export const publicSiteTemplates: Array<{ value: PublicSiteTemplate; label: string; description: string }> = [
  { value: 'MINIMAL', label: 'Minimal', description: 'Tampilan ringan dengan fokus pada form booking.' },
  { value: 'BANNER', label: 'Banner', description: 'Menampilkan hero/banner di atas alur booking.' },
  { value: 'INFORMATION', label: 'Informasi', description: 'Memadukan hero ringkas dengan blok informasi tenant.' },
  { value: 'FORMAL', label: 'Formal', description: 'Tampilan resmi dan tenang untuk instansi atau layanan pemerintahan.' },
]

export async function fetchPublicSiteSettings(tenantCode?: string | null) {
  const response = await apiClient.get<{ data: PublicSiteSettings }>('/public-site/settings', {
    headers: tenantCode ? { 'X-Tenant-Code': tenantCode } : undefined,
  })

  return response.data.data
}

export async function updatePublicSiteSettings(payload: PublicSiteSettingsFormValues) {
  const response = await apiClient.put<{ data: PublicSiteSettings }>('/public-site/settings', mapPublicSiteSettingsPayload(payload))
  return response.data.data
}

export async function uploadPublicSiteAsset(assetType: 'banner' | 'logo', file: File) {
  const formData = new FormData()
  formData.append('asset_type', assetType)
  formData.append('file', file)

  const response = await apiClient.post<{ data: PublicSiteAssetUploadResult }>('/public-site/assets', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })

  return response.data.data
}

export function getDefaultPublicSiteSettingsFormValues(): PublicSiteSettingsFormValues {
  return {
    template: 'MINIMAL',
    title: '',
    subtitle: '',
    banner_image_url: '',
    logo_image_url: '',
    primary_color: '#2563EB',
    accent_color: '#0EA5E9',
    announcement: '',
    requirements: '',
    contact_label: 'Kontak',
    contact_phone: '',
    address: '',
    operational_info: '',
    show_powered_by: true,
  }
}

export function mapPublicSiteSettingsToFormValues(settings: PublicSiteSettings): PublicSiteSettingsFormValues {
  return {
    template: settings.template,
    title: settings.title ?? '',
    subtitle: settings.subtitle ?? '',
    banner_image_url: settings.banner_image_url ?? '',
    logo_image_url: settings.logo_image_url ?? '',
    primary_color: settings.primary_color,
    accent_color: settings.accent_color,
    announcement: settings.announcement ?? '',
    requirements: settings.requirements ?? '',
    contact_label: settings.contact_label ?? 'Kontak',
    contact_phone: settings.contact_phone ?? '',
    address: settings.address ?? '',
    operational_info: settings.operational_info ?? '',
    show_powered_by: settings.show_powered_by,
  }
}

function mapPublicSiteSettingsPayload(payload: PublicSiteSettingsFormValues) {
  return {
    template: payload.template,
    title: nullableTrim(payload.title),
    subtitle: nullableTrim(payload.subtitle),
    banner_image_url: nullableTrim(payload.banner_image_url),
    logo_image_url: nullableTrim(payload.logo_image_url),
    primary_color: payload.primary_color.trim().toUpperCase(),
    accent_color: payload.accent_color.trim().toUpperCase(),
    announcement: nullableTrim(payload.announcement),
    requirements: nullableTrim(payload.requirements),
    contact_label: nullableTrim(payload.contact_label),
    contact_phone: nullableTrim(payload.contact_phone),
    address: nullableTrim(payload.address),
    operational_info: nullableTrim(payload.operational_info),
    show_powered_by: payload.show_powered_by,
  }
}

function nullableTrim(value: string) {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}
