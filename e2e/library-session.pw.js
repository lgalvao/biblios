import { expect, test } from '@playwright/test'

test('recovers from a failed catalog load and uses the saved revision for the next edit', async ({ page }) => {
  const failLoad = route => route.fulfill({ status: 503 })
  await page.route('**/api/books', failLoad)
  await page.goto('/')
  const error = page.getByRole('alert')
  await expect(error).toContainText('Could not confirm the database operation')
  await page.unroute('**/api/books', failLoad)
  await error.getByRole('button', { name: 'Reload', exact: true }).click()
  await expect(error).toBeHidden()

  await page.getByRole('button', { name: 'Add work', exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Add work' })
  await editor.getByRole('button', { name: 'Batch add' }).click()
  await editor.getByRole('textbox', { name: 'Works' }).fill('Session Audit by Test Author (Brazil, 1990)')
  const isWrite = request => request.url().endsWith('/api/books') && request.method() === 'POST'
  const [creation] = await Promise.all([
    page.waitForResponse(response => isWrite(response.request())),
    editor.getByRole('button', { name: 'Add Batch' }).click(),
  ])
  expect(creation.ok()).toBe(true)
  const { revision, ids } = await creation.json()
  await expect(editor).toBeHidden()

  const read = page.getByRole('checkbox', { name: 'Mark Session Audit as read' })
  const [edit] = await Promise.all([page.waitForRequest(isWrite), read.click()])
  expect(edit.postDataJSON()).toMatchObject({ revision, action: 'edit', books: [{ id: ids[0], read: true }] })
  await expect(read).toBeChecked()
  await page.reload()
  await expect(read).toBeChecked()
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  await page.getByText('More filters', { exact: true }).click()
  const readingStatus = page.getByRole('combobox', { name: 'Reading status' })
  await readingStatus.selectOption('unread')
  await expect(read).toBeHidden()
  await readingStatus.selectOption('read')
  await expect(read).toBeChecked()
})
