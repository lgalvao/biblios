import { Buffer } from 'node:buffer'
import { expect, test } from '@playwright/test'

const base = {
  author: 'Recovery Writer', country: 'Brazil', region: 'South America', continent: 'South America',
  originalLanguage: 'Portuguese', description: '', pages: 120, tags: [], read: false,
}

async function seedWorks(request, books) {
  const { revision } = await (await request.get('/api/books')).json()
  const response = await request.post('/api/books', { data: { revision, action: 'add', books } })
  expect(response.ok()).toBe(true)
}

async function failNextWrite(page) {
  let pending = true
  await page.route('**/api/books', async route => {
    if (pending && route.request().method() === 'POST') {
      pending = false
      await route.fulfill({ status: 500, body: 'temporary database write failure' })
      return
    }
    await route.continue()
  })
}

test('Vue keeps the Collection view after a failed read update and reloads saved data', async ({ page, request }) => {
  const title = 'Vue Read Recovery'
  await seedWorks(request, [{ ...base, title, year: '1900', category: 'Stories' }])
  await page.goto('/vue.html')
  const search = page.getByLabel('Search collection')
  await search.fill(title)
  await failNextWrite(page)

  const read = page.getByRole('checkbox', { name: 'Mark ' + title + ' as read' })
  await read.click()
  const failure = page.getByRole('alert').filter({ hasText: 'Could not confirm the database operation' })
  await expect(failure).toContainText('Could not confirm the database operation')
  await expect(page.getByRole('heading', { name: 'Collection' })).toBeVisible()
  await expect(search).toHaveValue(title)
  await expect(read).not.toBeChecked()

  await failure.getByRole('button', { name: 'Reload collection' }).click()
  await expect(failure).toBeHidden()
  await expect(search).toHaveValue(title)
  await expect(read).not.toBeChecked()
})

test('Vue keeps mapping edits after a revision conflict and asks for review before retry', async ({ page, request }) => {
  await seedWorks(request, [{ ...base, title: 'Vue Mapping Recovery', year: '1900', category: 'Stories' }])
  await page.goto('/vue.html')
  await page.getByLabel('Settings').click()
  await page.getByRole('button', { name: 'Atlas Editor' }).click()
  const editor = page.getByRole('region', { name: 'Atlas Mapping Editor' })
  await editor.getByLabel('Alias', { exact: true }).fill('recovery alias')
  await editor.getByLabel('Official country', { exact: true }).fill('Brazil')
  await editor.getByRole('button', { name: 'Add alias' }).click()
  await expect(editor.getByText('"recovery alias"')).toBeVisible()

  const beforeExternalWrite = await (await request.get('/api/books')).json()
  const externalMappings = {
    ...beforeExternalWrite.mappings,
    aliases: { ...beforeExternalWrite.mappings.aliases, 'other-tab': 'France' },
  }
  const externalWrite = await request.post('/api/books', { data: {
    revision: beforeExternalWrite.revision, action: 'edit', books: [], mappings: externalMappings,
  } })
  expect(externalWrite.ok()).toBe(true)

  await editor.getByRole('button', { name: 'Save Mappings' }).click()
  const failure = page.getByRole('alert').filter({ hasText: 'changed in another tab' })
  await expect(failure).toContainText('changed in another tab')
  await expect(editor.getByText('"recovery alias"')).toBeVisible()
  await failure.getByRole('button', { name: 'Reload collection' }).click()
  await expect(failure).toBeHidden()
  await expect(editor.getByText('"recovery alias"')).toBeVisible()
  const review = editor.getByRole('alert')
  await expect(review).toContainText('review the saved snapshot')
  await review.getByText('Latest saved mapping snapshot').click()
  await expect(review.getByTestId('saved-mapping-snapshot')).toContainText('"other-tab": "France"')
  const save = editor.getByRole('button', { name: 'Save Mappings' })
  await expect(save).toBeDisabled()

  await editor.getByLabel('Alias', { exact: true }).fill('other-tab')
  await editor.getByLabel('Official country', { exact: true }).fill('France')
  await editor.getByRole('button', { name: 'Add alias' }).click()
  await review.getByRole('checkbox', { name: 'I reviewed the saved snapshot and want to keep these pending changes.' }).check()
  await expect(save).toBeEnabled()

  await save.click()
  await expect(page.getByRole('status')).toContainText('Region mappings saved')
  const mappings = await (await request.get('/api/regions')).json()
  expect(mappings.aliases['recovery alias']).toBe('Brazil')
  expect(mappings.aliases['other-tab']).toBe('France')
})

test('Vue preserves a CSV review after a failed update and allows retry with fresh revision', async ({ page, request }) => {
  const title = 'Vue CSV Recovery'
  await seedWorks(request, [{ ...base, title, year: '1900', category: 'Stories' }])
  const { books } = await (await request.get('/api/books')).json()
  const id = books.find(book => book.title === title).id
  await page.goto('/vue.html')
  await page.getByLabel('Settings').click()
  await page.getByRole('button', { name: 'Update works from CSV' }).click()
  await page.getByLabel('Choose CSV updates').setInputFiles({
    name: 'vue-recovery.csv', mimeType: 'text/csv', buffer: Buffer.from('ID,Pages\n' + id + ',160'),
  })
  const review = page.getByRole('dialog', { name: 'Review CSV updates' })
  await expect(review.getByText('Proposed: 160')).toBeVisible()
  const current = await (await request.get('/api/books')).json()
  const original = current.books.find(book => book.id === id)
  const externalWrite = await request.post('/api/books', { data: {
    revision: current.revision, action: 'edit', books: [{ ...original, pages: 140 }],
  } })
  expect(externalWrite.ok()).toBe(true)

  await review.getByRole('button', { name: 'Apply updates' }).click()
  await expect(review.getByRole('alert')).toContainText('Could not apply this CSV')
  await expect(review.getByRole('button', { name: 'Apply updates' })).toBeDisabled()
  await review.getByRole('button', { name: 'Reload collection' }).click()
  await expect(review.getByRole('alert')).toBeHidden()
  await expect(review.getByText('Current: 140')).toBeVisible()
  await expect(review.getByText('Proposed: 160')).toBeVisible()
  await review.getByRole('button', { name: 'Apply updates' }).click()
  await expect(review).toBeHidden()

  const after = await (await request.get('/api/books')).json()
  expect(after.books.find(book => book.id === id).pages).toBe(160)
})
