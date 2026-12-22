import { expect, test } from '@playwright/test'

async function seedOverviewWorks(request) {
  const { revision } = await (await request.get('/api/books')).json()
  const books = Array.from({ length: 40 }, (_, index) => ({
    title: 'Overview Navigation ' + String(index).padStart(2, '0'),
    author: 'Overview Author ' + String(index).padStart(2, '0'),
    year: String(1800 + index * 5),
    country: 'Brazil', region: 'South America', continent: 'South America',
    originalLanguage: 'Portuguese', category: index % 2 ? 'Novel' : 'Stories',
    pages: 120, description: '', tags: [], read: false,
  }))
  const response = await request.post('/api/books', { data: { revision, action: 'add', books } })
  expect(response.ok()).toBe(true)
}

test('React and Vue preserve Overview position and collapse Collection details from the tab', async ({ page, request }, testInfo) => {
  await seedOverviewWorks(request)
  await page.setViewportSize({ width: 1366, height: 650 })

  for (const app of [
    { name: 'React', route: '/' },
    { name: 'Vue', route: '/vue.html' },
  ]) {
    await page.goto(app.route)
    const collectionTable = page.getByTestId('collection-table-scroll')
    await collectionTable.evaluate(element => { element.scrollTop = element.scrollHeight })
    const collectionScroll = await collectionTable.evaluate(element => element.scrollTop)
    expect(collectionScroll).toBeGreaterThan(0)
    await page.getByRole('button', { name: 'Overview', exact: true }).click()
    const overview = page.getByTestId('overview-scroll')
    await expect(overview).toBeVisible()
    const masthead = page.getByRole('banner')
    const mastheadTop = (await masthead.boundingBox()).y
    const categories = overview.getByRole('group', { name: 'Works by category' })
    const stories = categories.getByRole('button', { name: /^Stories\b/ })
    await stories.click()
    const authorSearch = overview.getByRole('searchbox', { name: 'Search authors' })
    await authorSearch.fill('Overview Author 0')
    const index = overview.getByRole('table', { name: 'Works by author' })
    await index.getByRole('button', { name: 'Authors' }).click()
    const authorOrder = await index.getByRole('row').evaluateAll(rows => rows.slice(1).map(row => row.cells[0].textContent.trim()))
    const trigger = overview.getByRole('button', { name: /^View author Overview Author 0\d in Collection \(1\)$/ }).last()
    const author = (await trigger.getAttribute('aria-label')).match(/Overview Author (\d+)/)[1]
    await trigger.scrollIntoViewIfNeeded()
    await overview.evaluate(element => {
      element.scrollTop = Math.min(element.scrollTop + 30, element.scrollHeight - element.clientHeight)
    })
    await expect(trigger).toBeInViewport()
    const savedScroll = await overview.evaluate(element => element.scrollTop)
    expect(savedScroll).toBeGreaterThan(0)
    expect((await masthead.boundingBox()).y).toBe(mastheadTop)
    await page.screenshot({ path: testInfo.outputPath(app.name.toLowerCase() + '-overview-before-return.png') })

    await trigger.click()
    await expect(page.getByRole('button', { name: 'Back to Overview' })).toBeFocused()
    await expect.poll(() => collectionTable.evaluate(element => element.scrollTop)).toBe(0)
    await page.getByRole('button', { name: 'Back to Overview' }).click()
    await expect(trigger).toBeFocused()
    await expect(authorSearch).toHaveValue('Overview Author 0')
    await expect(stories).toHaveAttribute('aria-pressed', 'true')
    const returnedOrder = await index.getByRole('row').evaluateAll(rows => rows.slice(1).map(row => row.cells[0].textContent.trim()))
    expect(returnedOrder).toEqual(authorOrder)
    await expect.poll(() => overview.evaluate(element => element.scrollTop)).toBe(savedScroll)
    await page.screenshot({ path: testInfo.outputPath(app.name.toLowerCase() + '-overview-after-return.png') })

    await page.getByRole('button', { name: 'Collection', exact: true }).click()
    const title = page.getByRole('button', { name: 'Overview Navigation ' + author, exact: true })
    await title.click()
    const details = page.getByRole('region', { name: 'Details for Overview Navigation ' + author })
    await expect(details).toBeVisible()
    await page.getByRole('button', { name: 'Collection', exact: true }).click()
    await expect(details).toBeHidden()
  }
})
