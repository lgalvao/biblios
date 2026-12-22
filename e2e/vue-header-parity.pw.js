import { expect, test } from '@playwright/test'

async function seedWork(request) {
  const current = await request.get('/api/books')
  expect(current.ok()).toBe(true)
  const { revision } = await current.json()
  const saved = await request.post('/api/books', { data: {
    revision,
    action: 'add',
    books: [{
      title: 'Header Parity Work', author: 'Header Parity Author', year: '2000',
      country: 'Brazil', region: 'South America', continent: 'South America',
      originalLanguage: 'Portuguese', category: 'Stories', pages: 120,
      description: '', tags: [], read: false,
    }],
  } })
  expect(saved.ok()).toBe(true)
}

async function chromeHeights(page) {
  const header = await page.getByRole('banner').boundingBox()
  const navigation = await page.getByRole('navigation', { name: 'Main' }).boundingBox()
  expect(header).not.toBeNull()
  expect(navigation).not.toBeNull()
  return { header: header.height, navigation: navigation.height }
}

test('Collection to Atlas keeps the header and navigation height in React and Vue', async ({ page, request }, testInfo) => {
  await seedWork(request)

  for (const [width, height] of [[1366, 768], [820, 680]]) {
    await page.setViewportSize({ width, height })
    for (const [app, route] of [['React', '/'], ['Vue', '/vue.html']]) {
      await page.goto(route)
      await expect(page.getByLabel('Search collection')).toBeVisible()
      const collectionHeights = await chromeHeights(page)
      await page.screenshot({ path: testInfo.outputPath(`${app.toLowerCase()}-collection-${width}.png`) })

      await page.getByRole('button', { name: 'Atlas', exact: true }).click()
      await expect(page.getByLabel('Atlas country')).toBeVisible()
      const atlasHeights = await chromeHeights(page)
      await page.screenshot({ path: testInfo.outputPath(`${app.toLowerCase()}-atlas-${width}.png`) })

      expect(Math.abs(atlasHeights.header - collectionHeights.header), `${app} masthead at ${width}px`)
        .toBeLessThanOrEqual(1)
      expect(Math.abs(atlasHeights.navigation - collectionHeights.navigation), `${app} navigation at ${width}px`)
        .toBeLessThanOrEqual(1)
    }
  }
})
