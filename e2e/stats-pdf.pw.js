import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { pdfPages } from './pdf-text.mjs'

test('exports a paginated statistics report with the selected scope and counts', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  const author = 'João Guimarães Rosa'
  const countries = [
    'Brazil', 'Japan', 'France', 'Portugal', 'Germany', 'Mexico', 'Argentina', 'Chile', 'Peru',
    'Colombia', 'Spain', 'Italy', 'Greece', 'Poland', 'Norway', 'Sweden', 'Finland', 'Denmark',
    'India', 'China', 'Vietnam', 'Indonesia', 'Egypt', 'Nigeria', 'Kenya', 'Australia',
    'Canada', 'USA', 'Uruguay', 'Paraguay', 'Bolivia', 'Ecuador', 'Belgium', 'Netherlands',
    'Switzerland', 'Austria', 'Lithuania', 'Latvia', 'Iceland', 'Ireland', 'Turkey', 'Georgia',
    'Romania', 'Bulgaria', 'Serbia', 'Croatia',
  ]
  await page.goto('/')
  await page.getByRole('button', { name: 'Add work', exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Add work' })
  await editor.getByRole('button', { name: 'Batch add' }).click()
  await editor.getByRole('textbox', { name: 'Works' }).fill([
    ...countries.map((country, index) => `PDF Study ${index} by ${author} (${country}, 1900), Portuguese`),
    'PDF Study 101 by Natsume Sōseki (Japan, 1906), Japanese',
    'PDF Study 102 by Natsume Sōseki (Japan, 1908), Japanese',
    'PDF Study 103 by Lev Tolstói (Russia, 1869), Russian',
    'PDF Study 104 by Lev Tolstói (Russia, 1878), Russian',
    'Outside the filter by Another Author (Brazil, 1950), Portuguese',
  ].join('\n'))
  await editor.getByRole('button', { name: 'Add Batch' }).click()
  await expect(editor).toBeHidden()
  await page.getByRole('textbox', { name: 'Search collection' }).fill('PDF Study')
  await page.getByLabel('Export', { exact: true }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Statistics as PDF', exact: true }).click(),
  ])
  const path = testInfo.outputPath('collection_statistics_report.pdf')
  await download.saveAs(path)
  const pages = await pdfPages(await readFile(path))
  expect(pages.length).toBeGreaterThan(1)
  expect(pages[0]).toContain('50 Total works')
  expect(pages[0]).toContain('Search (standard): PDF Study')
  expect(pages[0]).toContain('Share of total')
  expect(pages.slice(1).join(' ')).toContain('Works by Country (continued)')
  const text = pages.join(' ')
  expect(text).toContain('Works by Country')
  expect(text).toContain('Authors with two or more works')
  expect(text).toContain('João Guimarães Rosa 46 92%')
  expect(text).toContain('Natsume Sōseki 2 4%')
  expect(text).toContain('Lev Tolstói 2 4%')

  await test.step('opening an Overview selection resets the Collection scroll and restores focus on return', async () => {
    const table = page.getByTestId('collection-table-scroll')
    expect(await table.evaluate(element => { element.scrollTop = 250; return element.scrollTop })).toBeGreaterThan(0)
    await page.getByRole('button', { name: 'Overview', exact: true }).click()
    await page.getByRole('searchbox', { name: 'Search authors' }).fill(author)
    const trigger = page.getByRole('button', { name: 'View author João Guimarães Rosa in Collection (46)' })
    await trigger.click()
    await expect(page.getByTestId('collection-scroll')).toBeVisible()
    expect(await table.evaluate(element => element.scrollTop)).toBe(0)
    await page.getByTestId('collection-scroll').getByLabel('Export', { exact: true }).click()
    const [report] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Statistics as PDF' }).click(),
    ])
    const [summary] = await pdfPages(await readFile(await report.path()))
    expect(summary).toContain('Author: ' + author)
    await page.getByRole('button', { name: /Back to Overview/ }).click()
    await expect(page.getByTestId('overview-scroll')).toBeVisible()
    await expect(trigger).toBeFocused()
  })
})
