import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DisplayMonitorPage } from './index'
import { useSessionStore } from '@/stores/session-store'

const toastSuccessMock = vi.fn()
const fetchLocationsMock = vi.fn()
const fetchDisplaySettingsMock = vi.fn()
const updateDisplaySettingsMock = vi.fn()
const fetchQueueTicketsMock = vi.fn()
const useQueueFeedMock = vi.fn()

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
  },
}))

vi.mock('@/lib/api/locations', () => ({
  fetchLocations: () => fetchLocationsMock(),
}))

vi.mock('@/lib/api/display-settings', () => ({
  fetchDisplaySettings: (locationId?: number | null) => fetchDisplaySettingsMock(locationId),
  updateDisplaySettings: (payload: unknown) => updateDisplaySettingsMock(payload),
}))

vi.mock('@/lib/api/queue', () => ({
  fetchQueueTickets: (params: unknown) => fetchQueueTicketsMock(params),
}))

vi.mock('@/hooks/use-queue-feed', () => ({
  useQueueFeed: () => useQueueFeedMock(),
}))

vi.mock('@/features/admin/components/location-select', () => ({
  LocationSelect: ({ value, onChange, allowEmpty = false, emptyLabel = 'Semua lokasi' }: { value: string; onChange: (value: string) => void; allowEmpty?: boolean; emptyLabel?: string }) => (
    <select aria-label='Location scope' value={value} onChange={(event) => onChange(event.target.value)}>
      {allowEmpty ? <option value='__empty__'>{emptyLabel}</option> : null}
      <option value='1'>Main Hall</option>
      <option value='2'>Secondary Hall</option>
    </select>
  ),
}))

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <DisplayMonitorPage />
    </QueryClientProvider>
  )
}

const queueFixture = [
  {
    id: 91,
    tenant_id: 1,
    location_id: 1,
    service_id: 11,
    booking_id: null,
    current_counter_id: 21,
    queue_code: 'A-001',
    queue_number: 1,
    queue_date: '2099-01-01',
    channel: 'KIOSK',
    status: 'CALLED',
    visitor_name: 'Budi Santoso',
    visitor_phone: null,
    service: { id: 11, code: 'ADM', name: 'Administration' },
    counter: { id: 21, code: 'A', name: 'Counter A' },
    booked_at: null,
    checked_in_at: null,
    waiting_at: null,
    called_at: '2099-01-01T09:00:00',
    serving_started_at: null,
    completed_at: null,
    skipped_at: null,
    cancelled_at: null,
    notes: null,
    created_at: null,
    updated_at: '2099-01-01T09:00:00',
  },
]

describe('DisplayMonitorPage', () => {
  beforeEach(() => {
    toastSuccessMock.mockReset()
    fetchLocationsMock.mockReset()
    fetchDisplaySettingsMock.mockReset()
    updateDisplaySettingsMock.mockReset()
    fetchQueueTicketsMock.mockReset()
    useQueueFeedMock.mockReset()
    window.localStorage.clear()
    useSessionStore.setState({
      isAuthenticated: true,
      role: 'tenant_admin',
      accessToken: 'token',
      tenantCode: 'DEMO-CITY',
      tenantId: 1,
      tenantName: 'Demo City',
      userEmail: 'admin@demo.test',
      userId: 1,
      userName: 'Admin Demo',
    })

    fetchLocationsMock.mockResolvedValue([
      { id: 1, code: 'MAIN', name: 'Main Hall', status: 'ACTIVE' },
      { id: 2, code: 'SEC', name: 'Secondary Hall', status: 'ACTIVE' },
    ])
    fetchDisplaySettingsMock.mockResolvedValue({
      id: 5,
      location_id: null,
      scope: 'tenant',
      audio_enabled: true,
      announcement_template: 'Nomor antrean {queue_code}, silakan menuju {counter_name}.',
      screen_title: 'Layar Panggilan',
      screen_subtitle: 'Pantau antrean yang sedang dipanggil secara realtime.',
      template: 'CLASSIC',
      logo_image_url: '',
      banner_image_url: '',
      background_image_url: '',
      primary_color: '#0F172A',
      accent_color: '#22C55E',
      footer_text: '',
      show_clock: true,
      show_recent_calls: true,
      show_status_panel: true,
    })
    fetchQueueTicketsMock.mockResolvedValue(queueFixture)
    useQueueFeedMock.mockReturnValue({
      driver: 'mock',
      isConnected: false,
      events: [],
    })
  })

  it('renders the active call and can play a test announcement locally', async () => {
    renderPage()

    expect((await screen.findAllByText('A-001')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Counter A').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Kontrol layar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Uji suara' }))

    await waitFor(() => {
      expect(screen.queryByText('Belum ada pengumuman yang diputar pada sesi ini.')).not.toBeInTheDocument()
    })
  })

  it('saves display settings for the selected location', async () => {
    updateDisplaySettingsMock.mockResolvedValue({
      id: 6,
      location_id: 2,
      scope: 'location',
      audio_enabled: false,
      announcement_template: 'Custom template {queue_code}',
      screen_title: 'Layar Panggilan',
      screen_subtitle: 'Pantau antrean yang sedang dipanggil secara realtime.',
      template: 'CLASSIC',
      logo_image_url: '',
      banner_image_url: '',
      background_image_url: '',
      primary_color: '#0F172A',
      accent_color: '#22C55E',
      footer_text: '',
      show_clock: true,
      show_recent_calls: true,
      show_status_panel: true,
    })

    renderPage()

    expect((await screen.findAllByText('A-001')).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'Kontrol layar' }))
    fireEvent.change(screen.getByLabelText('Location scope'), { target: { value: '2' } })
    fireEvent.change(screen.getByPlaceholderText('Nomor antrean {queue_code}{service_suffix}, silakan menuju {counter_name}.'), {
      target: { value: 'Custom template {queue_code}' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Aktif|Nonaktif/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))

    await waitFor(() => {
      expect(updateDisplaySettingsMock).toHaveBeenCalledWith({
        location_id: 2,
        announcement_template: 'Custom template {queue_code}',
        screen_title: 'Layar Panggilan',
        screen_subtitle: 'Pantau antrean yang sedang dipanggil secara realtime.',
        template: 'CLASSIC',
        logo_image_url: '',
        banner_image_url: '',
        background_image_url: '',
        primary_color: '#0F172A',
        accent_color: '#22C55E',
        footer_text: '',
        show_clock: true,
        show_recent_calls: true,
        show_status_panel: true,
        audio_enabled: false,
      })
    })

    expect(window.localStorage.getItem('display-monitor-location')).toBe('2')
    expect(toastSuccessMock).toHaveBeenCalled()
  })
})
