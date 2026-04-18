import { expect, test } from '@playwright/test'
import { mockOfficerApis } from './support/api-mocks'
import { seedOfficerSession, selectRadixOption } from './support/ui-helpers'

test('officer can call next queue and start service', async ({ page }) => {
  await seedOfficerSession(page)
  await mockOfficerApis(page)

  await page.goto('/officer/')

  await expect(page.getByRole('heading', { name: 'Panel Petugas', exact: true })).toBeVisible()
  await selectRadixOption(page, 0, 'Administration (ADM)')
  await selectRadixOption(page, 1, 'Counter A (A)')
  await page.getByRole('button', { name: 'Panggil antrean berikutnya' }).click()

  await expect(page.getByText('A-001').first()).toBeVisible()
  await expect(page.getByText(/Pengunjung: Budi Santoso/)).toBeVisible()

  await page.getByRole('button', { name: 'Mulai layanan' }).click()
  await expect(page.getByText('SERVING').first()).toBeVisible()
})
