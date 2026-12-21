import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('exports a paginated statistics report with the selected scope and counts', async ({ page }, testInfo) => {
  const author = 'João Guimarães Rosa'
  const countries = [
    'Brazil', 'Japan', 'France', 'Portugal', 'Germany', 'Mexico', 'Argentina', 'Chile', 'Peru',
    'Colombia', 'Spain', 'Italy', 'Greece', 'Poland', 'Norway', 'Sweden', 'Finland', 'Denmark',
    'India', 'China', 'Vietnam', 'Indonesia', 'Egypt', 'Nigeria', 'Kenya', 'Australia',
  ]
  await page.goto('/')
  await page.getByRole('button', { name: 'Add work', exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Add work' })
  await editor.getByRole('button', { name: 'Batch add' }).click()
  await editor.getByRole('textbox', { name: 'Works' }).fill([
    ...countries.map((country, index) => `PDF Study ${index} by ${author} (${country}, 1900), Portuguese`),
    'PDF Study 101 by 夏目漱石 (Japan, 1906), Japanese',
    'PDF Study 102 by 夏目漱石 (Japan, 1908), Japanese',
    'Outside the filter by Another Author (Brazil, 1950), Portuguese',
  ].join('\n'))
  await editor.getByRole('button', { name: 'Add Batch' }).click()
  await expect(editor).toBeHidden()
  await page.getByRole('textbox', { name: 'Search collection' }).fill('PDF Study')
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Statistics as PDF', exact: true }).click(),
  ])
  const path = testInfo.outputPath('collection_statistics_report.pdf')
  await download.saveAs(path)
  const pdf = await readFile(path, 'latin1')
  expect(pdf).toMatch(/^%PDF-/)
  expect(pdf).toContain('Total Works: 28')
  expect(pdf).toContain('WORKS BY COUNTRY')
  expect(pdf).toContain('AUTHORS WITH TWO OR MORE WORKS')
  expect(pdf).toContain('Page 2')
})
