import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

const base = {
  country: 'Brazil', region: 'South America', continent: 'South America',
  originalLanguage: 'Portuguese', description: '', pages: 120, tags: [], read: false,
}

async function seedWorks(request) {
  const response = await request.get('/api/books')
  expect(response.ok()).toBe(true)
  const { revision } = await response.json()
  const saved = await request.post('/api/books', { data: {
    revision,
    action: 'add',
    books: [
      { ...base, title: 'Parity Story Alpha', author: 'Parity Author', year: '1900', category: 'Parity Stories' },
      { ...base, title: 'Parity Story Beta', author: 'Parity Author', year: '2000', category: 'Parity Stories' },
      { ...base, title: 'Parity Story Echo', author: 'Parity Echo Author', country: 'Japan', region: 'Eastern Asia', continent: 'Asia', year: '1988', category: 'Parity Stories' },
      { ...base, title: 'Parity Story Echo', author: 'Parity Echo Writer', country: 'Japan', region: 'Eastern Asia', continent: 'Asia', year: '1992', category: 'Parity Stories' },
      { ...base, title: 'Parity Novel Outside', author: 'Parity Other', country: 'France', region: 'Western Europe', continent: 'Europe', year: '1950', category: 'Parity Novel' },
    ],
  } })
  expect(saved.ok()).toBe(true)
}

async function seedSingleWork(request, title) {
  let response = await request.get('/api/books')
  expect(response.ok()).toBe(true)
  let catalog = await response.json()
  for (const { id } of catalog.books) {
    const removed = await request.post('/api/books', { data: {
      revision: catalog.revision,
      action: 'delete',
      books: [{ id }],
    } })
    expect(removed.ok()).toBe(true)
    response = await request.get('/api/books')
    expect(response.ok()).toBe(true)
    catalog = await response.json()
  }
  const saved = await request.post('/api/books', { data: {
    revision: catalog.revision,
    action: 'add',
    books: [{ ...base, title, author: 'Final Work Author', year: '2000', category: 'Undo Test' }],
  } })
  expect(saved.ok()).toBe(true)
}

async function collectionRows(page) {
  return page.getByTestId('collection-work-row').evaluateAll(rows => rows.map(row => ({
    id: Number(row.dataset.workId),
    title: row.dataset.workTitle,
    author: row.dataset.workAuthor,
  })))
}

test('React and Vue match Collection, Overview and Atlas flows and provide review screenshots', async ({ page, request }, testInfo) => {
  await seedWorks(request)
  await page.setViewportSize({ width: 1366, height: 768 })
  const parity = {}
  const mapDragViews = {}

  for (const app of [
    { name: 'React', route: '/', category: 'Category:' },
    { name: 'Vue', route: '/vue.html', category: 'Global category' },
  ]) {
    await page.goto(app.route)
    const collectionSearch = page.getByLabel('Search collection')
    await expect(collectionSearch).toBeVisible()
    await page.getByRole('combobox', { name: app.category }).selectOption('Parity Stories')
    await collectionSearch.fill('Parity Story')
    await expect(page.getByRole('button', { name: 'Parity Story Alpha', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Parity Story Beta', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Parity Story Echo', exact: true })).toHaveCount(2)
    await expect(page.getByRole('button', { name: 'Parity Novel Outside', exact: true })).toBeHidden()
    await expect(page.getByTestId('collection-result-count')).toHaveText('4 works')
    const filteredRows = await collectionRows(page)
    expect(filteredRows.map(({ title }) => title)).toEqual([
      'Parity Story Alpha', 'Parity Story Beta', 'Parity Story Echo', 'Parity Story Echo',
    ])
    expect(new Set(filteredRows.map(({ id }) => id)).size).toBe(4)
    const collectionCard = await page.getByTestId('collection-scroll').boundingBox()
    expect(collectionCard).not.toBeNull()
    parity[app.name] = { collectionCardHeight: collectionCard.height, filteredRows }
    await page.screenshot({ path: testInfo.outputPath(app.name.toLowerCase() + '-collection.png'), fullPage: true })

    await page.getByRole('button', { name: 'Overview', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Atlas', exact: true })).toBeVisible()
    const overview = app.name === 'React'
      ? page.getByTestId('overview-scroll')
      : page.getByRole('region', { name: 'Overview' })
    const authorSearch = overview.getByRole('searchbox', { name: 'Search authors' })
    await authorSearch.fill('Parity Author')
    await expect(overview.getByRole('row').nth(1)).toContainText('2')
    await page.screenshot({ path: testInfo.outputPath(app.name.toLowerCase() + '-overview.png'), fullPage: true })

    const exportButton = app.name === 'React'
      ? overview.getByText('Export', { exact: true })
      : overview.getByLabel('Export')
    await exportButton.click()
    const csvAction = overview.getByRole('button', { name: 'Download indicator CSV' })
    const [csv] = await Promise.all([page.waitForEvent('download'), csvAction.click()])
    const csvText = (await readFile(await csv.path())).toString()
    expect(csvText).toContain('Authors,Works')
    expect(csvText).toContain('Parity Author,2')

    await exportButton.click()
    const [stats] = await Promise.all([
      page.waitForEvent('download'),
      overview.getByRole('button', { name: 'Statistics as Markdown', exact: true }).click(),
    ])
    const statisticsMarkdown = (await readFile(await stats.path())).toString()
    expect(statisticsMarkdown).toContain('Total Works**: 4')
    parity[app.name] = { ...parity[app.name], indicatorsCsv: csvText, statisticsMarkdown }

    const authorGroup = overview.getByRole('button', { name: 'View author Parity Author in Collection (2)' })
    await authorGroup.click()
    await expect(page.getByRole('button', { name: 'Back to Overview' })).toBeVisible()
    await expect(page.getByTestId('collection-result-count')).toHaveText('2 works')
    const overviewRows = await collectionRows(page)
    expect(overviewRows.map(({ title }) => title)).toEqual(['Parity Story Alpha', 'Parity Story Beta'])
    expect(overviewRows.map(({ id }) => id)).toEqual(filteredRows.filter(({ author }) => author === 'Parity Author').map(({ id }) => id))
    parity[app.name].overviewRows = overviewRows
    await page.screenshot({ path: testInfo.outputPath(app.name.toLowerCase() + '-overview-selection.png'), fullPage: true })
    await page.getByRole('button', { name: 'Back to Overview' }).click()
    await expect(authorGroup).toBeFocused()

    await page.getByRole('button', { name: 'Atlas', exact: true }).click()
    const map = page.getByLabel('World map')
    const initialView = await map.getAttribute('viewBox')
    const zoomIn = app.name === 'React'
      ? page.getByTitle('Zoom In')
      : page.getByRole('button', { name: 'Zoom in map' })
    await zoomIn.click()
    await expect(map).not.toHaveAttribute('viewBox', initialView)
    const zoomedView = await map.getAttribute('viewBox')
    const mapBox = await map.boundingBox()
    await page.mouse.move(mapBox.x + mapBox.width / 2, mapBox.y + mapBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(mapBox.x + mapBox.width / 2 - 80, mapBox.y + mapBox.height / 2, { steps: 6 })
    await page.mouse.up()
    await expect(map).not.toHaveAttribute('viewBox', zoomedView)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    mapDragViews[app.name] = await map.getAttribute('viewBox')
    const resetMap = app.name === 'React'
      ? page.getByTitle('Reset View')
      : page.getByRole('button', { name: 'Reset map view' })
    await resetMap.click()
    await expect(map).toHaveAttribute('viewBox', initialView)
    await page.getByRole('combobox', { name: 'Atlas country' }).selectOption('Brazil')
    const country = page.getByRole('dialog', { name: /Brazil/ })
    await country.getByRole('searchbox', { name: 'Filter works in country' }).fill('Parity Story')
    await expect(country.getByRole('row').nth(1)).toContainText('Parity Story Alpha')
    await page.screenshot({ path: testInfo.outputPath(app.name.toLowerCase() + '-atlas.png'), fullPage: true })
    await country.getByRole('button', { name: 'Year', exact: true }).click()
    await country.getByRole('button', { name: 'Year', exact: true }).click()
    await expect(country.getByRole('row').nth(1)).toContainText('Parity Story Beta')
    await country.getByRole('button', { name: 'View in Collection (2)' }).click()
    await expect(page.getByTestId('collection-result-count')).toHaveText('2 works')
    const atlasRows = await collectionRows(page)
    expect(atlasRows.map(({ title }) => title)).toEqual(['Parity Story Alpha', 'Parity Story Beta'])
    parity[app.name].atlasRows = atlasRows
    await page.getByRole('button', { name: 'Back to Atlas' }).click()
    await expect(country.getByRole('searchbox', { name: 'Filter works in country' })).toHaveValue('Parity Story')
  }

  expect(parity.React.indicatorsCsv).toBe(parity.Vue.indicatorsCsv)
  expect(parity.React.statisticsMarkdown).toBe(parity.Vue.statisticsMarkdown)
  expect(parity.React.filteredRows).toEqual(parity.Vue.filteredRows)
  expect(parity.React.overviewRows).toEqual(parity.Vue.overviewRows)
  expect(parity.React.atlasRows).toEqual(parity.Vue.atlasRows)
  expect(mapDragViews.React).toBe(mapDragViews.Vue)
  expect(Math.abs(parity.React.collectionCardHeight - parity.Vue.collectionCardHeight)).toBeLessThanOrEqual(2)
})

test('React and Vue Atlas Editors share mapping changes with the local catalog', async ({ page, request }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem('books_library_theme', 'light'))
  const response = await request.get('/api/books')
  expect(response.ok()).toBe(true)
  const { revision } = await response.json()
  const saved = await request.post('/api/books', { data: {
    revision,
    action: 'add',
    books: [{
      ...base, title: 'Parity Mapping Work', author: 'Mapping Author', country: 'Parityland',
      continent: '', region: '', year: '2000', category: 'Mapping Test',
    }],
  } })
  expect(saved.ok()).toBe(true)

  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/vue.html')
  await page.addStyleTag({ content: '*, *::before, *::after { animation-duration: 0s !important; transition-duration: 0s !important; }' })
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'light')
  await page.getByLabel('Settings').click()
  await page.getByRole('button', { name: 'Atlas Editor' }).click()
  await expect(page.getByRole('heading', { name: 'Atlas Mapping Editor' })).toBeVisible()
  await page.getByRole('group', { name: 'Continents' }).getByRole('button', { name: 'EU', exact: true }).click()
  await page.getByRole('textbox', { name: 'New region name' }).fill('Parity Region')
  await page.getByRole('textbox', { name: 'New region name' }).press('Enter')
  await page.getByRole('textbox', { name: 'New country name' }).fill('Parityland')
  await page.getByRole('textbox', { name: 'New country name' }).press('Enter')
  await expect(page.getByRole('region', { name: 'Atlas Mapping Editor' }).getByText('Parityland', { exact: true })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('vue-mappings-before-alias.png'), fullPage: true })
  await page.getByRole('button', { name: 'Save Mappings' }).click()
  await expect(page.getByRole('status')).toContainText('Region mappings saved')

  let catalog = await (await request.get('/api/books')).json()
  expect(catalog.books.find(book => book.title === 'Parity Mapping Work')).toMatchObject({
    region: 'Parity Region', continent: 'Europe',
  })

  await page.goto('/')
  await page.addStyleTag({ content: '*, *::before, *::after { animation-duration: 0s !important; transition-duration: 0s !important; }' })
  await page.getByLabel('Settings').click()
  await page.getByRole('button', { name: 'Atlas Editor' }).click()
  await page.getByTestId('mapping-region-Parity Region').click()
  await expect(page.getByTestId('edit-country-Parityland')).toBeVisible()
  await page.getByPlaceholder('Alias (e.g. uk)').fill('parityland alias')
  await page.getByPlaceholder('Official country...').fill('Parityland')
  await page.getByPlaceholder('Official country...').press('Enter')
  await page.getByRole('button', { name: 'Save Mappings' }).click()
  await expect(page.getByText('"parityland alias"')).toBeVisible()
  const reactAliasSearch = page.getByPlaceholder('Search aliases...')
  await reactAliasSearch.fill('parityland alias')
  await page.getByRole('heading', { name: 'Atlas Mapping Editor' }).click()
  await expect(reactAliasSearch).not.toBeFocused()
  await expect(page.getByTestId('toast-notification')).toBeHidden()
  await page.screenshot({ path: testInfo.outputPath('react-mappings-after-alias.png'), fullPage: true })

  const regions = await (await request.get('/api/regions')).json()
  expect(regions.aliases['parityland alias']).toBe('Parityland')
  catalog = await (await request.get('/api/books')).json()
  expect(catalog.books.find(book => book.title === 'Parity Mapping Work')).toMatchObject({
    region: 'Parity Region', continent: 'Europe',
  })

  await page.goto('/vue.html')
  await page.addStyleTag({ content: '*, *::before, *::after { animation-duration: 0s !important; transition-duration: 0s !important; }' })
  await page.getByLabel('Settings').click()
  await page.getByRole('button', { name: 'Atlas Editor' }).click()
  await page.getByTestId('mapping-region-Parity Region').click()
  await expect(page.getByRole('region', { name: 'Atlas Mapping Editor' }).getByText('Parityland', { exact: true })).toBeVisible()
  await expect(page.getByText('"parityland alias"')).toBeVisible()
  const vueAliasSearch = page.getByPlaceholder('Search aliases...')
  await vueAliasSearch.fill('parityland alias')
  await page.getByRole('heading', { name: 'Atlas Mapping Editor' }).click()
  await expect(vueAliasSearch).not.toBeFocused()
  await page.screenshot({ path: testInfo.outputPath('vue-mappings-after-alias.png'), fullPage: true })

  for (const route of ['/', '/vue.html']) {
    await page.goto(route)
    await page.getByLabel('Settings').click()
    await page.getByRole('button', { name: 'Atlas Editor' }).click()
    await page.getByTestId('mapping-region-Parity Region').click()
    const confirmation = page.waitForEvent('dialog').then(dialog => dialog.accept())
    await Promise.all([confirmation, page.getByTestId('delete-country-Parityland').click()])
    await expect(page.getByTestId('delete-country-Parityland')).toBeHidden()
  }
})

test('React and Vue can undo deletion of the last work', async ({ page, request }, testInfo) => {
  for (const app of [
    { name: 'React', route: '/' },
    { name: 'Vue', route: '/vue.html' },
  ]) {
    const title = app.name + ' Final Work'
    await seedSingleWork(request, title)
    await page.goto(app.route)
    const work = page.getByRole('button', { name: title, exact: true })
    await expect(work).toBeVisible()
    await page.getByRole('button', { name: 'Delete ' + title }).click()
    await page.getByRole('button', { name: 'Confirm deletion of ' + title }).click()
    await expect(page.getByText('Collection is empty')).toBeVisible()
    await expect(work).toBeHidden()
    await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath(app.name.toLowerCase() + '-last-work-deleted.png'), fullPage: true })
    await page.getByRole('button', { name: 'Undo', exact: true }).click()
    await expect(work).toBeVisible()
    await page.reload()
    await expect(work).toBeVisible()
  }
})

test('React and Vue keep the Collection aligned at tablet and phone widths', async ({ page, request }, testInfo) => {
  await seedWorks(request)

  for (const [width, height] of [[820, 680], [375, 812]]) {
    const layout = {}
    await page.setViewportSize({ width, height })
    for (const app of [
      { name: 'React', route: '/' },
      { name: 'Vue', route: '/vue.html' },
    ]) {
      await page.goto(app.route)
      await expect(page.getByRole('button', { name: 'Collection', exact: true })).toBeVisible()
      await expect(page.getByLabel('Search collection')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Add work', exact: true })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)

      const collection = await page.getByTestId('collection-scroll').boundingBox()
      expect(collection).not.toBeNull()
      expect(collection.x).toBeGreaterThanOrEqual(0)
      expect(collection.x + collection.width).toBeLessThanOrEqual(width)
      layout[app.name] = { x: collection.x, width: collection.width, height: collection.height }
      await page.screenshot({
        path: testInfo.outputPath(`${app.name.toLowerCase()}-collection-${width}.png`),
        fullPage: true,
      })
    }

    expect(Math.abs(layout.React.x - layout.Vue.x)).toBeLessThanOrEqual(2)
    expect(Math.abs(layout.React.width - layout.Vue.width)).toBeLessThanOrEqual(2)
  }
})
