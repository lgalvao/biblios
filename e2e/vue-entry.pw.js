import { expect, test } from '@playwright/test'

const base = {
  author: 'Example Author', country: 'Brazil', region: 'South America', continent: 'South America',
  originalLanguage: 'Portuguese', description: '', pages: '', tags: [], read: false,
}

async function seedWorks(request, books) {
  const response = await request.get('/api/books')
  expect(response.ok()).toBe(true)
  const { revision } = await response.json()
  const saved = await request.post('/api/books', { data: { revision, action: 'add', books } })
  expect(saved.ok()).toBe(true)
}

test('Vue recovers from a catalog load failure and shows books from the shared API', async ({ page, request }) => {
  await seedWorks(request, [{ ...base, title: 'Vue Entry Example', year: '1900', category: 'Stories' }])
  await page.route('**/api/books', route => route.fulfill({ status: 503 }), { times: 1 })
  await page.goto('/vue.html')
  await expect(page.getByRole('alert')).toContainText('Could not load the collection.')
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByRole('heading', { name: 'Collection' })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search collection' }).fill('Vue Entry Example')
  await expect(page.getByRole('button', { name: 'Vue Entry Example', exact: true })).toBeVisible()
})

test('Vue combines filters, sorts results and persists reading status', async ({ page, request }) => {
  await seedWorks(request, [
    { ...base, title: 'Vue Filter Alpha', year: '2000', category: 'Stories' },
    { ...base, title: 'Vue Filter Beta', year: '1900', category: 'Stories' },
    { ...base, title: 'Vue Filter Gamma', year: '1950', category: 'Novel' },
  ])

  await page.goto('/vue.html')
  await page.getByRole('searchbox', { name: 'Search collection' }).fill('Vue Filter')
  await page.getByRole('combobox', { name: 'Category' }).selectOption('Stories')
  await page.getByRole('combobox', { name: 'Country' }).selectOption('Brazil')
  const table = page.getByRole('table', { name: 'Works in collection' })
  await expect(table.getByRole('row')).toHaveCount(3)
  await table.getByRole('button', { name: 'Year', exact: true }).click()
  await expect(table.getByRole('row').nth(1)).toContainText('Vue Filter Beta')
  await table.getByRole('button', { name: 'Year', exact: true }).click()
  await expect(table.getByRole('row').nth(1)).toContainText('Vue Filter Alpha')

  const read = page.getByRole('checkbox', { name: 'Mark Vue Filter Alpha as read' })
  await read.click()
  await expect(read).toBeChecked()
  await page.reload()
  await page.getByRole('searchbox', { name: 'Search collection' }).fill('Vue Filter')
  await page.getByRole('combobox', { name: 'Reading status' }).selectOption('read')
  await expect(table.getByRole('row')).toHaveCount(2)
  await expect(read).toBeChecked()
})

test('Vue opens work details and restores the same work after deletion', async ({ page, request }) => {
  const title = 'Vue Restore Example'
  const description = 'A long description about the collection. '.repeat(12) + 'End of the description.'
  await seedWorks(request, [{ ...base, title, description, pages: 120, year: '1900', category: 'Stories' }])
  const before = await (await request.get('/api/books')).json()
  const original = before.books.find(book => book.title === title)

  await page.goto('/vue.html')
  await page.getByRole('searchbox', { name: 'Search collection' }).fill(title)
  await page.getByText('More filters', { exact: true }).click()
  await page.getByRole('combobox', { name: 'Century' }).selectOption('19')
  await page.getByRole('combobox', { name: 'Page range' }).selectOption('between')
  await page.getByRole('spinbutton', { name: 'Minimum pages' }).fill('121')
  await expect(page.getByText('No matching works')).toBeVisible()
  await page.getByRole('spinbutton', { name: 'Minimum pages' }).fill('120')

  const work = page.getByRole('button', { name: title, exact: true })
  await work.click()
  const details = page.getByRole('region', { name: 'Details for ' + title })
  await expect(details).toBeVisible()
  await expect(details).not.toContainText('End of the description.')
  await details.getByRole('button', { name: 'Read full description' }).click()
  await expect(details).toContainText('End of the description.')

  const remove = page.getByRole('button', { name: 'Delete ' + title, exact: true })
  const confirm = page.getByRole('button', { name: 'Confirm deletion of ' + title })
  await remove.click()
  await confirm.press('Escape')
  await expect(remove).toBeFocused()
  await expect(work).toBeVisible()
  await remove.click()
  await confirm.click()
  await expect(work).toBeHidden()
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  await expect(undo).toBeFocused()
  await undo.click()
  await expect(work).toBeFocused()
  await page.reload()
  await expect(work).toBeVisible()
  const after = await (await request.get('/api/books')).json()
  expect(after.books.find(book => book.id === original.id)).toEqual(original)
})

test('Vue restores search, sort, expanded description, focus and scroll after exploration', async ({ page, request }) => {
  await page.setViewportSize({ width: 1000, height: 620 })
  const title = 'Vue Explore Volume 20'
  const description = 'Description with the original context. '.repeat(12) + 'Restored ending.'
  await seedWorks(request, [
    ...Array.from({ length: 25 }, (_, index) => ({
      ...base, title: 'Vue Explore Volume ' + String(index + 1).padStart(2, '0'),
      author: 'Vue Explorer', year: '1990', category: 'Stories', description,
    })),
    { ...base, title: 'Another work by the same author', author: 'Vue Explorer', year: '2000', category: 'Novel' },
  ])
  await page.goto('/vue.html')
  const search = page.getByRole('searchbox', { name: 'Search collection' })
  await search.fill('Vue Explore Volume')
  await page.getByRole('combobox', { name: 'Category' }).selectOption('Stories')
  const titleSort = page.getByRole('columnheader', { name: 'Title' })
  await titleSort.getByRole('button').click()
  const work = page.getByRole('button', { name: title, exact: true })
  await work.click()
  const details = page.getByRole('region', { name: 'Details for ' + title })
  await details.getByRole('button', { name: 'Read full description' }).click()
  const author = details.getByRole('button', { name: 'Vue Explorer' })
  await author.focus()
  const scroll = await page.evaluate(() => window.scrollY)
  expect(scroll).toBeGreaterThan(0)
  await author.press('Enter')
  const back = page.getByRole('button', { name: 'Back to previous results' })
  await expect(back).toBeFocused()
  await expect(search).toBeEmpty()
  await expect(page.getByRole('button', { name: 'Another work by the same author', exact: true })).toBeVisible()
  await back.click()
  await expect(search).toHaveValue('Vue Explore Volume')
  await expect(page.getByRole('combobox', { name: 'Category' })).toHaveValue('Stories')
  await expect(titleSort).toHaveAttribute('aria-sort', 'descending')
  await expect(details).toContainText('Restored ending.')
  await expect(author).toBeFocused()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scroll)
})

test('Vue creates and edits a work with the same ID', async ({ page, request }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/vue.html')
  const add = page.getByRole('button', { name: 'Add work', exact: true })
  await add.click()
  const editor = page.getByRole('dialog', { name: 'Add work' })
  const title = 'Vue Individual Entry'
  await expect(editor.getByLabel('Title', { exact: true })).toBeFocused()
  await editor.getByLabel('Title', { exact: true }).fill('  ' + title + '  ')
  await editor.getByLabel('Author', { exact: true }).fill('Example Author')
  await editor.getByLabel('Publication year').fill('c. 1900')
  await editor.getByLabel('Country', { exact: true }).fill('Brazil')
  await expect(editor.getByLabel('Continent')).toHaveValue('South America')
  await editor.getByLabel('Category').selectOption('Stories')
  await editor.getByLabel('Pages').fill('120')
  await editor.getByRole('button', { name: 'Save work' }).click()
  await expect(editor).toBeHidden()
  await expect(add).toBeFocused()
  const before = await (await request.get('/api/books')).json()
  const created = before.books.find(book => book.title === title)
  expect(created).toMatchObject({ title, year: '1900', category: 'Stories', pages: 120 })

  await page.getByRole('button', { name: 'Edit ' + title, exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Edit work' })
  await edit.getByLabel('Pages').fill('')
  await edit.getByLabel('Description').fill('Updated from Vue.')
  await edit.getByRole('button', { name: 'Save Changes' }).click()
  await expect(edit).toBeHidden()
  await page.reload()
  await expect(page.getByRole('button', { name: title, exact: true })).toBeVisible()
  const after = await (await request.get('/api/books')).json()
  expect(after.books.filter(book => book.title === title)).toEqual([
    expect.objectContaining({ id: created.id, pages: '', description: 'Updated from Vue.' }),
  ])
})
