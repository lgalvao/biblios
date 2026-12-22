import { expect, test } from '@playwright/test'

async function seedToastWorks(request) {
  const { revision } = await (await request.get('/api/books')).json()
  const titles = ['React Toast First', 'React Toast Second', 'Vue Toast First', 'Vue Toast Second']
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

test('React and Vue reset notification expiry after consecutive deletes and undo', async ({ page, request }) => {
  await seedToastWorks(request)
  await page.clock.install({ time: new Date('2026-12-22T12:00:00Z') })

  for (const app of [
    { route: '/', name: 'React' },
    { route: '/vue.html', name: 'Vue' },
  ]) {
    await page.goto(app.route)
    const toast = page.getByTestId('toast-notification')
    const first = app.name + ' Toast First'
    const second = app.name + ' Toast Second'
    await deleteWork(page, first)
    await expect(toast).toContainText('Deleted "' + first + '".')
    await page.clock.fastForward(3000)

    await deleteWork(page, second)
    await expect(toast).toContainText('Deleted "' + second + '".')
    const undo = page.getByRole('button', { name: 'Undo', exact: true })
    if (app.name === 'Vue') await expect(undo).toBeFocused()
    else await expect(undo).not.toBeFocused()
    await page.clock.fastForward(2000)
    await expect(toast).toBeVisible()

    await undo.click()
    const restored = page.getByRole('button', { name: second, exact: true })
    await expect(restored).toBeVisible()
    await expect(toast).toContainText('Restored "' + second + '".')
    if (app.name === 'Vue') await expect(restored).toBeFocused()
    else await expect(restored).not.toBeFocused()
    await page.clock.fastForward(3000)
    await expect(toast).toBeVisible()
    await page.clock.fastForward(1500)
    await expect(toast).toBeHidden()
  }
})
