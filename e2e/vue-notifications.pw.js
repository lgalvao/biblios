import { expect, test } from '@playwright/test'

async function seedToastWorks(request) {
  const { revision } = await (await request.get('/api/books')).json()
  const titles = ['Vue Toast First', 'Vue Toast Second']
  const response = await request.post('/api/books', { data: {
    revision,
    action: 'add',
    books: titles.map((title, index) => ({
      title, author: 'Toast Writer', year: String(1900 + index), country: 'Brazil',
      region: 'South America', continent: 'South America', originalLanguage: 'Portuguese',
      description: '', category: 'Stories', tags: [], pages: 120, read: false,
    })),
  } })
  expect(response.ok()).toBe(true)
}

async function deleteWork(page, title) {
  await page.getByLabel('Search collection').fill(title)
  await page.getByRole('button', { name: 'Delete ' + title }).click()
  await page.getByRole('button', { name: 'Confirm deletion of ' + title }).click()
}

test('Vue resets notification expiry after consecutive deletes and undo', async ({ page, request }) => {
  await seedToastWorks(request)
  await page.clock.install({ time: new Date('2026-12-22T12:00:00Z') })

  await page.goto('/')
  const toast = page.getByTestId('toast-notification')
  const first = 'Vue Toast First'
  const second = 'Vue Toast Second'
  await deleteWork(page, first)
  await expect(toast).toContainText('Deleted "' + first + '".')
  await page.clock.fastForward(3000)

  await deleteWork(page, second)
  await expect(toast).toContainText('Deleted "' + second + '".')
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  await expect(undo).toBeFocused()
  await page.clock.fastForward(2000)
  await expect(toast).toBeVisible()

  await undo.click()
  const restored = page.getByRole('button', { name: second, exact: true })
  await expect(restored).toBeVisible()
  await expect(toast).toContainText('Restored "' + second + '".')
  await expect(restored).toBeFocused()
  await page.clock.fastForward(3000)
  await expect(toast).toBeVisible()
  await page.clock.fastForward(1500)
  await expect(toast).toBeHidden()
})
