import { expect, test } from '@playwright/test'

test('recovers both entry modes and clears a discarded draft', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Add work', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Title').fill('A temporary title')
  await dialog.getByText('Batch add').click()
  await dialog.getByLabel('Works').fill('Incomplete line')
  await dialog.getByLabel('Category for all').selectOption('Drama')
  await page.reload()
  await expect(dialog.getByLabel('Works')).toHaveValue('Incomplete line')
  await expect(dialog.getByLabel('Category for all')).toHaveValue('Drama')
  await dialog.getByText('Single work').click()
  await expect(dialog.getByLabel('Title')).toHaveValue('A temporary title')
  page.once('dialog', prompt => prompt.accept())
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Add work', exact: true })).toBeVisible()
  await expect(dialog).toBeHidden()
})

test('recovers an edit draft after a failed save and retries successfully', async ({ page, request }) => {
  const loaded = await request.get('/api/books')
  const { revision } = await loaded.json()
  const title = 'Draft trial'
  const created = await request.post('/api/books', { data: {
    revision,
    action: 'add',
    books: [{
      title, author: 'Example', country: 'Brazil', region: 'South America', continent: 'South America',
      year: '1910', originalLanguage: 'Portuguese', description: '', pages: 30, category: 'Stories',
      read: false, tags: [],
    }],
  } })
  expect(created.ok()).toBe(true)

  await page.goto('/')
  const dialog = page.getByRole('dialog')
  const edit = page.getByRole('button', { name: 'Edit Draft trial' })
  await edit.click()
  await dialog.getByLabel('Pages').fill('42')
  let failWrite = true
  await page.route('**/api/books', async route => {
    if (failWrite && route.request().method() === 'POST') {
      failWrite = false
      await route.fulfill({ status: 500, body: 'temporary database write failure' })
      return
    }
    await route.continue()
  })
  await dialog.getByText('Save Changes').click()
  await expect(dialog.getByRole('alert')).toContainText('could not be saved')
  await dialog.getByText('Reload and recover draft').click()
  await expect(dialog.getByText('Draft recovered from this tab.')).toBeVisible()
  await expect(dialog.getByLabel('Pages')).toHaveValue('42')
  await dialog.getByText('Save Changes').click()
  await expect(dialog).toBeHidden()
  const saved = await (await request.get('/api/books')).json()
  expect(saved.books.find(book => book.title === title).pages).toBe(42)
})
