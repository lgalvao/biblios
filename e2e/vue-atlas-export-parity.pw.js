import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { pdfPages } from './pdf-text.mjs'

const works = [
  { title: 'Atlas CSV Zulu', author: 'Atlas CSV Author', year: '2020', country: 'Canada', region: 'Northern America', continent: 'North America', originalLanguage: 'English', category: 'Stories', pages: 200 },
  { title: 'Atlas CSV Alpha', author: 'Atlas CSV Author', year: '2010', country: 'Canada', region: 'Northern America', continent: 'North America', originalLanguage: 'English', category: 'Stories', pages: 120 },
  { title: 'Atlas French Maple', author: 'Maple Author', year: '2005', country: 'French Canada', region: 'Northern America', continent: 'North America', originalLanguage: 'French', category: 'Stories', pages: 150 },
].map(work => ({ ...work, description: '', tags: [], read: false }))

async function seedWorks(request) {
  const response = await request.get('/api/books')
  expect(response.ok()).toBe(true)
  const { revision } = await response.json()
  const saved = await request.post('/api/books', { data: { revision, action: 'add', books: works } })
  expect(saved.ok()).toBe(true)
}

async function download(page, button) {
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()])
  return { name: file.suggestedFilename(), path: await file.path() }
}

test('React and Vue match Atlas related-country selection, CSV order, PDF text and Markdown import', async ({ page, request }) => {
  await seedWorks(request)
  await page.setViewportSize({ width: 1366, height: 768 })

  const parity = {}
  for (const app of [
    { name: 'React', route: '/' },
    { name: 'Vue', route: '/vue.html' },
  ]) {
    await page.goto(app.route)
    await page.getByRole('button', { name: 'Atlas', exact: true }).click()
    await page.getByLabel('Atlas country').selectOption('Canada')

    const canada = page.getByRole('dialog', { name: /Canada/ })
    await expect(canada.getByRole('button', { name: /French Canada \(\d+\)/ })).toBeVisible()
    await canada.getByRole('searchbox', { name: 'Filter works in country' }).fill('Atlas CSV')
    await canada.getByRole('button', { name: 'Year', exact: true }).click()
    await expect(canada.getByRole('row').nth(1)).toContainText('Atlas CSV Alpha')
    await canada.getByRole('button', { name: 'Year', exact: true }).click()
    await expect(canada.getByRole('row').nth(1)).toContainText('Atlas CSV Zulu')

    const atlasCsv = await download(page, canada.getByRole('button', { name: 'Export matching works' }))
    const atlasCsvText = (await readFile(atlasCsv.path)).toString()
    expect(atlasCsv.name).toBe('Canada_books.csv')
    expect(atlasCsvText).toBe([
      '\uFEFFTitle,Author,Year,Country,OriginalLanguage,Pages,Category',
      'Atlas CSV Zulu,Atlas CSV Author,2020,Canada,English,200,Stories',
      'Atlas CSV Alpha,Atlas CSV Author,2010,Canada,English,120,Stories',
    ].join('\r\n'))

    await canada.getByRole('button', { name: /French Canada \(\d+\)/ }).click()
    const related = page.getByRole('dialog', { name: /French Canada/ })
    await expect(related.getByRole('row').nth(1)).toContainText('Atlas French Maple')

    await page.getByRole('button', { name: 'Collection', exact: true }).click()
    await page.getByLabel('Search collection').fill('Atlas CSV')
    const exports = app.name === 'React'
      ? page.getByRole('button', { name: 'Export', exact: true })
      : page.getByText('Export', { exact: true })
    await exports.click()
    const markdown = await download(page, page.getByRole('button', { name: 'Download Markdown list' }))
    const markdownText = (await readFile(markdown.path)).toString()
    expect(markdownText).toContain('Atlas CSV Alpha by Atlas CSV Author (Canada, 2010), 120 p., English, Stories')
    expect(markdownText).toContain('Atlas CSV Zulu by Atlas CSV Author (Canada, 2020), 200 p., English, Stories')

    await page.getByRole('button', { name: 'Add work', exact: true }).click()
    const editor = page.getByRole('dialog', { name: 'Add work' })
    await editor.getByRole('button', { name: 'Batch add', exact: true }).click()
    await editor.getByRole('textbox', { name: 'Works' }).fill(markdownText)
    await expect(editor.getByRole('status')).toContainText('2 valid entries')
    await editor.getByRole('button', { name: 'Review Batch' }).click()
    await expect(editor.getByRole('heading', { name: /Duplicate Books Detected/ })).toBeFocused()
    await expect(editor.getByRole('button', { name: 'Add All Anyway (2)' })).toBeVisible()
    await editor.getByRole('button', { name: 'Go Back & Edit' }).click()
    page.once('dialog', dialog => dialog.accept())
    await editor.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(editor).toBeHidden()

    await page.getByLabel('Search collection').fill('Atlas CSV')
    await exports.click()
    const pdf = await download(page, page.getByRole('button', { name: 'Statistics as PDF' }))
    const pdfText = (await pdfPages(await readFile(pdf.path))).join('\n')
    expect(pdfText).toContain('2 Total works')
    expect(pdfText).toContain('Search (title or author): Atlas CSV')

    parity[app.name] = { atlasCsvText, markdownText, pdfText }
  }

  expect(parity.React.atlasCsvText).toBe(parity.Vue.atlasCsvText)
  expect(parity.React.markdownText).toBe(parity.Vue.markdownText)
  expect(parity.React.pdfText).toBe(parity.Vue.pdfText)
})
