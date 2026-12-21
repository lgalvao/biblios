import { expect, test } from '@playwright/test'

test('Vue recovers from a catalog load failure and shows books from the shared API', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Add work', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Add work' })
  await dialog.getByRole('button', { name: 'Batch add' }).click()
  await dialog.getByRole('textbox', { name: 'Works' }).fill('Vue Entry Example by Example Author (Brazil, 1900)')
  await dialog.getByRole('button', { name: 'Add Batch' }).click()
  await expect(dialog).toBeHidden()

  await page.route('**/api/books', route => route.fulfill({ status: 503 }), { times: 1 })
  await page.goto('/vue.html')
  await expect(page.getByRole('alert')).toContainText('Could not load the collection.')
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByRole('heading', { name: 'Collection' })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search collection' }).fill('Vue Entry Example')
  await expect(page.getByRole('listitem')).toHaveText('Vue Entry Example — Example Author')
})
