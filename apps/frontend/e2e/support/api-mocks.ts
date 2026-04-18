import type { Page, Route } from '@playwright/test'

type UserRole = 'TENANT_ADMIN' | 'COUNTER_OFFICER'

type QueueTicket = {
  id: number
  tenant_id: number
  location_id: number
  service_id: number
  booking_id: number | null
  current_counter_id: number | null
  queue_code: string
  queue_number: number
  queue_date: string
  channel: string
  status: string
  visitor_name: string | null
  visitor_phone: string | null
  service?: { id: number | null; code: string | null; name: string | null }
  counter?: { id: number | null; code: string | null; name: string | null }
  booked_at: string | null
  checked_in_at: string | null
  waiting_at: string | null
  called_at: string | null
  serving_started_at: string | null
  completed_at: string | null
  skipped_at: string | null
  cancelled_at: string | null
  notes: string | null
  created_at: string | null
  updated_at: string | null
}

const servicesPayload = [
  {
    id: 11,
    location_id: 1,
    code: 'ADM',
    name: 'Administration',
    status: 'ACTIVE',
    queue_mode: 'HYBRID',
    daily_quota: 90,
    booking_quota: 50,
    onsite_quota: 40,
    estimated_service_minutes: 30,
  },
  {
    id: 12,
    location_id: 1,
    code: 'CNS',
    name: 'Consultation',
    status: 'ACTIVE',
    queue_mode: 'BOOKING',
    daily_quota: 40,
    booking_quota: 25,
    onsite_quota: 15,
    estimated_service_minutes: 20,
  },
]

const countersPayload = [
  {
    id: 21,
    location_id: 1,
    code: 'A',
    name: 'Counter A',
    status: 'ACTIVE',
    is_active_for_calling: true,
    current_user_id: 8,
    service_ids: [11],
    services: [{ id: 11, location_id: 1, code: 'ADM', name: 'Administration', status: 'ACTIVE' }],
  },
  {
    id: 22,
    location_id: 1,
    code: 'B',
    name: 'Counter B',
    status: 'ACTIVE',
    is_active_for_calling: true,
    current_user_id: 9,
    service_ids: [12],
    services: [{ id: 12, location_id: 1, code: 'CNS', name: 'Consultation', status: 'ACTIVE' }],
  },
]

const locationsPayload = [{ id: 1, code: 'MAIN', name: 'Main Hall', status: 'ACTIVE' }]

async function json(route: Route, payload: unknown) {
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ data: payload }),
  })
}

export async function mockLogin(page: Page, role: UserRole) {
  const user =
    role === 'TENANT_ADMIN'
      ? {
          id: 7,
          tenant_id: 1,
          name: 'Tenant Admin',
          email: 'tenant.admin@demo.test',
          role,
          status: 'ACTIVE',
        }
      : {
          id: 8,
          tenant_id: 1,
          name: 'Officer One',
          email: 'officer.one@demo.test',
          role,
          status: 'ACTIVE',
        }

  await page.route('**/api/auth/login', async (route) => {
    await json(route, {
      access_token: 'test-token',
      user,
    })
  })
}

export async function mockMasterData(page: Page) {
  await page.route('**/api/services**', async (route) => {
    await json(route, servicesPayload)
  })

  await page.route('**/api/counters**', async (route) => {
    await json(route, countersPayload)
  })

  await page.route('**/api/locations**', async (route) => {
    await json(route, locationsPayload)
  })
}

export async function mockAdminDashboardApis(page: Page) {
  await mockMasterData(page)

  await page.route('**/api/reports/daily**', async (route) => {
    await json(route, {
      date: '2099-01-01',
      summary: {
        total_visitors: 12,
        average_wait_seconds: 300,
        average_service_seconds: 480,
        total_skipped: 1,
        total_transfers: 2,
      },
      officer_performance: [
        {
          user_id: 8,
          user_name: 'Officer One',
          email: 'officer.one@demo.test',
          total_started: 6,
          total_completed: 5,
          average_wait_seconds: 300,
          average_service_seconds: 480,
          skip_count: 1,
          transfer_count: 1,
        },
      ],
    })
  })

  await page.route('**/api/reports/services**', async (route) => {
    await json(route, [
      {
        service_id: 11,
        service_code: 'ADM',
        service_name: 'Administration',
        total_visitors: 12,
        average_wait_seconds: 300,
        average_service_seconds: 480,
        total_skipped: 1,
        transfer_in_count: 1,
        transfer_out_count: 1,
        total_transfers: 2,
      },
    ])
  })
}

export async function mockOfficerApis(page: Page) {
  await mockMasterData(page)

  let queueItems: QueueTicket[] = []

  const baseTicket: QueueTicket = {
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
    called_at: '2099-01-01T09:00:00',
    serving_started_at: null,
    completed_at: null,
    skipped_at: null,
    cancelled_at: null,
    notes: null,
    created_at: null,
    updated_at: '2099-01-01T09:00:00',
  }

  await page.route('**/api/queue/tickets**', async (route) => {
    if (route.request().method() === 'GET') {
      await json(route, queueItems)
      return
    }

    await route.fallback()
  })

  await page.route('**/api/queue/call-next', async (route) => {
    queueItems = [baseTicket]
    await json(route, baseTicket)
  })

  await page.route('**/api/queue/tickets/301/start-service', async (route) => {
    queueItems = [
      {
        ...baseTicket,
        status: 'SERVING',
        serving_started_at: '2099-01-01T09:01:00',
        updated_at: '2099-01-01T09:01:00',
      },
    ]
    await json(route, queueItems[0])
  })
}

export async function mockPublicBookingApis(page: Page) {
  await page.route('**/api/services**', async (route) => {
    await json(route, servicesPayload)
  })

  await page.route('**/api/bookings', async (route) => {
    await json(route, {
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
      created_at: null,
      updated_at: null,
    })
  })

  await page.route('**/api/bookings/lookup**', async (route) => {
    await json(route, {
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
      created_at: null,
      updated_at: null,
    })
  })

  await page.route('**/api/bookings/55/check-in', async (route) => {
    await json(route, {
      queue_code: 'A-001',
      status: 'CHECKED_IN',
    })
  })
}
