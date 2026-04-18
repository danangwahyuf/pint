import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import { useSessionStore } from '@/stores/session-store'

afterEach(() => {
  cleanup()
})

beforeEach(() => {
  localStorage.clear()
  useSessionStore.setState({
    accessToken: null,
    isAuthenticated: false,
    role: 'visitor',
    tenantCode: '',
    tenantId: 1,
    tenantName: '',
    userEmail: '',
    userId: null,
    userName: 'Guest',
  })
})

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (!('ResizeObserver' in globalThis)) {
  Object.defineProperty(globalThis, 'ResizeObserver', {
    writable: true,
    configurable: true,
    value: ResizeObserverMock,
  })
}
