import { expect, test } from '@playwright/test'

test('cancels a deletion from the keyboard and persists the restored work', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Add work', exact: true }).click()
  await page.getByRole('button', { name: 'Batch add', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Add work' })
  await dialog.getByRole('textbox', { name: 'Works' }).fill('Undo Audit by Test Author (Brazil, 1990)')
  await dialog.getByRole('button', { name: 'Add Batch' }).click()
  await expect(dialog).toBeHidden()

  const remove = page.getByRole('button', { name: 'Delete Undo Audit', exact: true })
  const confirm = page.getByRole('button', { name: 'Confirm deletion of Undo Audit', exact: true })
  await remove.focus()
  await page.keyboard.press('Enter')
  await expect(confirm).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(remove).toBeFocused()

  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(remove).toBeHidden()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(remove).toBeVisible()
  await page.reload()
  await expect(remove).toBeVisible()
})
