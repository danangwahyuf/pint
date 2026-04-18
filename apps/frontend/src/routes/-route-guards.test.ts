import { describe, expect, it } from 'vitest'
import { Route as AuthenticatedRoute } from './_authenticated/route'
import { Route as IndexRoute } from './index'
import { Route as LoginRoute } from './login'
import { Route as OfficerRoute } from './officer/route'
import { useSessionStore } from '@/stores/session-store'

function setSession(partial: Partial<ReturnType<typeof useSessionStore.getState>>) {
  useSessionStore.setState({
    accessToken: null,
    isAuthenticated: false,
    role: 'visitor',
    tenantId: 1,
    userEmail: '',
    userId: null,
    userName: 'Guest',
    ...partial,
  })
}

function expectRedirectThrown(callback: () => unknown, to: string) {
  try {
    callback()
    throw new Error('Expected route guard to throw redirect')
  } catch (error) {
    expect(error).toBeInstanceOf(Response)
    expect(error).toHaveProperty('status', 307)
    expect(error).toHaveProperty('options.to', to)
  }
}

describe('route guards', () => {
  it('redirects the index route to login for guests and to role home for authenticated users', () => {
    setSession({ isAuthenticated: false, role: 'visitor' })
    expectRedirectThrown(() => IndexRoute.options.beforeLoad?.(), '/login')

    setSession({
      accessToken: 'token-root',
      isAuthenticated: true,
      role: 'officer',
      tenantId: 2,
      userId: 7,
      userName: 'Officer One',
      userEmail: 'officer.one@example.test',
    })
    expectRedirectThrown(() => IndexRoute.options.beforeLoad?.(), '/officer')
  })

  it('redirects the login route away when the user is already authenticated', () => {
    setSession({
      accessToken: 'token-admin',
      isAuthenticated: true,
      role: 'tenant_admin',
      tenantId: 3,
      userId: 9,
      userName: 'Tenant Admin',
      userEmail: 'tenant.admin@example.test',
    })

    expectRedirectThrown(() => LoginRoute.options.beforeLoad?.(), '/admin/dashboard')
  })

  it('allows admins into authenticated admin routes and redirects non-admins to login', () => {
    setSession({ isAuthenticated: false, role: 'visitor' })
    expectRedirectThrown(() => AuthenticatedRoute.options.beforeLoad?.(), '/login')

    setSession({
      accessToken: 'token-admin',
      isAuthenticated: true,
      role: 'tenant_admin',
      tenantId: 5,
      userId: 11,
      userName: 'Tenant Admin',
      userEmail: 'tenant.admin@example.test',
    })

    expect(() => AuthenticatedRoute.options.beforeLoad?.()).not.toThrow()
  })

  it('allows officer routes for officers and admins, but redirects visitors', () => {
    setSession({ isAuthenticated: false, role: 'visitor' })
    expectRedirectThrown(() => OfficerRoute.options.beforeLoad?.(), '/login')

    setSession({
      accessToken: 'token-officer',
      isAuthenticated: true,
      role: 'officer',
      tenantId: 8,
      userId: 13,
      userName: 'Officer One',
      userEmail: 'officer.one@example.test',
    })
    expect(() => OfficerRoute.options.beforeLoad?.()).not.toThrow()

    setSession({
      accessToken: 'token-super-admin',
      isAuthenticated: true,
      role: 'super_admin',
      tenantId: 1,
      userId: 1,
      userName: 'Super Admin',
      userEmail: 'super.admin@example.test',
    })
    expect(() => OfficerRoute.options.beforeLoad?.()).not.toThrow()
  })
})

