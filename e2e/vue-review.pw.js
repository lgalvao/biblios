import { expect, test } from '@playwright/test'

async function seedAuditWorks(request, prefix) {
  const { revision } = await (await request.get('/api/books')).json()
  const books = Array.from({ length: 52 }, (_, index) => ({
    title: index === 51
      ? 'AAA Outside item ' + (prefix.startsWith('Scroll') ? 'one' : 'two')
      : prefix + ' ' + String(index).padStart(2, '0'),
    author: 'Shared Writer',
    year: '1900',
    country: 'Brazil',
    category: 'Stories',
    pages: 120,
    region: 'South America',
    continent: 'South America',
    originalLanguage: 'Portuguese',
    description: '',
    tags: [],
    read: false,
  }))
  const response = await request.post('/api/books', { data: { action: 'add', revision, books } })
  expect(response.ok()).toBe(true)
}

test('Collection loads additional works when the list end is reached', async ({ page, request }, info) => {
  const prefix = 'Scroll audit'
  await seedAuditWorks(request, prefix)
  const width = 1366
  const height = 768
  await page.setViewportSize({ width, height })

  for (const [app, route] of [['React', '/'], ['Vue', '/vue.html']]) {
    await page.goto(route)
    const search = page.getByLabel('Search collection')
    await search.fill(prefix)
    const title = name => page.getByRole('button', { name, exact: true })
    await expect(title(prefix + ' 49')).toBeVisible()
    const table = page.getByTestId('collection-table-scroll')
    const showMore = page.getByRole('button', { name: 'Show more', exact: true })
    if (app === 'Vue') await expect(showMore).toBeVisible()
    else await expect(showMore).toHaveCount(0)
    const bounds = await table.boundingBox()
    expect(bounds).not.toBeNull()
    const x = Math.min(bounds.x + bounds.width / 2, width - 10)
    const y = Math.min(bounds.y + 100, height - 10)
    await page.mouse.move(x, y)
    await page.mouse.wheel(0, 5000)
    await expect(title(prefix + ' 50'), `${app} at ${width}px`).toBeVisible()
    if (app === 'Vue') await expect(showMore).toBeHidden()
    await page.screenshot({ path: info.outputPath(app + '-scroll-' + width + '.png') })
  }
})

test('Vue automatically loads more works when the phone Collection is scrolled', async ({ page, request }) => {
  const prefix = 'Mobile scroll audit'
  await seedAuditWorks(request, prefix)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/vue.html')
  await page.getByLabel('Search collection').fill(prefix)

  const title = name => page.getByRole('button', { name, exact: true })
  const showMore = page.getByRole('button', { name: 'Show more', exact: true })
  const collection = page.getByTestId('collection-scroll')
  await expect(title(prefix + ' 49')).toBeVisible()
  await expect(showMore).toBeVisible()
  await page.mouse.move(180, 700)
  await page.mouse.wheel(0, 10000)
  await expect.poll(() => collection.evaluate(element => element.scrollTop)).toBeGreaterThan(0)
  await expect(title(prefix + ' 50'), 'Vue at 375px').toBeVisible()
  await expect(showMore).toBeHidden()
})

test('Collection row filters retain search and the current category scope', async ({ page, request }, info) => {
  const prefix = 'Filter audit'
  await seedAuditWorks(request, prefix)
  const outsideTitle = 'AAA Outside item two'
  await page.setViewportSize({ width: 1366, height: 768 })
  const rowFilters = [
    ['category', 'Stories'],
    ['author', 'Shared Writer'],
    ['country', 'Brazil'],
    ['language', 'Portuguese'],
  ]

  for (const [app, route] of [['React', '/'], ['Vue', '/vue.html']]) {
    await page.goto(route)
    const search = page.getByLabel('Search collection')
    await search.fill(prefix)
    const title = name => page.getByRole('button', { name, exact: true })
    await expect(title(prefix + ' 49')).toBeVisible()

    for (const [field, value] of rowFilters) {
      await page.getByRole('button', { name: `Filter current results by ${field}: ${value}`, exact: true }).first().click()
      await expect(search).toHaveValue(prefix)
      await expect(title(outsideTitle)).toBeHidden()
    }
    await page.screenshot({ path: info.outputPath(app + '-row-filters.png') })
  }
})
