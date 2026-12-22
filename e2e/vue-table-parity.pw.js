import { expect, test } from '@playwright/test'

const title = 'The Archipelago of Many Distant Stories and the Long Road Home'
const work = {
  title,
  author: 'Alexandra de Alcântara dos Santos',
  year: '1900',
  country: 'Brazil',
  region: 'South America',
  continent: 'South America',
  originalLanguage: 'Portuguese',
  category: 'Stories',
  pages: 284,
  description: '',
  tags: [],
  read: false,
}

async function seedWork(request) {
  const response = await request.get('/api/books')
  expect(response.ok()).toBe(true)
  const { revision } = await response.json()
  const saved = await request.post('/api/books', { data: { revision, action: 'add', books: [work] } })
  expect(saved.ok()).toBe(true)
}

async function measureRow(row) {
  return row.evaluate(element => {
    const title = element.querySelector('.book-details-toggle span')
    const titleRange = document.createRange()
    titleRange.selectNodeContents(title)
    return {
      height: element.getBoundingClientRect().height,
      titleLines: titleRange.getClientRects().length,
      columnWidths: [...element.cells].map(cell => Math.round(cell.getBoundingClientRect().width)),
      titleButtonWidth: Math.round(element.querySelector('.book-details-toggle').getBoundingClientRect().width),
    }
  })
}

test('React and Vue table layout match at tablet and phone widths in both themes', async ({ page, request }, testInfo) => {
  await seedWork(request)
  await page.route('https://flagcdn.com/**', route => route.fulfill({
    status: 200,
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 30"><rect width="40" height="30" fill="#009b3a"/><path d="M20 3 36 15 20 27 4 15Z" fill="#ffdf00"/><circle cx="20" cy="15" r="6" fill="#002776"/></svg>',
  }))

  const metrics = {}
  for (const width of [820, 375]) {
    await page.setViewportSize({ width, height: 812 })
    for (const theme of ['light', 'dark']) {
      const state = `${width}-${theme}`
      metrics[state] = {}
      for (const app of [
        { name: 'react', route: '/' },
        { name: 'vue', route: '/vue.html' },
      ]) {
        await page.goto(app.route)
        await page.evaluate(value => localStorage.setItem('books_library_theme', value), theme)
        await page.reload()
        await expect(page.locator('html')).toHaveAttribute('data-bs-theme', theme)
        await page.getByLabel('Search collection').fill(title)

        const table = page.getByRole('table', { name: 'Works in collection' })
        const row = table.getByTestId('collection-work-row').first()
        await expect(page.getByRole('button', { name: title, exact: true })).toBeVisible()
        await expect(row).toContainText(title)
        const flag = row.getByTestId('country-flag').filter({ visible: true })
        await expect(flag).toHaveCount(1)
        await expect(flag).toHaveAttribute('alt', 'Brazil flag')
        const flagSize = await flag.evaluate(element => {
          const { width, height } = element.getBoundingClientRect()
          return { width, height }
        })
        expect(flagSize).toEqual({ width: 20, height: 15 })

        if (width === 820) {
          const year = row.locator('td').nth(3)
          await expect(year).toBeVisible()
          const yearLines = await year.evaluate(element => {
            const range = document.createRange()
            range.selectNodeContents(element)
            return range.getClientRects().length
          })
          expect(yearLines, `${app.name} year should remain on one line`).toBe(1)
          await expect(row.locator('.mobile-work-meta')).toBeHidden()
        } else {
          await expect(row.locator('.mobile-work-meta')).toBeVisible()
          await expect(row.locator('.mobile-work-facts')).toContainText('1900')
          await expect(row.locator('.mobile-work-facts')).toContainText('284 pages')
          await expect(row.locator('.mobile-work-facts')).toContainText('Stories')
        }

        const layout = await page.evaluate(() => ({
          viewportWidth: window.innerWidth,
          documentWidth: document.documentElement.scrollWidth,
        }))
        expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth)
        metrics[state][app.name] = await measureRow(row)
        await page.screenshot({ path: testInfo.outputPath(`${app.name}-${width}-${theme}.png`) })
      }

      expect(Math.abs(metrics[state].react.height - metrics[state].vue.height), `${state} row height`).toBeLessThanOrEqual(3)
      expect(metrics[state].vue.titleLines, `${state} title line count: ${JSON.stringify(metrics[state])}`).toBe(metrics[state].react.titleLines)
      if (width === 820) {
        const columnDifferences = metrics[state].react.columnWidths.map((value, index) =>
          Math.abs(value - metrics[state].vue.columnWidths[index]))
        expect(Math.max(...columnDifferences), `${state} column widths: ${JSON.stringify(metrics[state])}`).toBeLessThanOrEqual(12)
      }
    }
  }
})
