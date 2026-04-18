import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminQuotasPage } from './index'

const toastSuccessMock = vi.fn()
const fetchLocationsMock = vi.fn()
const fetchServiceDailyQuotasMock = vi.fn()
const fetchServiceDailyQuotaOverridesMock = vi.fn()
const upsertServiceDailyQuotaMock = vi.fn()
const deleteServiceDailyQuotaOverrideMock = vi.fn()
const upsertServiceWeekdayQuotaDefaultMock = vi.fn()
const deleteServiceWeekdayQuotaDefaultMock = vi.fn()

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
  },
}))

vi.mock('@/lib/api/locations', () => ({
  fetchLocations: () => fetchLocationsMock(),
}))

vi.mock('@/lib/api/service-daily-quotas', () => ({
  fetchServiceDailyQuotas: (params: unknown) => fetchServiceDailyQuotasMock(params),
  fetchServiceDailyQuotaOverrides: (params: unknown) => fetchServiceDailyQuotaOverridesMock(params),
  upsertServiceDailyQuota: (serviceId: number, payload: unknown) => upsertServiceDailyQuotaMock(serviceId, payload),
  deleteServiceDailyQuotaOverride: (serviceId: number, quotaDate: string) => deleteServiceDailyQuotaOverrideMock(serviceId, quotaDate),
  upsertServiceWeekdayQuotaDefault: (serviceId: number, weekday: number, payload: unknown) => upsertServiceWeekdayQuotaDefaultMock(serviceId, weekday, payload),
  deleteServiceWeekdayQuotaDefault: (serviceId: number, weekday: number) => deleteServiceWeekdayQuotaDefaultMock(serviceId, weekday),
}))

vi.mock('@/features/admin/components/location-select', () => ({
  LocationSelect: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
    <select aria-label='Scope lokasi' value={value} onChange={(event) => onChange(event.target.value)}>
      <option value='__empty__'>Semua lokasi aktif</option>
      <option value='1'>Main Hall</option>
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
      <AdminQuotasPage />
    </QueryClientProvider>
  )
}

const quotaRow = {
  service_id: 11,
  service_code: 'ADM',
  service_name: 'Administration',
  location_id: 1,
  quota_date: '2026-04-12',
  weekday: 0,
  weekday_label: 'Minggu',
  base_quota: {
    daily_quota: 100,
    booking_quota: 60,
    onsite_quota: 40,
  },
  weekday_default_quota: {
    id: 10,
    daily_quota: 80,
    booking_quota: 45,
    onsite_quota: 35,
  },
  override_quota: {
    id: 20,
    daily_quota: 90,
    booking_quota: 50,
    onsite_quota: 40,
  },
  effective_quota: {
    daily_quota: 90,
    booking_quota: 50,
    onsite_quota: 40,
  },
  usage: {
    daily_used: 10,
    booking_used: 4,
    onsite_used: 6,
  },
  remaining: {
    daily_remaining: 80,
    booking_remaining: 46,
    onsite_remaining: 34,
  },
  effective_source: 'DATE_OVERRIDE' as const,
  has_weekday_default: true,
  has_override: true,
}

describe('AdminQuotasPage', () => {
  beforeEach(() => {
    fetchLocationsMock.mockReset()
    fetchServiceDailyQuotasMock.mockReset()
    fetchServiceDailyQuotaOverridesMock.mockReset()
    upsertServiceDailyQuotaMock.mockReset()
    deleteServiceDailyQuotaOverrideMock.mockReset()
    upsertServiceWeekdayQuotaDefaultMock.mockReset()
    deleteServiceWeekdayQuotaDefaultMock.mockReset()
    toastSuccessMock.mockReset()

    fetchLocationsMock.mockResolvedValue([
      { id: 1, code: 'MAIN', name: 'Main Hall', status: 'ACTIVE' },
    ])
    fetchServiceDailyQuotasMock.mockResolvedValue([quotaRow])
    fetchServiceDailyQuotaOverridesMock.mockResolvedValue([quotaRow])
  })

  it('renders weekday summary table on daily tab', async () => {
    renderPage()

    expect(await screen.findByText('Daftar Hari')).toBeInTheDocument()
    expect(screen.getByText('Total Kuota')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Atur' }).length).toBeGreaterThan(0)
  })

  it('opens weekday modal and saves quota for a service', async () => {
    upsertServiceWeekdayQuotaDefaultMock.mockResolvedValue(quotaRow)

    renderPage()

    fireEvent.click((await screen.findAllByRole('button', { name: 'Atur' }))[0])
    fireEvent.change(await screen.findByDisplayValue('80'), { target: { value: '130' } })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))

    await waitFor(() => {
      expect(upsertServiceWeekdayQuotaDefaultMock).toHaveBeenCalledWith(11, 0, {
        daily_quota: 130,
        booking_quota: 130,
        onsite_quota: 130,
      })
    })
  })

  it('renders override list and add button', async () => {
    renderPage()

    fireEvent.click(screen.getByRole('tab', { name: 'Override Tanggal' }))

    expect(await screen.findByText('Daftar Override')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tambah Override' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
  })

  it('creates a new override from modal', async () => {
    upsertServiceDailyQuotaMock.mockResolvedValue(quotaRow)

    renderPage()

    fireEvent.click(screen.getByRole('tab', { name: 'Override Tanggal' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Tambah Override' }))
    fireEvent.change(screen.getByLabelText('Kuota'), { target: { value: '120' } })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))

    await waitFor(() => {
      expect(upsertServiceDailyQuotaMock).toHaveBeenCalledWith(11, {
        quota_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        daily_quota: 120,
        booking_quota: 120,
        onsite_quota: 120,
      })
    })
  })
})
