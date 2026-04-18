import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PublicCheckInPage } from './check-in'

const lookupBookingByCodeMock = vi.fn()
const checkInBookingMock = vi.fn()

vi.mock('@/lib/api/bookings', () => ({
  lookupBookingByCode: (bookingCode: string) => lookupBookingByCodeMock(bookingCode),
  checkInBooking: (bookingId: number, payload?: unknown) => checkInBookingMock(bookingId, payload),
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
      <PublicCheckInPage />
    </QueryClientProvider>
  )
}

const bookingFixture = {
  id: 55,
  tenant_id: 1,
  location_id: 1,
  service_id: 11,
  booking_code: 'BK-0001',
  visitor_name: 'Budi Santoso',
  visitor_phone: '08123456789',
  visitor_email: 'budi@example.com',
  booking_date: '2099-01-01',
  slot_start_at: '2099-01-01T09:00:00',
  slot_end_at: '2099-01-01T09:30:00',
  status: 'BOOKED',
  checked_in_at: null,
  cancelled_at: null,
  notes: null,
  service: { id: 11, code: 'ADM', name: 'Administration' },
  location: { id: 1, code: 'MAIN', name: 'Main Hall' },
  queue_ticket: null,
  created_at: '2098-12-31T10:00:00',
  updated_at: '2098-12-31T10:00:00',
}

describe('PublicCheckInPage', () => {
  beforeEach(() => {
    lookupBookingByCodeMock.mockReset()
    checkInBookingMock.mockReset()
  })

  it('looks up a booking and renders its details', async () => {
    lookupBookingByCodeMock.mockResolvedValue(bookingFixture)

    renderPage()

    fireEvent.change(screen.getByPlaceholderText('Masukkan kode reservasi'), { target: { value: 'bk-0001' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cari' }))

    await waitFor(() => {
      expect(lookupBookingByCodeMock).toHaveBeenCalledWith('BK-0001')
    })

    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument()
    expect(screen.getByText('Kode reservasi: BK-0001')).toBeInTheDocument()
    expect(screen.getByText('Layanan: Administration')).toBeInTheDocument()
    expect(screen.getByText('Lokasi: Main Hall')).toBeInTheDocument()
    expect(screen.getByText('Reservasi valid dan siap diproses.')).toBeInTheDocument()
  })

  it('checks in a booked visitor and shows the returned queue code', async () => {
    lookupBookingByCodeMock.mockResolvedValue(bookingFixture)
    checkInBookingMock.mockResolvedValue({ queue_code: 'A-001', status: 'CHECKED_IN' })

    renderPage()

    fireEvent.change(screen.getByPlaceholderText('Masukkan kode reservasi'), { target: { value: 'BK-0001' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cari' }))
    await screen.findByText('Budi Santoso')

    fireEvent.change(screen.getByPlaceholderText('Catatan tambahan bila diperlukan'), { target: { value: 'Sudah hadir di lobi' } })
    fireEvent.click(screen.getByRole('button', { name: 'Validasi dan check-in' }))

    await waitFor(() => {
      expect(checkInBookingMock).toHaveBeenCalledWith(55, { notes: 'Sudah hadir di lobi' })
    })

    expect(await screen.findByText('Check-in berhasil')).toBeInTheDocument()
    expect(screen.getByText('A-001')).toBeInTheDocument()
    expect(screen.getByText('Reservasi ini sudah memiliki nomor antrean A-001.')).toBeInTheDocument()
    expect(screen.getByText('CHECKED_IN')).toBeInTheDocument()
  })
})
