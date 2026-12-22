import { Buffer } from 'node:buffer'
import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { pdfPages } from './pdf-text.mjs'

async function download(page, action, encoding = 'utf8') {
  const [file] = await Promise.all([page.waitForEvent('download'), action.click()])
  return { name: file.suggestedFilename(), content: await readFile(await file.path(), encoding) }
}

test.use({ hasTouch: true })

test('exports work lists, statistics and catalog data from their respective scopes', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await page.getByRole('button', { name: 'Add work', exact: true }).click()
  await page.getByRole('button', { name: 'Batch add', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Add work' })
  await dialog.getByRole('textbox', { name: 'Works' }).fill([
    'Export Zéfiro by Audit Author (Brazil, 1900), 123 p., Portuguese',
    'Export Aurora by Audit Author (Brazil, 1920), Portuguese',
    'Separate Work by Other Author (France, 2000), French'
  ].join('\n'))
  await dialog.getByLabel('Category for all').selectOption('Novel')
  await dialog.getByRole('button', { name: 'Add Batch' }).click()
  await expect(dialog).toBeHidden()

  await page.getByRole('button', { name: 'Edit Export Aurora' }).click()
  const editor = page.getByRole('dialog', { name: 'Edit work' })
  await editor.getByLabel('Original language').fill('')
  await editor.getByRole('button', { name: 'Save Changes' }).click()
  await expect(editor).toBeHidden()

  let exportedMarkdown
  await test.step('Collection exports only the matching works', async () => {
    await page.getByRole('textbox', { name: 'Search collection' }).fill('Export')
    const action = page.getByTestId('collection-scroll').getByLabel('Export', { exact: true })
    const exportFromMenu = async (name, encoding) => {
      await action.click()
      return download(page, page.getByRole('button', { name, exact: true }), encoding)
    }

    await action.click()
    const csvButton = page.getByRole('button', { name: 'CSV', exact: true })
    const details = page.locator('#vue-works-csv-fields')
    const menuDescription = await details.innerText()
    const csv = await download(page, csvButton)
    const header = csv.content.split('\r\n')[0]
    expect(menuDescription).toContain(`${header.split(',').length} columns`)
    expect(csv).toEqual({
      name: 'library_filtered.csv',
      content: '\uFEFFTitle,Author,Year,Country,OriginalLanguage,Pages,Category\r\nExport Aurora,Audit Author,1920,Brazil,,,Novel\r\nExport Zéfiro,Audit Author,1900,Brazil,Portuguese,123,Novel'
    })

    const markdown = await exportFromMenu('Download Markdown list')
    exportedMarkdown = markdown.content
    expect(markdown.name).toBe('library_filtered.md')
    expect(markdown.content).toContain('Export Zéfiro by Audit Author (Brazil, 1900), 123 p., Portuguese, Novel')
    expect(markdown.content).not.toContain('Separate Work')
    await action.click()
    await page.getByRole('button', { name: 'Copy Markdown list', exact: true }).click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(markdown.content)

    const stats = await exportFromMenu('Statistics as Markdown')
    expect(stats.content).toContain('**Total Works**: 2')
    expect(stats.content).toContain('- Audit Author: 2')
    await action.click()
    await page.getByRole('button', { name: 'Copy statistics as Markdown' }).click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(stats.content)

    const statsPdf = await exportFromMenu('Statistics as PDF', 'latin1')
    expect(statsPdf.content).toMatch(/^%PDF-/)
    const [summary] = await pdfPages(Buffer.from(statsPdf.content, 'latin1'))
    expect(summary).toContain('2 Total works')
    expect(summary).toContain('Audit Author 2 100%')
  })

  const settings = page.getByLabel('Settings', { exact: true })
  const submitCsv = async ({ name, content }) => {
    await settings.click()
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByRole('button', { name: 'Update works from CSV' }).click()
    ])
    await chooser.setFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(content) })
  }
  let catalog
  let catalogCount
  await test.step('Settings exports the entire catalog', async () => {
    await settings.click()
    catalog = await download(page, page.getByRole('button', { name: 'Export full catalog CSV' }))
    expect(catalog.name).toBe('biblios_catalog.csv')
    catalogCount = catalog.content.trim().split('\r\n').length - 1
    expect(catalogCount).toBeGreaterThanOrEqual(3)
    expect(catalog.content).toContain('Separate Work')
  })

  await test.step('Overview downloads table results and category-wide statistics', async () => {
    await page.getByRole('button', { name: 'Overview', exact: true }).click()
    await page.getByRole('searchbox', { name: 'Search authors' }).fill('Audit Author')
    const menu = page.getByRole('region', { name: 'Explore the canon' }).getByText('Export', { exact: true })
    await menu.click()
    const csv = await download(page, page.getByRole('button', { name: 'Download indicator CSV' }))
    expect(csv.content).toBe('\uFEFFAuthors,Works\r\nAudit Author,2')
    await menu.click()
    const stats = await download(page, page.getByRole('button', { name: 'Statistics as Markdown', exact: true }))
    expect(stats.content).toContain('Full canon')
    expect(stats.content).toContain(`**Total Works**: ${catalogCount}`)
  })

  await test.step('Atlas uses the work-list schema and Settings rejects the partial CSV', async () => {
    await page.getByRole('button', { name: 'Atlas', exact: true }).click()
    await page.getByLabel('Atlas country').selectOption('Brazil')
    await page.getByRole('searchbox', { name: 'Filter works in country' }).fill('Zéfiro')
    const atlas = await download(page, page.getByRole('button', { name: 'Export matching works' }))
    expect(atlas.content).toBe(
      '\uFEFFTitle,Author,Year,Country,OriginalLanguage,Pages,Category\r\nExport Zéfiro,Audit Author,1900,Brazil,Portuguese,123,Novel'
    )

    await submitCsv(atlas)
    await expect(page.getByText(/Missing ID/)).toBeVisible()
    await page.getByRole('button', { name: 'Cancel' }).click()
  })

  await test.step('export and settings controls work with touch and keyboard at each width', async () => {
    for (const [width, height] of [[1366, 768], [820, 680], [375, 812]]) {
      await page.setViewportSize({ width, height })
      for (const theme of ['light', 'dark']) {
        const html = page.locator('html')
        if ((await html.getAttribute('data-bs-theme')) !== theme) {
          await settings.tap()
          await page.getByRole('button', { name: `Use ${theme} theme` }).tap()
          await page.keyboard.press('Escape')
        }
        await expect(html).toHaveAttribute('data-bs-theme', theme)
        await page.getByRole('button', { name: 'Collection', exact: true }).tap()
        await page.getByTestId('collection-scroll').getByLabel('Export', { exact: true }).tap()
        await expect(page.getByRole('button', { name: 'CSV', exact: true })).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(page.getByRole('button', { name: 'CSV', exact: true })).toBeHidden()

        await page.getByRole('button', { name: 'Overview', exact: true }).tap()
        await page.getByRole('region', { name: 'Explore the canon' }).getByText('Export', { exact: true }).tap()
        await expect(page.getByRole('button', { name: 'Download indicator CSV' })).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(page.getByRole('button', { name: 'Download indicator CSV' })).toBeHidden()

        await page.getByRole('button', { name: 'Atlas', exact: true }).tap()
        const map = page.getByLabel('World map', { exact: true })
        const initial = await map.getAttribute('viewBox')
        await page.getByTitle('Zoom In', { exact: true }).tap()
        await expect(map).not.toHaveAttribute('viewBox', initial)
        await page.getByTitle('Reset View', { exact: true }).tap()
        await expect(map).toHaveAttribute('viewBox', initial)
        await page.getByLabel('Atlas country').selectOption('Brazil')
        await expect(page.getByRole('button', { name: 'Export matching works' })).toBeVisible()
        await page.getByRole('button', { name: 'Close country panel' }).tap()
      }
    }
  })

  await test.step('the exported Markdown can be saved through Batch add', async () => {
    await page.getByRole('button', { name: 'Collection', exact: true }).click()
    await page.getByRole('button', { name: 'Add work', exact: true }).click()
    await page.getByRole('button', { name: 'Batch add', exact: true }).click()
    await dialog.getByRole('textbox', { name: 'Works' }).fill(exportedMarkdown)
    await expect(dialog.getByRole('status')).toContainText('2 valid entries')
    await dialog.getByRole('button', { name: 'Review Batch' }).click()
    await dialog.getByRole('button', { name: 'Add All Anyway (2)' }).click()
    await expect(dialog).toBeHidden()

    await page.getByTestId('collection-scroll').getByLabel('Export', { exact: true }).click()
    const csv = await download(page, page.getByRole('button', { name: 'CSV', exact: true }))
    const rows = csv.content.split('\r\n').slice(1)
    expect(rows.filter(row => row === 'Export Zéfiro,Audit Author,1900,Brazil,Portuguese,123,Novel')).toHaveLength(2)
    expect(rows.filter(row => row === 'Export Aurora,Audit Author,1920,Brazil,,,Novel')).toHaveLength(2)
  })

  await test.step('preview, cancel and apply selective edits by ID', async () => {
    const rows = catalog.content.split('\r\n')
    const idFor = title => rows.find(row => row.startsWith(title + ',')).split(',').at(-1)
    const first = idFor('Export Zéfiro')
    const second = idFor('Export Aurora')
    const review = page.getByRole('dialog', { name: 'Review CSV updates' })
    const apply = review.getByRole('button', { name: 'Apply updates' })
    const upload = content => submitCsv({ name: 'pages.csv', content })
    await upload(`ID,Pages\n${first},500\n${first},501\n999999,400`)
    await expect(review.getByRole('alert')).toContainText('Repeated ID')
    await expect(review.getByRole('alert')).toContainText('Unknown ID')
    await expect(apply).toBeDisabled()
    await page.keyboard.press('Escape')
    await upload(`ID,Pages,FinishedOn\n${first},0,\n${second},,2026-01-02`)
    await expect(review.getByRole('alert')).toContainText('Invalid page count')
    await expect(review.getByRole('alert')).toContainText('must be marked as read')
    await expect(apply).toBeDisabled()
    await page.keyboard.press('Escape')
    await upload(`ID,Pages
${first},123`)
    await expect(review.getByText('No changes to apply.')).toBeVisible()
    await expect(apply).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(review).toBeHidden()
    const edits = `ID,Pages,Category\n${first},500,\n${second},320,[CLEAR]`
    await upload(edits)
    await expect(review).toContainText('Current: 123')
    await expect(review).toContainText('Clear field')
    await review.getByRole('button', { name: 'Cancel' }).click()
    await upload(edits)
    await expect(review).toContainText('Current: 123')
    const [savedResponse] = await Promise.all([
      page.waitForResponse(response => response.url().endsWith('/api/books') && response.request().method() === 'POST'),
      apply.click(),
    ])
    expect(savedResponse.ok(), await savedResponse.text()).toBe(true)
    await expect(review).toBeHidden()
    await page.reload()
    await settings.click()
    const after = await download(page, page.getByRole('button', { name: 'Export full catalog CSV' }))
    const saved = after.content.split('\r\n')
    expect(saved.find(row => row.endsWith(',' + first)).split(',').slice(8, 12)).toEqual(['500', '', '', 'Novel'])
    expect(saved.find(row => row.endsWith(',' + second)).split(',').slice(8, 12)).toEqual(['320', '', '', ''])
    expect(saved).toContain(rows.find(row => row.startsWith('Separate Work,')))

    await upload(`ID,Pages\n${first},700`)
    await expect(review).toContainText('Current: 500')
    const other = await context.newPage()
    await other.goto('/')
    await other.getByRole('checkbox', { name: 'Mark Separate Work as read' }).click()
    await expect(other.getByRole('checkbox', { name: 'Mark Separate Work as read' })).toBeChecked()
    await apply.click()
    await expect(review.getByRole('alert')).toContainText('Could not apply this CSV')
    await other.close()
  })
})
