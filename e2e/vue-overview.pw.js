import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

const base = {
  country: 'Brazil', region: 'South America', continent: 'South America',
  originalLanguage: 'Portuguese', description: '', pages: 120, tags: [], read: false,
}

async function seedWorks(request, books) {
  const response = await request.get('/api/books')
  expect(response.ok()).toBe(true)
  const { revision } = await response.json()
  const saved = await request.post('/api/books', { data: { revision, action: 'add', books } })
  expect(saved.ok()).toBe(true)
}

test('Vue Overview filters, paginates, exports and opens a scoped Collection', async ({ page, request }) => {
  const category = 'Vue Overview Stories'
  const titles = Array.from({ length: 12 }, (_, index) => 'Vue Overview Volume ' + String(index + 1).padStart(2, '0'))
  await seedWorks(request, [
    ...titles.map((title, index) => ({
      ...base,
      title,
      author: 'Overview Author ' + String(index + 1).padStart(2, '0'),
      year: '1900',
      category,
      read: index < 2,
      finishedOn: index < 2 ? '2025-03-04' : '',
      startedOn: index === 2 ? '2026-01-02' : '',
    })),
    { ...base, title: 'Vue Overview Outside', author: 'Overview Outside Author', year: '2000', category: 'Vue Overview Novel' },
  ])

  await page.goto('/vue.html')
  await page.getByRole('button', { name: 'Overview', exact: true }).click()
  await page.getByRole('button', { name: new RegExp('^' + category) }).click()

  const index = page.getByRole('region', { name: 'Explore the canon' })
  const indexTable = index.getByRole('table', { name: 'Works by authors' })
  await expect(indexTable.getByRole('row')).toHaveCount(11)
  await expect(index.getByText('1–10 of 12')).toBeVisible()
  const authorHeader = indexTable.getByRole('columnheader', { name: 'Authors' })
  await authorHeader.getByRole('button', { name: 'Authors' }).click()
  await expect(authorHeader).toHaveAttribute('aria-sort', 'ascending')
  await index.getByRole('button', { name: 'Next page' }).click()
  await expect(index.getByText('11–12 of 12')).toBeVisible()
  await expect(index.getByRole('button', { name: 'View author Overview Author 12 in Collection (1)' })).toBeVisible()

  const search = index.getByRole('searchbox', { name: 'Search authors' })
  await search.fill('Overview Author 11')
  await expect(index.getByText('1–1 of 1')).toBeVisible()
  await search.fill('no matching author')
  await expect(index.getByText('No matching authors.')).toBeVisible()
  await index.getByRole('button', { name: 'Clear search' }).click()
  await expect(index.getByText('1–10 of 12')).toBeVisible()
  await index.getByLabel('Export').click()

  const [csv] = await Promise.all([
    page.waitForEvent('download'),
    index.getByRole('button', { name: 'Download indicator CSV' }).click(),
  ])
  const csvText = (await readFile(await csv.path())).toString()
  expect(csvText).toContain('Authors,Works')
  expect(csvText).toContain('Overview Author 12,1')
  expect(csvText).not.toContain('Overview Outside Author')

  const history = page.getByText('My reading history', { exact: true })
  await history.click()
  await expect(page.getByText('2 works read (17%) · 240 / 1,440 pages')).toBeVisible()
  await expect(page.getByText('1 in progress · 0 completed without a finish date')).toBeVisible()
  await expect(page.getByText('2025', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Periods', exact: true }).click()
  const period = page.getByRole('button', { name: 'View 1900-1924 in Collection (12)' })
  await expect(period).toBeVisible()
  await period.click()
  const collection = page.getByRole('region', { name: 'Collection results' })
  await expect(page.getByRole('combobox', { name: 'Global category' })).toHaveValue(category)
  const collectionTable = collection.getByRole('table', { name: 'Works in collection' })
  await expect(collectionTable.getByRole('row')).toHaveCount(13)
  await expect(collectionTable).toContainText(titles[11])
  await expect(collectionTable).not.toContainText('Vue Overview Outside')
})

test('Vue Overview keeps its controls within desktop, tablet and phone viewports', async ({ page, request }) => {
  await seedWorks(request, [{
    ...base, title: 'Vue Overview Responsive', author: 'Responsive Overview Author',
    year: '1900', category: 'Vue Overview Responsive Stories',
  }])
  for (const theme of ['light', 'dark']) {
    for (const [width, height] of [[1366, 768], [820, 680], [375, 812]]) {
      await page.setViewportSize({ width, height })
      await page.goto('/vue.html')
      await page.evaluate(themeName => localStorage.setItem('books_library_theme', themeName), theme)
      await page.reload()
      await page.getByRole('button', { name: 'Overview', exact: true }).click()
      await expect(page.getByRole('region', { name: 'Overview' })).toBeVisible()
      await expect(page.getByRole('searchbox', { name: 'Search authors' })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    }
  }
})
