import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminServicesPage } from './index'

const toastSuccessMock = vi.fn()
const fetchServicesMock = vi.fn()
const createServiceMock = vi.fn()
const updateServiceMock = vi.fn()
const deleteServiceMock = vi.fn()
const defaultWeeklySchedule = [
  { weekday: '0', label: 'Minggu', is_open: false, open_time: '08:00', close_time: '16:00' },
  { weekday: '1', label: 'Senin', is_open: true, open_time: '08:00', close_time: '16:00' },
  { weekday: '2', label: 'Selasa', is_open: true, open_time: '08:00', close_time: '16:00' },
  { weekday: '3', label: 'Rabu', is_open: true, open_time: '08:00', close_time: '16:00' },
  { weekday: '4', label: 'Kamis', is_open: true, open_time: '08:00', close_time: '16:00' },
  { weekday: '5', label: 'Jumat', is_open: true, open_time: '08:00', close_time: '16:00' },
  { weekday: '6', label: 'Sabtu', is_open: true, open_time: '08:00', close_time: '16:00' },
]
const defaultBookingFields = [
  { key: 'visitor_phone', label: 'Nomor telepon', enabled: true, required: true },
  { key: 'visitor_email', label: 'Email', enabled: true, required: false },
  { key: 'notes', label: 'Catatan', enabled: true, required: false },
]

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
  },
}))

vi.mock('@/lib/api/services', () => ({
  fetchServices: () => fetchServicesMock(),
  createService: (payload: unknown) => createServiceMock(payload),
  updateService: (serviceId: number, payload: unknown) => updateServiceMock(serviceId, payload),
  deleteService: (serviceId: number) => deleteServiceMock(serviceId),
  getDefaultServiceFormValues: () => ({
    location_id: '',
    code: '',
    name: '',
    queue_mode: 'ONSITE',
    status: 'ACTIVE',
    queue_prefix: '',
    queue_number_padding: '3',
    daily_quota: '0',
    booking_quota: '0',
    onsite_quota: '0',
    estimated_service_minutes: '10',
    weekly_schedule: defaultWeeklySchedule,
    booking_fields: defaultBookingFields,
  }),
  mapServiceToFormValues: (service: any) => ({
    location_id: String(service.location_id ?? ''),
    code: service.code,
    name: service.name,
    queue_mode: service.queue_mode,
    status: service.status,
    queue_prefix: service.queue_prefix ?? '',
    queue_number_padding: String(service.queue_number_padding ?? ''),
    daily_quota: String(service.daily_quota ?? ''),
    booking_quota: String(service.booking_quota ?? ''),
    onsite_quota: String(service.onsite_quota ?? ''),
    estimated_service_minutes: String(service.estimated_service_minutes ?? ''),
    weekly_schedule: service.weekly_schedule?.map((day: any) => ({
      weekday: String(day.weekday),
      label: day.label,
      is_open: day.is_open,
      open_time: day.open_time?.slice(0, 5) ?? '08:00',
      close_time: day.close_time?.slice(0, 5) ?? '16:00',
    })) ?? defaultWeeklySchedule,
    booking_fields: service.booking_fields ?? defaultBookingFields,
  }),
  serviceQueueModes: ['ONSITE', 'BOOKING', 'HYBRID'],
  serviceStatuses: ['ACTIVE', 'INACTIVE'],
  serviceWeekdayOptions: [
    { value: '1', label: 'Senin' },
    { value: '2', label: 'Selasa' },
    { value: '3', label: 'Rabu' },
    { value: '4', label: 'Kamis' },
    { value: '5', label: 'Jumat' },
    { value: '6', label: 'Sabtu' },
    { value: '0', label: 'Minggu' },
  ],
}))

vi.mock('@/features/admin/components/location-select', () => ({
  LocationSelect: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
    <select aria-label='Lokasi' value={value} onChange={(event) => onChange(event.target.value)}>
      <option value=''>Pilih lokasi</option>
      <option value='1'>Main Hall</option>
      <option value='2'>Secondary Hall</option>
    </select>
  ),
}))

vi.mock('@/components/confirm-dialog', () => ({
  ConfirmDialog: ({ open, title, handleConfirm }: { open: boolean; title: string; handleConfirm: () => void }) =>
    open ? (
      <div>
        <p>{title}</p>
        <button type='button' onClick={handleConfirm}>Hapus layanan</button>
      </div>
    ) : null,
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
      <AdminServicesPage />
    </QueryClientProvider>
  )
}

describe('AdminServicesPage', () => {
  beforeEach(() => {
    fetchServicesMock.mockReset()
    createServiceMock.mockReset()
    updateServiceMock.mockReset()
    deleteServiceMock.mockReset()
    toastSuccessMock.mockReset()
  })

  it('renders backend services and filters them by search keyword', async () => {
    fetchServicesMock.mockResolvedValueOnce([
      {
        id: 1,
        tenant_id: 1,
        location_id: 1,
        code: 'ADM',
        name: 'Administration',
        queue_mode: 'HYBRID',
        status: 'ACTIVE',
        queue_prefix: 'A',
        queue_number_padding: 3,
        daily_quota: 100,
        booking_quota: 60,
        onsite_quota: 40,
        estimated_service_minutes: 10,
        open_time: '08:00:00',
        close_time: '16:00:00',
        closed_weekdays: [0],
        weekly_schedule: defaultWeeklySchedule.map((day) => ({
          ...day,
          weekday: Number(day.weekday),
          open_time: '08:00:00',
          close_time: '16:00:00',
        })),
        created_at: null,
        updated_at: null,
      },
      {
        id: 2,
        tenant_id: 1,
        location_id: 1,
        code: 'LIC',
        name: 'Licensing',
        queue_mode: 'ONSITE',
        status: 'INACTIVE',
        queue_prefix: 'L',
        queue_number_padding: 3,
        daily_quota: 50,
        booking_quota: 0,
        onsite_quota: 50,
        estimated_service_minutes: 12,
        open_time: '09:00:00',
        close_time: '15:00:00',
        closed_weekdays: [6],
        weekly_schedule: defaultWeeklySchedule.map((day) => ({
          ...day,
          weekday: Number(day.weekday),
          is_open: day.weekday !== '6',
          open_time: '09:00:00',
          close_time: '15:00:00',
        })),
        created_at: null,
        updated_at: null,
      },
    ])

    renderPage()

    expect(await screen.findByText('Administration')).toBeInTheDocument()
    expect(screen.getByText('Licensing')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Cari nama, kode, mode, status, prefix'), {
      target: { value: 'lic' },
    })

    await waitFor(() => {
      expect(screen.queryByText('Administration')).not.toBeInTheDocument()
      expect(screen.getByText('Licensing')).toBeInTheDocument()
    })
  })

  it('creates a new service from the dialog form', async () => {
    fetchServicesMock.mockResolvedValue([])
    createServiceMock.mockResolvedValue({
      id: 3,
      tenant_id: 1,
      location_id: 1,
      code: 'CS',
      name: 'Customer Support',
      queue_mode: 'ONSITE',
      status: 'ACTIVE',
      queue_prefix: 'C',
      queue_number_padding: 3,
      daily_quota: 25,
      booking_quota: 0,
      onsite_quota: 25,
      estimated_service_minutes: 8,
      created_at: null,
      updated_at: null,
    })

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Tambah layanan' }))

    fireEvent.change(screen.getByLabelText('Kode'), { target: { value: 'CS' } })
    fireEvent.change(screen.getByLabelText('Nama layanan'), { target: { value: 'Customer Support' } })
    fireEvent.change(screen.getByLabelText('Lokasi'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Awalan antrean'), { target: { value: 'C' } })
    fireEvent.change(screen.getByLabelText('Kuota harian'), { target: { value: '25' } })
    fireEvent.change(screen.getByLabelText('Kuota langsung'), { target: { value: '25' } })
    fireEvent.change(screen.getByLabelText('Estimasi layanan (menit)'), { target: { value: '8' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Tambah layanan' }).at(-1)!)

    await waitFor(() => {
      expect(createServiceMock).toHaveBeenCalledWith({
        location_id: '1',
        code: 'CS',
        name: 'Customer Support',
        queue_mode: 'ONSITE',
        status: 'ACTIVE',
        queue_prefix: 'C',
        queue_number_padding: '3',
        daily_quota: '25',
        booking_quota: '0',
        onsite_quota: '25',
        estimated_service_minutes: '8',
        weekly_schedule: defaultWeeklySchedule,
        booking_fields: defaultBookingFields,
      })
    })

    expect(toastSuccessMock).toHaveBeenCalled()
  })

  it('deletes a service after confirmation', async () => {
    fetchServicesMock.mockResolvedValueOnce([
      {
        id: 9,
        tenant_id: 1,
        location_id: 1,
        code: 'ADM',
        name: 'Administration',
        queue_mode: 'HYBRID',
        status: 'ACTIVE',
        queue_prefix: 'A',
        queue_number_padding: 3,
        daily_quota: 100,
        booking_quota: 60,
        onsite_quota: 40,
        estimated_service_minutes: 10,
        open_time: '08:00:00',
        close_time: '16:00:00',
        closed_weekdays: [0],
        weekly_schedule: defaultWeeklySchedule.map((day) => ({
          ...day,
          weekday: Number(day.weekday),
          open_time: '08:00:00',
          close_time: '16:00:00',
        })),
        created_at: null,
        updated_at: null,
      },
    ])
    deleteServiceMock.mockResolvedValue(undefined)

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Hapus layanan' }))
    expect(screen.getByText('Hapus layanan?')).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('button', { name: 'Hapus layanan' }).at(-1)!)

    await waitFor(() => {
      expect(deleteServiceMock).toHaveBeenCalledWith(9)
    })

    expect(toastSuccessMock).toHaveBeenCalled()
  })

  it('toggles service status from active to inactive', async () => {
    fetchServicesMock.mockResolvedValueOnce([
      {
        id: 5,
        tenant_id: 1,
        location_id: 1,
        code: 'ADM',
        name: 'Administration',
        queue_mode: 'HYBRID',
        status: 'ACTIVE',
        queue_prefix: 'A',
        queue_number_padding: 3,
        daily_quota: 100,
        booking_quota: 60,
        onsite_quota: 40,
        estimated_service_minutes: 10,
        open_time: '08:00:00',
        close_time: '16:00:00',
        closed_weekdays: [0],
        weekly_schedule: defaultWeeklySchedule.map((day) => ({
          ...day,
          weekday: Number(day.weekday),
          open_time: '08:00:00',
          close_time: '16:00:00',
        })),
        created_at: null,
        updated_at: null,
      },
    ])
    updateServiceMock.mockResolvedValue({ id: 5, status: 'INACTIVE' })

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Nonaktifkan layanan' }))

    await waitFor(() => {
      expect(updateServiceMock).toHaveBeenCalledWith(5, expect.objectContaining({
        status: 'INACTIVE',
      }))
    })

    expect(toastSuccessMock).toHaveBeenCalled()
  })
})
