import { expect, test } from '@playwright/test'

test('saves Atlas settings through the local database', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Settings', { exact: true }).click()
  await page.getByRole('button', { name: 'Atlas Editor', exact: true }).click()
  const save = page.getByRole('button', { name: 'Save Mappings', exact: true })
  await expect(save).toBeEnabled()
  const [response] = await Promise.all([
    page.waitForResponse(response => response.url().endsWith('/api/books') && response.request().method() === 'POST'),
    save.click(),
  ])
  expect(response.ok()).toBe(true)
  await expect(page.getByText('Region mappings saved and synced successfully!')).toBeVisible()
})
