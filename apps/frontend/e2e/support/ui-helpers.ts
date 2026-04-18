import type { Page } from '@playwright/test'

export async function selectRadixOption(page: Page, comboboxIndex: number, optionName: string) {
  await page.getByRole('combobox').nth(comboboxIndex).click()
  await page.getByRole('option', { name: optionName }).click()
}

export async function seedOfficerSession(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'queue-session',
      JSON.stringify({
        state: {
          accessToken: 'test-token',
          isAuthenticated: true,
          role: 'officer',
          tenantId: 1,
          userEmail: 'officer.one@demo.test',
          userId: 8,
          userName: 'Officer One',
        },
        version: 0,
      })
    )
  })
}
