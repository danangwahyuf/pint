import { describe, expect, it } from 'vitest'
import {
  canAccessAdmin,
  canAccessOfficer,
  canAccessTenantRegistry,
  getDefaultRouteForRole,
  useSessionStore,
} from './session-store'

describe('session-store', () => {
  it('maps backend login payload into authenticated session state', () => {
    useSessionStore.getState().completeLogin({
      accessToken: 'token-123',
      user: {
        id: 9,
        tenant_id: 12,
        name: 'Tenant Admin',
        email: 'tenant.admin@example.test',
        role: 'TENANT_ADMIN',
        status: 'ACTIVE',
        tenant: {
          id: 12,
          code: 'CITY-12',
          name: 'City Twelve',
          status: 'ACTIVE',
        },
        last_login_at: null,
      },
    })

    const session = useSessionStore.getState()

    expect(session.isAuthenticated).toBe(true)
    expect(session.accessToken).toBe('token-123')
    expect(session.role).toBe('tenant_admin')
    expect(session.tenantId).toBe(12)
    expect(session.tenantCode).toBe('CITY-12')
    expect(session.tenantName).toBe('City Twelve')
    expect(session.userId).toBe(9)
    expect(session.userName).toBe('Tenant Admin')
  })

  it('returns the correct access helpers and default routes for each role', () => {
    expect(canAccessAdmin('super_admin')).toBe(true)
    expect(canAccessAdmin('tenant_admin')).toBe(true)
    expect(canAccessAdmin('officer')).toBe(false)

    expect(canAccessOfficer('officer')).toBe(true)
    expect(canAccessOfficer('tenant_admin')).toBe(true)
    expect(canAccessOfficer('visitor')).toBe(false)

    expect(canAccessTenantRegistry('super_admin')).toBe(true)
    expect(canAccessTenantRegistry('tenant_admin')).toBe(false)

    expect(getDefaultRouteForRole('super_admin')).toBe('/admin/dashboard')
    expect(getDefaultRouteForRole('tenant_admin')).toBe('/admin/dashboard')
    expect(getDefaultRouteForRole('officer')).toBe('/officer')
    expect(getDefaultRouteForRole('display_operator')).toBe('/display')
    expect(getDefaultRouteForRole('visitor')).toBe('/public/booking')
  })

  it('updates tenant context for super admin switching', () => {
    useSessionStore.getState().setTenantContext({
      tenantCode: 'CITY-2',
      tenantId: 2,
      tenantName: 'City Two Service Center',
    })

    const session = useSessionStore.getState()

    expect(session.tenantId).toBe(2)
    expect(session.tenantCode).toBe('CITY-2')
    expect(session.tenantName).toBe('City Two Service Center')
  })
})
