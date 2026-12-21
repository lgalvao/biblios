import { expect, test } from '@playwright/test'

test.use({ hasTouch: true })

for (const [width, height] of [[1366, 768], [820, 680], [375, 812]]) {
  for (const theme of ['light', 'dark']) {
    test(`reviews and saves a batch at ${width}×${height} in ${theme} mode`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.addInitScript(value => localStorage.setItem('books_library_theme', value), theme)
      await page.goto('/')
      await expect(page.locator('html')).toHaveAttribute('data-bs-theme', theme)

      for (const name of ['Overview', 'Atlas', 'Collection']) {
        await page.getByRole('button', { name, exact: true }).tap()
      }
      await page.getByRole('button', { name: 'Add work', exact: true }).tap()
      await page.getByRole('button', { name: 'Batch add', exact: true }).tap()

      const dialog = page.getByRole('dialog', { name: 'Add work' })
      const input = dialog.getByRole('textbox', { name: 'Works' })
      const title = `Batch example for ${width} in ${theme} mode`
      const work = `${title} by Example Author (Brazil, 1900), Portuguese`
      const review = dialog.getByRole('button', { name: 'Review Batch' })

      await input.fill(`${work}\n\nBroken\n${work}`)
      await expect(dialog.getByRole('alert')).toContainText('line 3')
      await expect(dialog.getByRole('status')).toContainText('Possible duplicates on line 4.')
      await expect(review).toBeDisabled()

      const corrected = `${work}\n${work}`
      await input.fill(corrected)
      await expect(dialog.getByRole('alert')).toHaveCount(0)
      await review.focus()
      await page.keyboard.press('Enter')
      await dialog.getByRole('button', { name: 'Go Back & Edit' }).tap()
      await expect(input).toHaveValue(corrected)

      await review.tap()
      await dialog.getByRole('button', { name: 'Add Non-Duplicates Only (1)' }).tap()
      await expect(dialog).toBeHidden()
      await page.reload()
      await expect(page.getByText(title, { exact: true })).toHaveCount(1)
      await page.getByRole('row').filter({ hasText: title }).getByRole('button', { name: /edit/i }).click()
      const pages = page.getByRole('spinbutton', { name: 'Pages' })
      await expect(pages).toHaveValue('')
      await pages.fill('9007199254740992')
      await page.getByRole('button', { name: 'Save Changes' }).tap()
      await expect(page.getByRole('dialog').getByRole('alert')).toContainText('positive whole number')
      await pages.fill('321')
      await page.getByRole('button', { name: 'Save Changes' }).tap()
      await expect(page.getByRole('dialog')).toBeHidden()
      await page.reload()
      await page.getByRole('button', { name: `Edit ${title}`, exact: true }).tap()
      await expect(pages).toHaveValue('321')
    })
  }
}
