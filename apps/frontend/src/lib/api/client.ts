import axios from 'axios'
import { useSessionStore } from '@/stores/session-store'

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000/api',
  timeout: 15000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const session = useSessionStore.getState()

  if (session.accessToken) {
    config.headers.set('Authorization', `Bearer ${session.accessToken}`)
  }

  if (config.headers.has('X-Tenant-Code')) {
    config.headers.delete('X-Tenant-Id')
  } else if (session.tenantId) {
    config.headers.set('X-Tenant-Id', String(session.tenantId))
  }

  if (session.userId) {
    config.headers.set('X-User-Id', String(session.userId))
  }

  return config
})
