import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LoginPage } from './login'
import { useSessionStore } from '@/stores/session-store'

const navigateMock = vi.fn()
const loginMock = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigateMock,
}))

vi.mock('@/lib/api/auth', () => ({
  login: (payload: { email: string; password: string }) => loginMock(payload),
}))

describe('LoginPage', () => {
  it('stores the authenticated user and redirects to the role default route', async () => {
    loginMock.mockResolvedValueOnce({
      access_token: 'token-login',
      token_type: 'Bearer',
      user: {
        id: 7,
        tenant_id: 3,
        name: 'Officer One',
        email: 'officer.one@demo.test',
        role: 'COUNTER_OFFICER',
        status: 'ACTIVE',
        tenant: {
          id: 3,
          code: 'DEMO-CITY',
          name: 'Demo City Service Center',
          status: 'ACTIVE',
        },
        last_login_at: null,
      },
    })

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <LoginPage />
      </QueryClientProvider>
    )

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'officer.one@demo.test' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'password' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }))

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith({
        email: 'officer.one@demo.test',
        password: 'password',
      })
    })

    await waitFor(() => {
      expect(useSessionStore.getState().isAuthenticated).toBe(true)
      expect(useSessionStore.getState().role).toBe('officer')
      expect(useSessionStore.getState().accessToken).toBe('token-login')
      expect(useSessionStore.getState().tenantName).toBe('Demo City Service Center')
      expect(navigateMock).toHaveBeenCalledWith({ to: '/officer' })
    })
  })
})
