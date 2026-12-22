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
      const add = page.getByRole('button', { name: 'Add work', exact: true })
      const dialog = page.getByRole('dialog', { name: 'Add work' })
      const titleInput = dialog.getByRole('textbox', { name: /^Title/ })
      await add.focus()
      await page.keyboard.press('Enter')
      await expect(titleInput).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(dialog.getByRole('combobox', { name: /^Author/ })).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await expect(add).toBeFocused()

      await add.tap()
      const batchMode = dialog.getByRole('button', { name: 'Batch add', exact: true })
      await batchMode.tap()
      if (width === 375) {
        expect((await batchMode.boundingBox()).height).toBeGreaterThanOrEqual(44)
        expect((await dialog.getByRole('button', { name: 'Close', exact: true }).boundingBox()).width).toBeGreaterThanOrEqual(44)
      }
      const input = dialog.getByRole('textbox', { name: 'Works' })
      await expect(input).toBeFocused()
      const contrast = await input.evaluate(element => {
        const { color, backgroundColor } = getComputedStyle(element)
        const luminance = rgb => rgb.match(/[0-9.]+/g).slice(0, 3).map(Number)
          .map(channel => channel / 255)
          .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
          .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0)
        const values = [luminance(color), luminance(backgroundColor)]
        return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05)
      })
      expect(contrast).toBeGreaterThanOrEqual(4.5)
      const title = `Batch example for ${width} in ${theme} mode`
      const work = `${title} by Example Author (Brazil, 1900), Portuguese`
      const addBatch = dialog.getByRole('button', { name: 'Add Batch', exact: true })

      await input.fill(`${work}\n\nBroken\n${work}`)
      await expect(dialog.getByRole('alert')).toContainText('line 3')
      await expect(dialog.getByRole('status')).toContainText('Possible duplicates on line 4.')
      await expect(addBatch).toBeDisabled()

      const corrected = `${work}\n${work}`
      await input.fill(corrected)
      await expect(dialog.getByRole('alert')).toHaveCount(0)
      const review = dialog.getByRole('button', { name: 'Review Batch', exact: true })
      await review.focus()
      await page.keyboard.press('Enter')
      await expect(dialog.getByRole('heading', { name: /Duplicate Books Detected/ })).toBeFocused()
      await dialog.getByRole('button', { name: 'Go Back & Edit' }).tap()
      await expect(input).toBeFocused()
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

test('reviews duplicates already in the catalog and applies the batch category', async ({ page }) => {
  await page.goto('/')
  const title = 'Batch category audit'
  const work = `${title} by Review Author (Brazil, 1910), 120 p., Portuguese, Novel`
  const dialog = page.getByRole('dialog', { name: 'Add work' })
  const input = dialog.getByRole('textbox', { name: 'Works' })
  async function openBatch() {
    await page.getByRole('button', { name: 'Add work', exact: true }).click()
    await dialog.getByRole('button', { name: 'Batch add', exact: true }).click()
  }

  await openBatch()
  await input.fill(work)
  await dialog.getByRole('button', { name: 'Add Batch', exact: true }).click()
  await expect(dialog).toBeHidden()

  await openBatch()
  await input.fill(`\n${work}`)
  await dialog.getByLabel('Category for all').selectOption('Drama')
  await dialog.getByRole('button', { name: 'Review Batch' }).click()
  await expect(dialog.getByRole('heading', { name: /Duplicate Books Detected/ })).toBeFocused()
  const row = dialog.getByRole('row').filter({ hasText: title })
  await expect(row.getByRole('cell', { name: '2', exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: /Add Non-Duplicates Only/ })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Add All Anyway (1)' }).click()
  await expect(dialog).toBeHidden()

  await page.reload()
  await page.getByRole('textbox', { name: 'Search collection' }).fill(title)
  const works = page.getByRole('row').filter({ has: page.getByRole('button', { name: title, exact: true }) })
  await expect(works).toHaveCount(2)
  await expect(works.filter({ hasText: 'Novel' })).toHaveCount(1)
  await expect(works.filter({ hasText: 'Drama' })).toHaveCount(1)
})
