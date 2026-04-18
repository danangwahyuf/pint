import { expect, test } from '@playwright/test'
import { mockAdminDashboardApis, mockLogin } from './support/api-mocks'

test('tenant admin can log in and reach the dashboard', async ({ page }) => {
  await mockLogin(page, 'TENANT_ADMIN')
  await mockAdminDashboardApis(page)

  await page.goto('/login')

  await page.getByLabel('Email').fill('tenant.admin@demo.test')
  await page.getByLabel('Password').fill('password')
  await page.getByRole('button', { name: 'Masuk' }).click()

  await expect(page).toHaveURL(/\/admin\/dashboard$/)
  await expect(page.getByText('Dashboard Admin')).toBeVisible()
  await expect(page.getByText('Total Pengunjung')).toBeVisible()
  await expect(page.getByText('Administration').first()).toBeVisible()
})
