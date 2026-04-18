import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PublicBookingPage } from './index'

const fetchPublicBookingAvailabilityMock = vi.fn()
const createPublicBookingMock = vi.fn()

vi.mock('@/lib/api/service-daily-quotas', () => ({
  fetchPublicBookingAvailability: (params: unknown) => fetchPublicBookingAvailabilityMock(params),
}))

vi.mock('@/lib/api/bookings', () => ({
  createPublicBooking: (payload: unknown, options?: unknown) => createPublicBookingMock(payload, options),
  getDefaultBookingFormValues: () => ({
    service_id: '',
    visitor_name: '',
    visitor_phone: '',
    visitor_email: '',
    booking_date: '',
    slot_start_time: '',
    slot_end_time: '',
    notes: '',
  }),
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
      <PublicBookingPage />
    </QueryClientProvider>
  )
}

const serviceFixture = [
  {
    service_id: 11,
    service_code: 'ADM',
    service_name: 'Administration',
    location_id: 1,
    queue_mode: 'BOOKING',
    quota_date: '2099-01-01',
    weekday: 4,
    weekday_label: 'Kamis',
    base_quota: { daily_quota: 90, booking_quota: 50, onsite_quota: 0 },
    weekday_default_quota: { id: null, daily_quota: null, booking_quota: null, onsite_quota: null },
    override_quota: { id: null, daily_quota: null, booking_quota: null, onsite_quota: null },
    effective_quota: { daily_quota: 90, booking_quota: 50, onsite_quota: 0 },
    usage: { daily_used: 10, booking_used: 5, onsite_used: 0 },
    remaining: { daily_remaining: 80, booking_remaining: 45, onsite_remaining: 0 },
    effective_source: 'SERVICE_BASE',
    has_weekday_default: false,
    has_override: false,
    estimated_service_minutes: 30,
    booking_fields: [
      { key: 'visitor_phone', label: 'Nomor telepon', enabled: true, required: true },
      { key: 'visitor_email', label: 'Email', enabled: true, required: false },
      { key: 'notes', label: 'Catatan', enabled: true, required: false },
    ],
    open_time: '08:00:00',
    close_time: '16:00:00',
    closed_weekdays: [0],
    weekly_schedule: [
      { weekday: 0, label: 'Minggu', is_open: false, open_time: '08:00:00', close_time: '16:00:00' },
      { weekday: 1, label: 'Senin', is_open: true, open_time: '08:00:00', close_time: '16:00:00' },
      { weekday: 2, label: 'Selasa', is_open: true, open_time: '08:00:00', close_time: '16:00:00' },
      { weekday: 3, label: 'Rabu', is_open: true, open_time: '08:00:00', close_time: '16:00:00' },
      { weekday: 4, label: 'Kamis', is_open: true, open_time: '08:00:00', close_time: '16:00:00' },
      { weekday: 5, label: 'Jumat', is_open: true, open_time: '08:00:00', close_time: '16:00:00' },
      { weekday: 6, label: 'Sabtu', is_open: true, open_time: '08:00:00', close_time: '16:00:00' },
    ],
  },
]

describe('PublicBookingPage', () => {
  beforeEach(() => {
    fetchPublicBookingAvailabilityMock.mockReset()
    createPublicBookingMock.mockReset()
    fetchPublicBookingAvailabilityMock.mockResolvedValue(serviceFixture)
  })

  it('shows service summary and slot recommendations after a service is selected', async () => {
    renderPage()

    fireEvent.change(screen.getByLabelText('Tanggal kunjungan'), { target: { value: '2099-01-01' } })
    expect(await screen.findByText('Administration')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Administration/i }))

    expect(await screen.findByText('Ringkasan layanan')).toBeInTheDocument()
    expect(screen.getByText(/Waktu terpilih:/)).toBeInTheDocument()
    expect(screen.getAllByText('Layanan: Administration').length).toBeGreaterThan(0)
    expect(screen.getByText('Kuota booking: 50')).toBeInTheDocument()
    expect(screen.getByText('Sisa booking: 45')).toBeInTheDocument()
    expect(screen.getAllByText('Hari tutup: Minggu').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: '08:00 - 08:30' })).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByLabelText('Jam selesai')).not.toHaveValue('')
    })
  })

  it('submits the booking form and renders the returned booking result', async () => {
    createPublicBookingMock.mockResolvedValue({
      id: 90,
      service_id: 11,
      booking_code: 'BK-0001',
      booking_date: '2099-01-01',
      slot_start_at: '2099-01-01T09:00:00',
      slot_end_at: '2099-01-01T09:30:00',
      service: { id: 11, code: 'ADM', name: 'Administration' },
    })

    renderPage()

    fireEvent.change(screen.getByLabelText('Tanggal kunjungan'), { target: { value: '2099-01-01' } })
    expect(await screen.findByText('Administration')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Administration/i }))
    fireEvent.change(screen.getByLabelText('Nama'), { target: { value: 'Budi Santoso' } })
    fireEvent.change(screen.getByLabelText('Nomor telepon'), { target: { value: '08123456789' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'budi@example.com' } })
    fireEvent.change(screen.getByLabelText('Jam mulai'), { target: { value: '09:00' } })
    fireEvent.change(screen.getByLabelText('Catatan'), { target: { value: 'Datang 10 menit lebih awal' } })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan booking' }))

    await waitFor(() => {
      expect(createPublicBookingMock).toHaveBeenCalledWith({
        service_id: '11',
        visitor_name: 'Budi Santoso',
        visitor_phone: '08123456789',
        visitor_email: 'budi@example.com',
        booking_date: '2099-01-01',
        slot_start_time: '09:00',
        slot_end_time: '09:30',
        notes: 'Datang 10 menit lebih awal',
      }, undefined)
    })

    expect(await screen.findByText('Booking berhasil')).toBeInTheDocument()
    expect(screen.getByText('BK-0001')).toBeInTheDocument()
    expect(screen.getByText('Tanggal: 2099-01-01')).toBeInTheDocument()
    expect(screen.getAllByText('Layanan: Administration').length).toBeGreaterThan(0)
  })
})
