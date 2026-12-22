import { expect, test } from '@playwright/test'

test('individual entry saves normalized fields after explicit duplicate confirmation', async ({ page }) => {
  await page.goto('/')
  const add = page.getByRole('button', { name: 'Add work', exact: true })
  const editor = page.getByRole('dialog', { name: 'Add work' })
  const save = editor.getByRole('button', { name: 'Save work' })
  const title = 'Individual Form Audit'

  async function fillWork() {
    await add.click()
    await editor.getByRole('textbox', { name: /^Title/ }).fill('  ' + title + '  ')
    await editor.getByRole('combobox', { name: /^Author/ }).fill('  João Silva  ')
    await editor.getByRole('textbox', { name: /^Publication year/ }).fill('c. 400 B.C.')
    await editor.getByRole('combobox', { name: /^Country/ }).fill('Greece')
    await editor.getByRole('spinbutton', { name: 'Pages' }).fill('123')
  }

  await fillWork()
  const [request] = await Promise.all([
    page.waitForRequest(request => request.url().endsWith('/api/books') && request.method() === 'POST'),
    save.click(),
  ])
  expect(request.postDataJSON()).toMatchObject({ action: 'add', books: [
    { title, author: 'João Silva', year: '400 BC', country: 'Greece', pages: 123 },
  ] })
  await expect(editor).toBeHidden()

  await fillWork()
  await expect(editor.getByText(/Possible duplicate/)).toBeVisible()
  const reject = page.waitForEvent('dialog').then(dialog => dialog.dismiss())
  await Promise.all([reject, save.click()])
  await expect(editor).toBeVisible()
  const accept = page.waitForEvent('dialog').then(dialog => dialog.accept())
  await Promise.all([accept, save.click()])
  await expect(editor).toBeHidden()
  await page.getByLabel('Search collection').fill(title)
  await expect(page.getByRole('button', { name: title, exact: true })).toHaveCount(2)
})
