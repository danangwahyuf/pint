import { apiClient } from './client'

export type UserLookupRecord = {
  id: number
  tenant_id: number
  name: string
  email: string
  role: string
  status: string
}

export async function fetchUsers(params?: { role?: string; activeOnly?: boolean }) {
  const response = await apiClient.get<{ data: UserLookupRecord[] }>('/users', {
    params: {
      role: params?.role,
      active_only: params?.activeOnly,
    },
  })

  return response.data.data
}