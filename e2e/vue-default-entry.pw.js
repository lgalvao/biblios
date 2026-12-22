import { expect, test } from '@playwright/test'

test('the default route opens the validated Vue application', async ({ page, request }) => {
  const current = await request.get('/api/books')
  expect(current.ok()).toBe(true)
  const { revision } = await current.json()
  const saved = await request.post('/api/books', { data: {
    revision,
    action: 'add',
    books: [{
      title: 'Default Vue Entry Work', author: 'Default Vue Entry Author', year: '2000',
      country: 'Brazil', region: 'South America', continent: 'South America',
      originalLanguage: 'Portuguese', category: 'Stories', pages: 120,
      description: '', tags: [], read: false,
    }],
  } })
  expect(saved.ok()).toBe(true)

  await page.goto('/')
  await expect(page.getByTestId('vue-application')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Search collection' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Default Vue Entry Work', exact: true })).toBeVisible()
})
