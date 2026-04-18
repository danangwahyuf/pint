import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { OfficerHomePage } from './index'

const toastSuccessMock = vi.fn()
const fetchServicesMock = vi.fn()
const fetchCountersMock = vi.fn()
const fetchQueueTicketsMock = vi.fn()
const callNextQueueMock = vi.fn()
const startQueueServiceMock = vi.fn()
const finishQueueServiceMock = vi.fn()
const skipQueueTicketMock = vi.fn()
const transferQueueTicketMock = vi.fn()
const useSessionStoreMock = vi.fn()
const useQueueFeedMock = vi.fn()

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
  },
}))

vi.mock('@/lib/api/services', () => ({
  fetchServices: () => fetchServicesMock(),
}))

vi.mock('@/lib/api/counters', () => ({
  fetchCounters: () => fetchCountersMock(),
}))

vi.mock('@/lib/api/queue', () => ({
  fetchQueueTickets: (params: unknown) => fetchQueueTicketsMock(params),
  callNextQueue: (payload: unknown) => callNextQueueMock(payload),
  startQueueService: (queueTicketId: number, payload: unknown) => startQueueServiceMock(queueTicketId, payload),
  finishQueueService: (queueTicketId: number, payload: unknown) => finishQueueServiceMock(queueTicketId, payload),
  skipQueueTicket: (queueTicketId: number, payload: unknown) => skipQueueTicketMock(queueTicketId, payload),
  transferQueueTicket: (queueTicketId: number, payload: unknown) => transferQueueTicketMock(queueTicketId, payload),
}))

vi.mock('@/hooks/use-queue-feed', () => ({
  useQueueFeed: () => useQueueFeedMock(),
}))

vi.mock('@/stores/session-store', () => ({
  useSessionStore: (selector: (state: { userId: number | null; userName: string | null }) => unknown) =>
    useSessionStoreMock(selector),
}))

vi.mock('@/features/admin/components/service-select', () => ({
  ServiceSelect: ({ value, onChange, allowEmpty = false, emptyLabel = 'Semua service' }: { value: string; onChange: (value: string) => void; allowEmpty?: boolean; emptyLabel?: string }) => (
    <select aria-label='Service' value={value} onChange={(event) => onChange(event.target.value)}>
      {allowEmpty ? <option value='__empty__'>{emptyLabel}</option> : <option value=''>Pilih service</option>}
      <option value='11'>Administration (ADM)</option>
      <option value='12'>Consultation (CNS)</option>
    </select>
  ),
}))

vi.mock('@/features/admin/components/counter-select', () => ({
  CounterSelect: ({ value, onChange, allowEmpty = false, emptyLabel = 'Semua counter' }: { value: string; onChange: (value: string) => void; allowEmpty?: boolean; emptyLabel?: string }) => (
    <select aria-label='Counter' value={value} onChange={(event) => onChange(event.target.value)}>
      {allowEmpty ? <option value='__empty__'>{emptyLabel}</option> : <option value=''>Pilih counter</option>}
      <option value='21'>Counter A</option>
      <option value='22'>Counter B</option>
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
      <OfficerHomePage />
    </QueryClientProvider>
  )
}

const servicesFixture = [
  { id: 11, code: 'ADM', name: 'Administration', status: 'ACTIVE', queue_mode: 'HYBRID' },
  { id: 12, code: 'CNS', name: 'Consultation', status: 'ACTIVE', queue_mode: 'ONSITE' },
]

const countersFixture = [
  { id: 21, code: 'A', name: 'Counter A', status: 'ACTIVE', is_active_for_calling: true, service_ids: [11], services: [] },
  { id: 22, code: 'B', name: 'Counter B', status: 'ACTIVE', is_active_for_calling: true, service_ids: [12], services: [] },
]

const calledTicketFixture = {
  id: 301,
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
  called_at: null,
  serving_started_at: null,
  completed_at: null,
  skipped_at: null,
  cancelled_at: null,
  notes: null,
  created_at: null,
  updated_at: null,
}

describe('OfficerHomePage', () => {
  beforeEach(() => {
    toastSuccessMock.mockReset()
    fetchServicesMock.mockReset()
    fetchCountersMock.mockReset()
    fetchQueueTicketsMock.mockReset()
    callNextQueueMock.mockReset()
    startQueueServiceMock.mockReset()
    finishQueueServiceMock.mockReset()
    skipQueueTicketMock.mockReset()
    transferQueueTicketMock.mockReset()
    useSessionStoreMock.mockReset()
    useQueueFeedMock.mockReset()
    window.localStorage.clear()

    fetchServicesMock.mockResolvedValue(servicesFixture)
    fetchCountersMock.mockResolvedValue(countersFixture)
    fetchQueueTicketsMock.mockResolvedValue([])
    useSessionStoreMock.mockImplementation((selector) => selector({ userId: 7, userName: 'Officer One' }))
    useQueueFeedMock.mockReturnValue({
      driver: 'mock',
      isConnected: false,
      events: [],
    })
  })

  it('stores assignment locally and calls the next queue for the selected service and counter', async () => {
    callNextQueueMock.mockResolvedValue({ ...calledTicketFixture })

    renderPage()

    fireEvent.change(await screen.findByLabelText('Service'), { target: { value: '11' } })
    fireEvent.change(screen.getByLabelText('Counter'), { target: { value: '21' } })

    await waitFor(() => {
      expect(fetchQueueTicketsMock).toHaveBeenCalledWith({
        queueDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        serviceId: 11,
        statuses: ['WAITING', 'CHECKED_IN', 'CALLED', 'SERVING'],
      })
    })

    fireEvent.click(screen.getByRole('button', { name: 'Panggil antrean berikutnya' }))

    await waitFor(() => {
      expect(callNextQueueMock).toHaveBeenCalledWith({
        service_id: 11,
        counter_id: 21,
        queue_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      })
    })

    expect(window.localStorage.getItem('officer-console-assignment:7')).toContain('"selectedServiceId":11')
    expect(window.localStorage.getItem('officer-console-assignment:7')).toContain('"selectedCounterId":21')
    expect(toastSuccessMock).toHaveBeenCalled()
  })

  it('renders the active counter ticket and triggers start, skip, and transfer actions', async () => {
    fetchQueueTicketsMock.mockResolvedValue([calledTicketFixture])
    startQueueServiceMock.mockResolvedValue({ ...calledTicketFixture, status: 'SERVING' })
    skipQueueTicketMock.mockResolvedValue({ ...calledTicketFixture, status: 'SKIPPED' })
    transferQueueTicketMock.mockResolvedValue({ ...calledTicketFixture, queue_code: 'C-010', service_id: 12 })

    renderPage()

    fireEvent.change(await screen.findByLabelText('Service'), { target: { value: '11' } })
    fireEvent.change(screen.getByLabelText('Counter'), { target: { value: '21' } })

    expect((await screen.findAllByText('A-001')).length).toBeGreaterThan(0)
    expect(screen.getByText(/Pengunjung: Budi Santoso/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Mulai layanan' }))
    await waitFor(() => {
      expect(startQueueServiceMock).toHaveBeenCalledWith(301, { counter_id: 21 })
    })

    fireEvent.change(screen.getByPlaceholderText('Alasan skip antrean'), { target: { value: 'Visitor tidak hadir' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lewati antrean' }))
    await waitFor(() => {
      expect(skipQueueTicketMock).toHaveBeenCalledWith(301, { notes: 'Visitor tidak hadir' })
    })

    fireEvent.change(screen.getAllByLabelText('Service')[1], { target: { value: '12' } })
    fireEvent.change(screen.getAllByLabelText('Counter')[1], { target: { value: '22' } })
    fireEvent.change(screen.getByPlaceholderText('Alasan pemindahan antrean'), { target: { value: 'Pindah jalur layanan' } })
    fireEvent.click(screen.getByRole('button', { name: 'Pindahkan antrean' }))

    await waitFor(() => {
      expect(transferQueueTicketMock).toHaveBeenCalledWith(301, {
        to_service_id: 12,
        to_counter_id: 22,
        reason: 'Pindah jalur layanan',
      })
    })
  })
})
