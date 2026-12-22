import { readFile } from 'node:fs/promises'
import { Buffer } from 'node:buffer'
import { pdfPages } from './pdf-text.mjs'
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
  await page.getByLabel('Search collection').fill('Vue Entry Example')
  await expect(page.getByRole('button', { name: 'Vue Entry Example', exact: true })).toBeVisible()
})

test('Vue combines filters, sorts results and persists reading status', async ({ page, request }) => {
  await seedWorks(request, [
    { ...base, title: 'Vue Filter Alpha', year: '2000', category: 'Stories' },
    { ...base, title: 'Vue Filter Beta', year: '1900', category: 'Stories' },
    { ...base, title: 'Vue Filter Gamma', year: '1950', category: 'Novel' },
  ])

  await page.goto('/vue.html')
  await page.getByLabel('Search collection').fill('Vue Filter')
  await page.getByRole('combobox', { name: 'Category' }).selectOption('Stories')
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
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
  await page.getByLabel('Search collection').fill('Vue Filter')
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  await page.getByText('More filters', { exact: true }).click()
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
  await page.getByLabel('Search collection').fill(title)
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  await page.getByText('More filters', { exact: true }).click()
  await page.getByRole('combobox', { name: 'Century' }).selectOption('19')
  await page.getByRole('combobox', { name: 'Page range' }).selectOption('between')
  await page.getByRole('spinbutton', { name: 'Minimum pages' }).fill('121')
  await expect(page.getByText('No results for “' + title + '”')).toBeVisible()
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
  await page.getByLabel('Search collection').fill(title)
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
    { ...base, title: 'Another work by the same author', author: 'Vue Explorer', year: '2000', category: 'Stories' },
  ])
  await page.goto('/vue.html')
  const search = page.getByLabel('Search collection')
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
  const getScrollPosition = () => page.evaluate(() => ({
    card: document.querySelector('[data-testid="collection-scroll"]').scrollTop,
    table: document.querySelector('[data-testid="collection-table-scroll"]').scrollTop,
    page: window.scrollY,
  }))
  const scrollPosition = await getScrollPosition()
  expect(scrollPosition.card + scrollPosition.table + scrollPosition.page).toBeGreaterThan(0)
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
  await expect.poll(getScrollPosition).toEqual(scrollPosition)

  await work.click()
  const rowAuthor = page.getByRole('button', { name: 'Filter current results by author: Vue Explorer' }).first()
  await rowAuthor.click()
  const rowBack = page.getByRole('button', { name: 'Back to previous results' })
  await expect(rowBack).toBeHidden()
  await expect(search).toHaveValue('Vue Explore Volume')
  await expect(page.getByRole('combobox', { name: 'Category' })).toHaveValue('Stories')
  await expect(page.getByRole('button', { name: 'Another work by the same author', exact: true })).toBeHidden()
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
  await expect(editor.getByLabel('Continent')).toHaveCount(0)
  await expect(editor.getByText(/Auto-detected: South America • South America/)).toBeVisible()
  await editor.getByLabel('Category').selectOption('Stories')
  await editor.getByLabel('Pages').fill('120')
  await editor.getByRole('button', { name: 'Save work' }).click()
  await expect(editor).toBeHidden()
  await expect(add).toBeFocused()
  const before = await (await request.get('/api/books')).json()
  const created = before.books.find(book => book.title === title)
  expect(created).toMatchObject({
    title, year: '1900', category: 'Stories', pages: 120,
    country: 'Brazil', region: 'South America', continent: 'South America',
  })

  await page.getByLabel('Search collection').fill(title)
  await page.getByRole('button', { name: 'Edit ' + title, exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Edit work' })
  await edit.getByLabel('Pages').fill('')
  await edit.getByLabel('Description').fill('Updated from Vue.')
  await edit.getByRole('button', { name: 'Save Changes' }).click()
  await expect(edit).toBeHidden()
  await page.reload()
  await page.getByLabel('Search collection').fill(title)
  await expect(page.getByRole('button', { name: title, exact: true })).toBeVisible()
  const after = await (await request.get('/api/books')).json()
  expect(after.books.filter(book => book.title === title)).toEqual([
    expect.objectContaining({ id: created.id, pages: '', description: 'Updated from Vue.' }),
  ])
})

test('Vue reviews invalid lines and duplicate choices in batch entry', async ({ page, request }) => {
  const title = 'Vue Batch Review Example'
  const work = title + ' by Example Author (Brazil, 1900), 120 p., Portuguese, Novel'
  await page.goto('/vue.html')
  const add = page.getByRole('button', { name: 'Add work', exact: true })
  const editor = page.getByRole('dialog', { name: 'Add work' })
  const input = editor.getByRole('textbox', { name: 'Works' })
  const review = editor.getByRole('button', { name: 'Review Batch' })
  await add.click()
  await editor.getByRole('button', { name: 'Batch add', exact: true }).click()
  await expect(input).toBeFocused()
  await input.fill(work + '\n\nBroken\n' + work)
  await expect(editor.getByRole('alert')).toContainText('line 3')
  await expect(editor.getByRole('status')).toContainText('line 4')
  await expect(editor.getByRole('button', { name: 'Add Batch', exact: true })).toBeDisabled()
  await input.fill(work + '\n' + work)
  await editor.getByLabel('Category for all').selectOption('Stories')
  await review.click()
  await expect(editor.getByRole('heading', { name: 'Duplicate Books Detected' })).toBeFocused()
  await expect(editor.getByRole('cell', { name: '2', exact: true })).toBeVisible()
  await editor.getByRole('button', { name: 'Go Back & Edit' }).click()
  await expect(input).toHaveValue(work + '\n' + work)
  await expect(input).toBeFocused()
  await review.click()
  await editor.getByRole('button', { name: 'Add Non-Duplicates Only (1)' }).click()
  await expect(editor).toBeHidden()

  await add.click()
  await editor.getByRole('button', { name: 'Batch add', exact: true }).click()
  await input.fill(work)
  await review.click()
  await expect(editor.getByRole('button', { name: /Add Non-Duplicates Only/ })).toHaveCount(0)
  await editor.getByRole('button', { name: 'Add All Anyway (1)' }).click()
  await expect(editor).toBeHidden()
  await page.reload()
  await page.getByLabel('Search collection').fill(title)
  await expect(page.getByRole('button', { name: title, exact: true })).toHaveCount(2)
  const { books } = await (await request.get('/api/books')).json()
  expect(books.filter(book => book.title === title).map(book => book.category).sort()).toEqual(['Novel', 'Stories'])
})

test('Vue recovers a batch draft after reload and clears it on discard', async ({ page }) => {
  await page.goto('/vue.html')
  await page.getByRole('button', { name: 'Add work', exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Add work' })
  await editor.getByRole('button', { name: 'Batch add', exact: true }).click()
  const text = 'Vue Draft Batch by Example Author (Brazil, 1900), 120 p., Portuguese'
  await editor.getByRole('textbox', { name: 'Works' }).fill(text)
  await editor.getByLabel('Category for all').selectOption('Stories')
  await page.reload()
  await expect(editor.getByText('Draft recovered from this tab.')).toBeVisible()
  await expect(editor.getByRole('textbox', { name: 'Works' })).toHaveValue(text)
  await expect(editor.getByLabel('Category for all')).toHaveValue('Stories')
  const confirm = page.waitForEvent('dialog').then(dialog => dialog.accept())
  await Promise.all([confirm, editor.getByRole('button', { name: 'Cancel', exact: true }).click()])
  await expect(editor).toBeHidden()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Add work', exact: true })).toBeVisible()
  await expect(editor).toBeHidden()
})

test('Vue reconciles a conflicted edit and requires explicit review before saving', async ({ page, request }) => {
  const title = 'Vue Draft Conflict'
  await seedWorks(request, [{ ...base, title, year: '1900', category: 'Stories' }])
  await page.goto('/vue.html')
  await page.getByLabel('Search collection').fill(title)
  await page.getByRole('button', { name: 'Edit ' + title, exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Edit work' })
  await editor.getByLabel('Publication year').fill('1901')
  const snapshot = await (await request.get('/api/books')).json()
  const original = snapshot.books.find(book => book.title === title)
  const update = await request.post('/api/books', { data: {
    revision: snapshot.revision, action: 'edit',
    books: [{ ...original, year: '1902', description: 'Changed in another tab' }],
  } })
  expect(update.ok()).toBe(true)

  await editor.getByRole('button', { name: 'Save Changes' }).click()
  await editor.getByRole('button', { name: 'Reload and recover draft' }).click()
  const conflicts = editor.getByRole('region', { name: 'Conflicting edits' })
  await expect(conflicts).toContainText('year · Saved: 1902 · Draft: 1901')
  await expect(editor.getByLabel('Description')).toHaveValue('Changed in another tab')
  const save = editor.getByRole('button', { name: 'Save Changes' })
  await expect(save).toBeDisabled()
  await conflicts.getByRole('checkbox').check()
  await save.click()
  await expect(editor).toBeHidden()
  await page.reload()
  await page.getByLabel('Search collection').fill(title)
  await expect(page.getByRole('button', { name: title, exact: true })).toBeVisible()
  await expect(editor).toBeHidden()
  const final = await (await request.get('/api/books')).json()
  expect(final.books.find(book => book.id === original.id)).toMatchObject({
    year: '1901', description: 'Changed in another tab',
  })
})

test('React and Vue round-trip drafts with confirmed and pending tags kept separate', async ({ page, request }) => {
  const title = 'Draft from React with tags'
  await page.goto('/')
  await page.getByRole('button', { name: 'Add work', exact: true }).click()
  const reactEditor = page.getByRole('dialog', { name: 'Add work' })
  await reactEditor.getByLabel(/^Title/).fill(title)
  await reactEditor.getByLabel(/^Author/).fill('Example Author')
  await reactEditor.getByLabel(/^Publication year/).fill('1900')
  await reactEditor.getByLabel(/^Country/).fill('Brazil')
  const reactTags = reactEditor.getByLabel('Tags', { exact: true })
  await reactTags.fill('Committed!')
  await reactEditor.getByRole('button', { name: 'Add', exact: true }).click()
  await reactTags.fill('pending tag')
  await page.goto('/vue.html')
  const vueEditor = page.getByRole('dialog', { name: 'Add work' })
  await expect(vueEditor.getByText('Draft recovered from this tab.')).toBeVisible()
  await expect(vueEditor.getByLabel('Title', { exact: true })).toHaveValue(title)
  await expect(vueEditor.getByLabel('Author', { exact: true })).toHaveValue('Example Author')
  await expect(vueEditor.getByLabel('Tags', { exact: true })).toHaveValue('pending tag')
  await expect(vueEditor.getByRole('button', { name: 'Remove tag committed' })).toBeVisible()
  await vueEditor.getByRole('button', { name: 'Save work', exact: true }).click()
  await expect(vueEditor).toBeHidden()
  const { books } = await (await request.get('/api/books')).json()
  expect(books.find(book => book.title === title)).toMatchObject({ tags: ['committed'] })

  const vueTitle = 'Draft from Vue with tags'
  await page.getByRole('button', { name: 'Add work', exact: true }).click()
  const nextVueEditor = page.getByRole('dialog', { name: 'Add work' })
  await nextVueEditor.getByLabel('Title', { exact: true }).fill(vueTitle)
  await nextVueEditor.getByLabel('Author', { exact: true }).fill('Example Author')
  await nextVueEditor.getByLabel('Publication year', { exact: true }).fill('1950')
  await nextVueEditor.getByLabel('Country', { exact: true }).fill('Brazil')
  const nextVueTags = nextVueEditor.getByLabel('Tags', { exact: true })
  await nextVueTags.fill('Vue-Committed!')
  await nextVueEditor.getByRole('button', { name: 'Add', exact: true }).click()
  await nextVueTags.fill('pending from Vue')

  await page.goto('/')
  const reactRecoveredEditor = page.getByRole('dialog', { name: 'Add work' })
  await expect(reactRecoveredEditor.getByText('Draft recovered from this tab.')).toBeVisible()
  await expect(reactRecoveredEditor.getByLabel('Title', { exact: true })).toHaveValue(vueTitle)
  await expect(reactRecoveredEditor.getByLabel('Tags', { exact: true })).toHaveValue('pending from Vue')
  await expect(reactRecoveredEditor.getByRole('button', { name: 'Remove tag vue-committed' })).toBeVisible()
  await reactRecoveredEditor.getByRole('button', { name: 'Save work', exact: true }).click()
  await expect(reactRecoveredEditor).toBeHidden()
  const final = await (await request.get('/api/books')).json()
  expect(final.books.find(book => book.title === vueTitle)).toMatchObject({ tags: ['vue-committed'] })
})

test('Vue exports filtered works and statistics, and reviews a selective CSV update', async ({ page, request, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const title = 'Vue Export Zéfiro'
  await seedWorks(request, [
    { ...base, title, year: '1900', pages: 120, category: 'Stories' },
    { ...base, title: 'Vue Export Outside', year: '1950', category: 'Novel' },
  ])
  const before = await (await request.get('/api/books')).json()
  const book = before.books.find(work => work.title === title)
  await page.goto('/vue.html')
  await page.getByLabel('Search collection').fill('Vue Export Zefiro')
  const button = name => page.getByRole('button', { name, exact: true })
  async function download(menu, action) {
    const trigger = menu === 'Settings' ? page.getByLabel('Settings') : page.getByText(menu, { exact: true })
    await trigger.click()
    const [file] = await Promise.all([page.waitForEvent('download'), button(action).click()])
    return readFile(await file.path())
  }
  const csv = (await download('Export', 'CSV')).toString()
  expect(csv).toContain('Title,Author,Year,Country,OriginalLanguage,Pages,Category')
  expect(csv).toContain('Vue Export Zéfiro,Example Author,1900,Brazil,Portuguese,120,Stories')
  expect(csv).not.toContain('Vue Export Outside')
  const markdown = (await download('Export', 'Download Markdown list')).toString()
  expect(markdown).toContain('Vue Export Zéfiro by Example Author (Brazil, 1900), 120 p., Portuguese, Stories')
  await page.getByText('Export', { exact: true }).click()
  await button('Copy Markdown list').click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(markdown)
  expect((await download('Export', 'Statistics as Markdown')).toString()).toContain('Total Works**: 1')
  const pdf = (await pdfPages(await download('Export', 'Statistics as PDF'))).join(' ')
  expect(pdf).toContain('1 Total works')
  expect(pdf).toContain('Search (title or author): Vue Export Zefiro')
  expect((await download('Settings', 'Export full catalog CSV')).toString()).toContain('Vue Export Outside')

  const file = page.getByLabel('Choose CSV updates')
  async function upload(text) {
    await file.setInputFiles({ name: 'updates.csv', mimeType: 'text/csv', buffer: Buffer.from(text) })
  }
  await upload('ID,Pages\n9999999,160')
  const review = page.getByRole('dialog', { name: 'Review CSV updates' })
  await expect(review.getByRole('alert')).toContainText('Unknown ID')
  await expect(review.getByRole('button', { name: 'Apply updates' })).toBeDisabled()
  await review.getByRole('button', { name: 'Cancel' }).click()

  await upload('ID,Pages,Category,Author\n' + book.id + ',160,[CLEAR],')
  await expect(review.getByText('Current: 120')).toBeVisible()
  await expect(review.getByText('Proposed: 160')).toBeVisible()
  await expect(review.getByText('Clear field')).toBeVisible()
  await review.getByRole('button', { name: 'Apply updates' }).click()
  await expect(review).toBeHidden()
  await page.reload()
  await page.getByLabel('Search collection').fill('Vue Export Zefiro')
  await expect(button(title)).toBeVisible()
  const after = await (await request.get('/api/books')).json()
  expect(after.books.find(work => work.id === book.id)).toMatchObject({
    title, pages: 160, category: '', author: 'Example Author',
  })
  expect(after.books.find(work => work.title === 'Vue Export Outside')).toEqual(
    before.books.find(work => work.title === 'Vue Export Outside'),
  )
})

test('Vue keeps Collection controls and menus within the viewport in both themes', async ({ page, request }, testInfo) => {
  await seedWorks(request, [{
    ...base, title: 'Layout Example with a Longer Title', year: '1900', category: 'Stories',
    author: 'An Author with a Particularly Long Name for the Filter',
  }])
  for (const theme of ['light', 'dark']) {
    for (const [width, height] of [[1366, 768], [820, 680], [375, 812]]) {
      await page.setViewportSize({ width, height })
      await page.goto('/vue.html')
      await page.evaluate(theme => localStorage.setItem('books_library_theme', theme), theme)
      await page.reload()
      const add = page.getByRole('button', { name: 'Add work', exact: true })
      await expect(add).toBeVisible()
      await expect(page.getByLabel('Search collection')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      for (const name of ['Settings', 'Export']) {
        const summary = name === 'Settings' ? page.getByLabel('Settings') : page.getByText(name, { exact: true })
        await summary.click()
        const action = page.getByRole('button', { name: name === 'Settings' ? 'Export full catalog CSV' : 'Download Markdown list' })
        await expect(action).toBeVisible()
        const rect = await action.boundingBox()
        expect(rect.x).toBeGreaterThanOrEqual(0)
        expect(rect.x + rect.width).toBeLessThanOrEqual(width)
        await page.keyboard.press('Escape')
        await expect(summary).toBeFocused()
      }
      if (width === 375) {
        const filters = page.getByRole('button', { name: 'Filters', exact: true })
        await expect(page.getByRole('combobox', { name: 'Global category' })).toBeVisible()
        await filters.click()
        await expect(page.getByRole('combobox', { name: 'Country' })).toBeVisible()
        await filters.click()
        await page.getByRole('combobox', { name: 'Sort by' }).selectOption('year')
        await page.getByRole('button', { name: 'Sort descending' }).click()
        await expect(page.getByRole('button', { name: 'Sort ascending' })).toBeVisible()
        await expect(page.getByRole('columnheader', { name: 'Year' })).toBeHidden()
      }
      if (width === 375 || width === 1366) {
        await page.screenshot({ path: testInfo.outputPath(theme + '-' + width + '.png') })
      }
    }
  }
})

test('Vue navigates between Collection, Overview and Atlas and opens their selections', async ({ page, request }) => {
  const title = 'Vue Tab Navigation'
  await seedWorks(request, [{ ...base, title, author: 'Vue Tab Author', year: '1900', category: 'Stories' }])
  await page.goto('/vue.html')
  const nav = page.getByRole('navigation', { name: 'Main' })
  const tab = name => nav.getByRole('button', { name, exact: true })
  await expect(tab('Collection')).toHaveAttribute('aria-current', 'page')
  await page.getByLabel('Search collection').fill('existing query')
  await tab('Overview').click()
  const overview = page.getByRole('region', { name: 'Overview' })
  await expect(overview).toBeVisible()
  await overview.getByRole('searchbox', { name: 'Search authors' }).fill('Vue Tab Author')
  await expect(overview.getByRole('row').nth(1)).toContainText('1')
  await tab('Atlas').click()
  const atlas = page.getByRole('region', { name: 'Atlas' })
  await expect(atlas.getByLabel('World map')).toBeVisible()
  await atlas.getByRole('combobox', { name: 'Atlas country' }).selectOption('Brazil')
  await atlas.getByRole('searchbox', { name: 'Filter works in country' }).fill(title)
  await atlas.getByRole('button', { name: 'View in Collection (1)' }).click()
  await expect(tab('Collection')).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('button', { name: title, exact: true })).toBeVisible()
  await expect(page.getByRole('table', { name: 'Works in collection' }).getByRole('row')).toHaveCount(2)
  await tab('Overview').click()
  await expect(overview.getByRole('searchbox', { name: 'Search authors' })).toHaveValue('Vue Tab Author')
  await overview.getByRole('button', { name: 'View author Vue Tab Author in Collection (1)' }).click()
  await expect(page.getByRole('table', { name: 'Works in collection' }).getByRole('row')).toHaveCount(2)
})
