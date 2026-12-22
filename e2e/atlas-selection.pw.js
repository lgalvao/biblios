import { readFile } from 'node:fs/promises'
import { pdfPages } from './pdf-text.mjs'
import { expect, test } from '@playwright/test'

test('Atlas shares the same geographic and text selection with Collection', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Add work', exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Add work' })
  await editor.getByRole('button', { name: 'Batch add' }).click()
  await editor.getByRole('textbox', { name: 'Works' }).fill([
    'Atlas Transfer River 1 by Atlas Audit (England, 400 BC), English',
    'Atlas Transfer River 2 by Atlas Audit (Scotland, 120 BC), English',
    'Atlas Transfer Lake 3 by Atlas Audit (France, 1940), French',
  ].join('\n'))
  await editor.getByRole('button', { name: 'Add Batch' }).click()
  await expect(editor).toBeHidden()

  await page.getByRole('button', { name: 'Atlas', exact: true }).click()
  await page.getByRole('combobox', { name: 'Atlas continent' }).selectOption('Europe')
  await page.getByRole('combobox', { name: 'Atlas region' }).selectOption('Northern Europe')
  await page.getByRole('combobox', { name: 'Atlas country' }).selectOption('UK')
  const panel = page.getByRole('dialog', { name: /UK/ })
  await panel.getByRole('searchbox', { name: 'Filter works in country' }).fill('Atlas Transfer River')
  await panel.getByRole('button', { name: 'Year', exact: true }).click()
  await expect(panel.getByRole('row').nth(1)).toContainText('Atlas Transfer River 1')
  await panel.getByRole('button', { name: 'Year', exact: true }).click()
  await expect(panel.getByRole('row').nth(1)).toContainText('Atlas Transfer River 2')
  await panel.getByRole('button', { name: 'View in Collection (2)' }).click()
  await expect(page.getByRole('button', { name: 'Atlas Transfer River 1', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Atlas Transfer River 2', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Atlas Transfer Lake 3', exact: true })).toBeHidden()
  await page.getByTestId('collection-scroll').getByLabel('Export', { exact: true }).click()
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Statistics as PDF' }).click(),
  ])
  const [summary] = await pdfPages(await readFile(await file.path()))
  expect(summary).toContain('Country: UK')
  expect(summary).toContain('Title or author: Atlas Transfer River')
  await page.getByRole('button', { name: /Back to Atlas/ }).click()
  await expect(panel.getByRole('searchbox')).toHaveValue('Atlas Transfer River')
  await expect(panel.getByRole('row').nth(1)).toContainText('Atlas Transfer River 2')
})
