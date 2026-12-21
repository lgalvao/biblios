import { expect, test } from '@playwright/test'

const base = {
  author: 'Example Author', country: 'Brazil', region: 'South America', continent: 'South America',
  originalLanguage: 'Portuguese', description: '', pages: '', tags: [], read: false,
}

async function seedWorks(request, books) {
  const response = await request.get('/api/books')
  expect(response.ok()).toBe(true)
  const { revision } = await response.json()
  const saved = await request.post('/api/books', { data: { revision, action: 'add', books } })
  expect(saved.ok()).toBe(true)
}

test('Vue recovers from a catalog load failure and shows books from the shared API', async ({ page, request }) => {
  await seedWorks(request, [{ ...base, title: 'Vue Entry Example', year: '1900', category: 'Stories' }])
  await page.route('**/api/books', route => route.fulfill({ status: 503 }), { times: 1 })
  await page.goto('/vue.html')
  await expect(page.getByRole('alert')).toContainText('Could not load the collection.')
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByRole('heading', { name: 'Collection' })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search collection' }).fill('Vue Entry Example')
  await expect(page.getByRole('cell', { name: 'Vue Entry Example', exact: true })).toBeVisible()
})

test('Vue combines filters, sorts results and persists reading status', async ({ page, request }) => {
  await seedWorks(request, [
    { ...base, title: 'Vue Filter Alpha', year: '2000', category: 'Stories' },
    { ...base, title: 'Vue Filter Beta', year: '1900', category: 'Stories' },
    { ...base, title: 'Vue Filter Gamma', year: '1950', category: 'Novel' },
  ])

  await page.goto('/vue.html')
  await page.getByRole('searchbox', { name: 'Search collection' }).fill('Vue Filter')
  await page.getByRole('combobox', { name: 'Category' }).selectOption('Stories')
  await page.getByRole('combobox', { name: 'Country' }).selectOption('Brazil')
  const table = page.getByRole('table', { name: 'Works in collection' })
  await expect(table.getByRole('row')).toHaveCount(3)
  await table.getByRole('button', { name: 'Year', exact: true }).click()
  await expect(table.getByRole('row').nth(1)).toContainText('Vue Filter Beta')
  await table.getByRole('button', { name: 'Year', exact: true }).click()
  await expect(table.getByRole('row').nth(1)).toContainText('Vue Filter Alpha')

  const read = page.getByRole('checkbox', { name: 'Mark Vue Filter Alpha as read' })
  await read.click()
  await expect(read).toBeChecked()
  await page.reload()
  await page.getByRole('searchbox', { name: 'Search collection' }).fill('Vue Filter')
  await page.getByRole('combobox', { name: 'Reading status' }).selectOption('read')
  await expect(table.getByRole('row')).toHaveCount(2)
  await expect(read).toBeChecked()
})
