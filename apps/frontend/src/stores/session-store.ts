import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AuthUserRecord, BackendUserRole } from '@/lib/api/auth'

export type Role = 'super_admin' | 'tenant_admin' | 'officer' | 'display_operator' | 'visitor'

export type SessionState = {
  accessToken: string | null
  isAuthenticated: boolean
  role: Role
  tenantCode: string
  tenantId: number
  tenantName: string
  userEmail: string
  userId: number | null
  userName: string
  completeLogin: (payload: { accessToken: string; user: AuthUserRecord }) => void
  logout: () => void
  setTenantContext: (payload: { tenantCode?: string; tenantId: number; tenantName?: string }) => void
}

const initialTenantId = Number(import.meta.env.VITE_TENANT_ID ?? 1)

const guestSession = {
  accessToken: null,
  isAuthenticated: false,
  role: 'visitor' as Role,
  tenantCode: '',
  tenantId: Number.isNaN(initialTenantId) ? 1 : initialTenantId,
  tenantName: '',
  userEmail: '',
  userId: null,
  userName: 'Guest',
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      ...guestSession,
      completeLogin: ({ accessToken, user }) =>
        set({
          accessToken,
          isAuthenticated: true,
          role: mapBackendRole(user.role),
          tenantCode: user.tenant?.code ?? '',
          tenantId: user.tenant?.id ?? user.tenant_id,
          tenantName: user.tenant?.name ?? '',
          userEmail: user.email,
          userId: user.id,
          userName: user.name,
        }),
      logout: () => set({ ...guestSession }),
      setTenantContext: ({ tenantCode = '', tenantId, tenantName = '' }) =>
        set({
          tenantCode,
          tenantId,
          tenantName,
        }),
    }),
    {
      name: 'queue-session',
      partialize: (state) => ({
        accessToken: state.accessToken,
        isAuthenticated: state.isAuthenticated,
        role: state.role,
        tenantCode: state.tenantCode,
        tenantId: state.tenantId,
        tenantName: state.tenantName,
        userEmail: state.userEmail,
        userId: state.userId,
        userName: state.userName,
      }),
    }
  )
)

export function getSessionSnapshot() {
  return useSessionStore.getState()
}

export function isAdminRole(role: Role) {
  return role === 'tenant_admin' || role === 'super_admin'
}

export function isSuperAdminRole(role: Role) {
  return role === 'super_admin'
}

export function canAccessAdmin(role: Role) {
  return isAdminRole(role)
}

export function canAccessOfficer(role: Role) {
  return role === 'officer' || isAdminRole(role)
}

export function canAccessTenantRegistry(role: Role) {
  return isSuperAdminRole(role)
}

export function canAccessDisplayOperations(role: Role) {
  return role === 'display_operator' || isAdminRole(role)
}

export function getDefaultRouteForRole(role: Role) {
  if (isAdminRole(role)) {
    return '/admin/dashboard'
  }

  if (role === 'officer') {
    return '/officer'
  }

  if (role === 'display_operator') {
    return '/display'
  }

  return '/public/booking'
}

function mapBackendRole(role: BackendUserRole): Role {
  if (role === 'SUPER_ADMIN') return 'super_admin'
  if (role === 'TENANT_ADMIN') return 'tenant_admin'
  if (role === 'COUNTER_OFFICER') return 'officer'
  if (role === 'DISPLAY_OPERATOR') return 'display_operator'
  return 'visitor'
}
