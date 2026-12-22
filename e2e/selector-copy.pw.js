import { expect, test } from '@playwright/test'

async function seedWork(request) {
  const current = await request.get('/api/books')
  expect(current.ok()).toBe(true)
  const { revision } = await current.json()
  const saved = await request.post('/api/books', { data: {
    revision,
    action: 'add',
    books: [{
      title: 'Selector Copy Work', author: 'Selector Copy Author', year: '2000',
      country: 'Brazil', region: 'South America', continent: 'South America',
      originalLanguage: 'Portuguese', category: 'Stories', pages: 100,
      description: '', tags: [], read: false,
    }],
  } })
  expect(saved.ok()).toBe(true)
}

test('category and Atlas country selectors use concise labels in React and Vue', async ({ page, request }) => {
  await seedWork(request)

  for (const [width, height] of [[1366, 768], [375, 812]]) {
    await page.setViewportSize({ width, height })
    for (const route of ['/', '/vue.html']) {
      await page.goto(route)
      const navigation = page.getByRole('navigation', { name: 'Main' })
      const category = navigation.getByRole('combobox', { name: 'Category' })
      await expect(category).toBeVisible()
      await expect(navigation.getByText('Category:', { exact: true })).toHaveCount(0)
      await category.selectOption('Stories')
      await expect(category).toHaveValue('Stories')

      await navigation.getByRole('button', { name: 'Atlas', exact: true }).click()
      const country = page.getByRole('combobox', { name: 'Atlas country' })
      await expect(country).toBeVisible()
      await expect(country.getByRole('option', { name: 'All countries', exact: true })).toHaveCount(1)
      await expect(page.getByText(/^\d+ (?:country|countries)$/)).toBeVisible()
      await country.selectOption('Brazil')
      await expect(page.getByRole('dialog', { name: 'Brazil' })).toBeVisible()
      await country.selectOption('')
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
  }
})
