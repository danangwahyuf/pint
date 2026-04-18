import { apiClient } from './client'

export type BackendUserRole = 'SUPER_ADMIN' | 'TENANT_ADMIN' | 'COUNTER_OFFICER' | 'DISPLAY_OPERATOR'

export type AuthUserRecord = {
  id: number
  tenant_id: number
  name: string
  email: string
  role: BackendUserRole
  status: string
  tenant?: {
    id: number
    code: string
    name: string
    status: string
  }
  last_login_at: string | null
}

export type LoginResponse = {
  access_token: string
  token_type: 'Bearer'
  user: AuthUserRecord
}

export async function login(payload: { email: string; password: string }) {
  const response = await apiClient.post<{ data: LoginResponse }>('/auth/login', payload)
  return response.data.data
}

export async function fetchAuthenticatedUser() {
  const response = await apiClient.get<{ data: AuthUserRecord }>('/auth/me')
  return response.data.data
}

export async function logout() {
  await apiClient.post('/auth/logout')
}
