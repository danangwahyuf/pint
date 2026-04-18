import { expect, test } from '@playwright/test'
import { mockPublicBookingApis } from './support/api-mocks'
import { selectRadixOption } from './support/ui-helpers'

test('public visitor can create a booking and check in', async ({ page }) => {
  await mockPublicBookingApis(page)

  await page.goto('/public/booking')

  await expect(page.getByText('Booking Layanan')).toBeVisible()
  await selectRadixOption(page, 0, 'Administration (ADM)')
  await page.getByLabel('Nama').fill('Budi Santoso')
  await page.getByLabel('Nomor telepon').fill('08123456789')
  await page.getByLabel('Email').fill('budi@example.com')
  await page.getByLabel('Tanggal kunjungan').fill('2099-01-01')
  await page.getByLabel('Jam mulai').fill('09:00')
  await page.getByLabel('Catatan').fill('Datang 10 menit lebih awal')
  await page.getByRole('button', { name: 'Simpan booking' }).click()

  await expect(page.getByText('Booking berhasil')).toBeVisible()
  await expect(page.getByText('BK-0001')).toBeVisible()

  await page.goto('/public/check-in')

  await page.getByPlaceholder('Masukkan kode reservasi').fill('BK-0001')
  await page.getByRole('button', { name: 'Cari' }).click()
  await expect(page.getByText('Budi Santoso')).toBeVisible()

  await page.getByPlaceholder('Catatan tambahan bila diperlukan').fill('Sudah hadir di lokasi')
  await page.getByRole('button', { name: 'Validasi dan check-in' }).click()

  await expect(page.getByText('Check-in berhasil')).toBeVisible()
  await expect(page.getByText('A-001', { exact: true })).toBeVisible()
})
