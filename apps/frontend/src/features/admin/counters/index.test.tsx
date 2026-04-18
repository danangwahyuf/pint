import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminCountersPage } from './index'

const toastSuccessMock = vi.fn()
const fetchCountersMock = vi.fn()
const createCounterMock = vi.fn()
const updateCounterMock = vi.fn()
const deleteCounterMock = vi.fn()
const fetchServicesMock = vi.fn()

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
  },
}))

vi.mock('@/lib/api/counters', () => ({
  fetchCounters: () => fetchCountersMock(),
  createCounter: (payload: unknown) => createCounterMock(payload),
  updateCounter: (counterId: number, payload: unknown) => updateCounterMock(counterId, payload),
  deleteCounter: (counterId: number) => deleteCounterMock(counterId),
  getDefaultCounterFormValues: () => ({
    location_id: '',
    current_user_id: '',
    code: '',
    name: '',
    status: 'ACTIVE',
    is_active_for_calling: true,
    service_ids: [],
  }),
  mapCounterToFormValues: (counter: any) => ({
    location_id: String(counter.location_id ?? ''),
    current_user_id: String(counter.current_user_id ?? ''),
    code: counter.code,
    name: counter.name,
    status: counter.status,
    is_active_for_calling: counter.is_active_for_calling,
    service_ids: (counter.service_ids ?? []).map(String),
  }),
  counterStatuses: ['ACTIVE', 'INACTIVE'],
}))

vi.mock('@/lib/api/services', () => ({
  fetchServices: () => fetchServicesMock(),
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

vi.mock('@/features/admin/components/officer-user-select', () => ({
  OfficerUserSelect: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
    <select aria-label='Petugas' value={value} onChange={(event) => onChange(event.target.value)}>
      <option value=''>Belum di-assign</option>
      <option value='10'>Officer One</option>
      <option value='11'>Officer Two</option>
    </select>
  ),
}))

vi.mock('@/components/confirm-dialog', () => ({
  ConfirmDialog: ({ open, title, handleConfirm }: { open: boolean; title: string; handleConfirm: () => void }) =>
    open ? (
      <div>
        <p>{title}</p>
        <button type='button' onClick={handleConfirm}>Hapus loket</button>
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
      <AdminCountersPage />
    </QueryClientProvider>
  )
}

describe('AdminCountersPage', () => {
  beforeEach(() => {
    fetchCountersMock.mockReset()
    createCounterMock.mockReset()
    updateCounterMock.mockReset()
    deleteCounterMock.mockReset()
    fetchServicesMock.mockReset()
    toastSuccessMock.mockReset()
    fetchServicesMock.mockResolvedValue([
      { id: 101, location_id: 1, code: 'ADM', name: 'Administration', status: 'ACTIVE', queue_mode: 'HYBRID' },
      { id: 102, location_id: 1, code: 'CNS', name: 'Consultation', status: 'ACTIVE', queue_mode: 'ONSITE' },
    ])
  })

  it('renders backend counters and filters them by search keyword', async () => {
    fetchCountersMock.mockResolvedValueOnce([
      {
        id: 1,
        tenant_id: 1,
        location_id: 1,
        current_user_id: 10,
        code: 'LKT-1',
        name: 'Loket 1',
        status: 'ACTIVE',
        is_active_for_calling: true,
        service_ids: [101],
        services: [{ id: 101, location_id: 1, code: 'ADM', name: 'Administration', status: 'ACTIVE' }],
        created_at: null,
        updated_at: null,
      },
      {
        id: 2,
        tenant_id: 1,
        location_id: 2,
        current_user_id: null,
        code: 'LKT-2',
        name: 'Loket 2',
        status: 'INACTIVE',
        is_active_for_calling: false,
        service_ids: [102],
        services: [{ id: 102, location_id: 1, code: 'CNS', name: 'Consultation', status: 'ACTIVE' }],
        created_at: null,
        updated_at: null,
      },
    ])

    renderPage()

    expect(await screen.findByText('Loket 1')).toBeInTheDocument()
    expect(screen.getByText('Loket 2')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Cari nama, kode, status, lokasi, petugas'), {
      target: { value: 'lkt-2' },
    })

    await waitFor(() => {
      expect(screen.queryByText('Loket 1')).not.toBeInTheDocument()
      expect(screen.getByText('Loket 2')).toBeInTheDocument()
    })
  })

  it('creates a new counter from the dialog form', async () => {
    fetchCountersMock.mockResolvedValue([])
    createCounterMock.mockResolvedValue({
      id: 3,
      tenant_id: 1,
      location_id: 1,
      current_user_id: 10,
      code: 'LKT-3',
      name: 'Loket 3',
      status: 'ACTIVE',
      is_active_for_calling: true,
      service_ids: [101],
      services: [{ id: 101, location_id: 1, code: 'ADM', name: 'Administration', status: 'ACTIVE' }],
      created_at: null,
      updated_at: null,
    })

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Tambah loket' }))

    fireEvent.change(screen.getByLabelText('Kode'), { target: { value: 'LKT-3' } })
    fireEvent.change(screen.getByLabelText('Nama loket'), { target: { value: 'Loket 3' } })
    fireEvent.change(screen.getByLabelText('Lokasi'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Petugas'), { target: { value: '10' } })
    fireEvent.click(screen.getByLabelText('Administration'))
    fireEvent.click(screen.getByRole('button', { name: 'Tambah loket' }))

    await waitFor(() => {
      expect(createCounterMock).toHaveBeenCalledWith({
        location_id: '1',
        current_user_id: '10',
        code: 'LKT-3',
        name: 'Loket 3',
        status: 'ACTIVE',
        is_active_for_calling: true,
        service_ids: ['101'],
      })
    })

    expect(toastSuccessMock).toHaveBeenCalled()
  })

  it('deletes a counter after confirmation', async () => {
    fetchCountersMock.mockResolvedValueOnce([
      {
        id: 9,
        tenant_id: 1,
        location_id: 1,
        current_user_id: 10,
        code: 'LKT-9',
        name: 'Loket 9',
        status: 'ACTIVE',
        is_active_for_calling: true,
        service_ids: [101],
        services: [{ id: 101, location_id: 1, code: 'ADM', name: 'Administration', status: 'ACTIVE' }],
        created_at: null,
        updated_at: null,
      },
    ])
    deleteCounterMock.mockResolvedValue(undefined)

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Hapus' }))
    expect(screen.getByText('Hapus loket?')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Hapus loket' }))

    await waitFor(() => {
      expect(deleteCounterMock).toHaveBeenCalledWith(9)
    })

    expect(toastSuccessMock).toHaveBeenCalled()
  })
})
