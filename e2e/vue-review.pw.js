import { expect, test } from '@playwright/test'

for (const check of ['scroll', 'row filter']) test('Collection parity for ' + check, async ({ page, request }, info) => {
  const { revision } = await (await request.get('/api/books')).json()
  const prefix = check === 'scroll' ? 'Scroll audit' : 'Filter audit'
  const books = Array.from({ length: 52 }, (_, i) => ({
    title: i === 51 ? 'AAA Outside ' + check : prefix + ' ' + String(i).padStart(2, '0'),
    author: check + ' Writer', year: '1900', country: 'Brazil', category: 'Stories', pages: 120, region: 'South America', continent: 'South America', originalLanguage: 'Portuguese', description: '', tags: [], read: false,
  }))
  expect((await request.post('/api/books', { data: { action: 'add', revision, books } })).ok()).toBe(true)
  await page.setViewportSize({ width: 1366, height: 768 })
  const observations = {}
  for (const [app, route] of [['React', '/'], ['Vue', '/vue.html']]) {
    await page.goto(route)
    const search = page.getByLabel('Search collection')
    await search.fill(prefix)
    const title = name => page.getByRole('button', { name, exact: true })
    await expect(title(prefix + ' 49')).toBeVisible()
    const table = page.getByTestId('collection-table-scroll')
    await table.evaluate(el => { el.scrollTop = el.scrollHeight })
    const next = title(prefix + ' 50')
    const loaded = await next.waitFor({ state: 'visible', timeout: 2500 }).then(() => true, error => {
      if (error.name !== 'TimeoutError') throw error
      return false
    })
    await page.screenshot({ path: info.outputPath(app + '-scroll.png') })
    await page.getByRole('button', { name: 'Filter current results by author: ' + check + ' Writer' }).first().click()
    await page.screenshot({ path: info.outputPath(app + '-filter.png') })
    observations[app] = { loaded, query: await search.inputValue(), outside: await title('AAA Outside ' + check).isVisible() }
  }
  console.log(observations)
  expect(observations.React).toEqual({ loaded: true, query: prefix, outside: false })
  if (check === 'scroll') {
    test.fail(true, 'Vue requires manual pagination')
    expect(observations.Vue.loaded).toBe(true)
  } else {
    test.fail(true, 'Vue resets the query when filtering from a row')
    expect([observations.Vue.query, observations.Vue.outside]).toEqual([prefix, false])
  }
})
