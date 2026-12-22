import { expect, test } from '@playwright/test'

test('Vue preserves typed values and manual edits when undoing metadata suggestions', async ({ page }) => {
  await page.route('https://openlibrary.org/search.json?**', route => route.fulfill({
    json: { docs: [{ key: '/works/OL1W', title: 'Remote title', author_name: ['Remote Author'],
      first_publish_year: 1910, number_of_pages_median: 150, language: ['por'] }] },
  }))
  await page.route('https://openlibrary.org/works/OL1W.json', route => route.fulfill({
    json: { description: 'Suggested description' },
  }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Add work', exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Add work' })
  await editor.getByLabel('Title', { exact: true }).fill('Typed title')
  await editor.getByRole('button', { name: 'Fetch Metadata' }).click()
  await expect(editor.getByLabel('Author', { exact: true })).toHaveValue('Remote Author')
  await expect(editor.getByLabel('Title', { exact: true })).toHaveValue('Typed title')
  await expect(editor.getByLabel('Publication year')).toHaveValue('1910')
  await expect(editor.getByLabel('Description')).toHaveValue('Suggested description')
  await editor.getByLabel('Pages').fill('170')
  await editor.getByRole('button', { name: 'Undo suggestions' }).click()
  await expect(editor.getByLabel('Author', { exact: true })).toHaveValue('')
  await expect(editor.getByLabel('Publication year')).toHaveValue('')
  await expect(editor.getByLabel('Description')).toHaveValue('')
  await expect(editor.getByLabel('Title', { exact: true })).toHaveValue('Typed title')
  await expect(editor.getByLabel('Pages')).toHaveValue('170')
  const discard = page.waitForEvent('dialog').then(dialog => dialog.accept())
  await Promise.all([discard, editor.getByRole('button', { name: 'Cancel' }).click()])
  await expect(editor).toBeHidden()
})

test('typing during a metadata lookup cancels the pending suggestion', async ({ page }) => {
  const lookup = 'https://openlibrary.org/search.json?**'
  const pending = Promise.withResolvers()
  await page.route(lookup, route => pending.resolve(route))
  await page.goto('/')
  await page.getByRole('button', { name: 'Add work', exact: true }).click()
  const editor = page.getByRole('dialog')
  await editor.getByLabel('Title', { exact: true }).fill('First title')
  await editor.getByRole('button', { name: 'Fetch Metadata' }).click()
  const route = await pending.promise
  const cancelled = page.waitForEvent('requestfailed', request => request === route.request())
  await editor.getByLabel('Pages').fill('170')
  await cancelled
  await expect(editor.getByLabel('Pages')).toHaveValue('170')
  await expect(editor.getByRole('button', { name: 'Fetch Metadata' })).toBeEnabled()
})
