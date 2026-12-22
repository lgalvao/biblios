import { Buffer } from 'node:buffer'
import { expect, test } from '@playwright/test'

test.use({ hasTouch: true })

const fixture = {
  author: 'Form Parity Author',
  title: 'Form Parity Fixture',
  year: '1990',
  country: 'Canada',
  region: 'Northern America',
  continent: 'North America',
  originalLanguage: 'English',
  pages: 120,
  category: 'Stories',
  description: 'Form layout comparison fixture.',
  tags: ['parity'],
  read: false,
}

async function seedFixture(request, title) {
  const current = await request.get('/api/books')
  expect(current.ok()).toBe(true)
  const { revision } = await current.json()
  const saved = await request.post('/api/books', { data: {
    revision,
    action: 'add',
    books: [{ ...fixture, title }],
  } })
  expect(saved.ok()).toBe(true)
  const catalog = await (await request.get('/api/books')).json()
  return catalog.books.find(work => work.title === title)
}

function normalizeText(value) {
  return value.replace(/\s+/g, ' ').trim()
}

async function fieldValues(editor) {
  return {
    title: await editor.getByRole('textbox', { name: 'Title' }).inputValue(),
    author: await editor.getByRole('combobox', { name: 'Author' }).inputValue(),
    year: await editor.getByRole('textbox', { name: 'Publication year' }).inputValue(),
    pages: await editor.getByRole('spinbutton', { name: 'Pages' }).inputValue(),
    category: await editor.getByRole('combobox', { name: 'Category' }).inputValue(),
    language: await editor.getByRole('combobox', { name: 'Original language' }).inputValue(),
    country: await editor.getByRole('combobox', { name: /^Country/ }).inputValue(),
  }
}

test('React and Vue align add, edit, batch duplicate review and CSV preview states', async ({ page, request }, testInfo) => {
  test.setTimeout(60000)
  const title = `Form Parity Fixture ${testInfo.workerIndex}-${Date.now()}`
  const existing = await seedFixture(request, title)
  await page.setViewportSize({ width: 1366, height: 768 })

  const parity = {}
  for (const app of [
    { name: 'React', route: '/' },
    { name: 'Vue', route: '/vue.html' },
  ]) {
    await page.addInitScript(theme => localStorage.setItem('books_library_theme', theme), 'light')
    await page.goto(app.route)
    await page.addStyleTag({ content: '*, *::before, *::after { animation-duration: 0s !important; transition-duration: 0s !important; }' })
    await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'light')

    const screenshots = {}
    const add = page.getByRole('button', { name: 'Add work', exact: true })
    await add.click()
    let editor = page.getByRole('dialog', { name: 'Add work' })
    await expect(editor.getByLabel('Title', { exact: true })).toBeFocused()
    const newTitle = `Form Parity New ${testInfo.workerIndex}`
    await editor.getByRole('textbox', { name: 'Title' }).fill(newTitle)
    await editor.getByRole('combobox', { name: 'Author' }).fill('Form Entry Author')
    await editor.getByRole('textbox', { name: 'Publication year' }).fill('2001')
    await editor.getByRole('spinbutton', { name: 'Pages' }).fill('240')
    await editor.getByRole('combobox', { name: 'Category' }).selectOption('Stories')
    await editor.getByRole('combobox', { name: 'Original language' }).fill('English')
    await editor.getByRole('combobox', { name: /^Country/ }).fill('Canada')
    await expect(editor.getByLabel('Region', { exact: true })).toHaveCount(0)
    await expect(editor.getByLabel('Continent', { exact: true })).toHaveCount(0)
    await expect(editor.getByText(/Auto-detected: North America • Northern America/)).toBeVisible()
    await expect(editor.getByTestId('personal-reading-disclosure')).not.toHaveAttribute('open', '')
    const countryRequiredMark = await editor.getByRole('combobox', { name: /^Country/ }).evaluate(input =>
      window.getComputedStyle(input.labels[0], '::after').content,
    )
    expect(countryRequiredMark).toBe('" *"')
    screenshots.add = testInfo.outputPath(`${app.name.toLowerCase()}-form-add.png`)
    await page.screenshot({ path: screenshots.add, fullPage: true })
    const addValues = await fieldValues(editor)
    const fieldBoxes = {}
    const fields = [
      ['Title', editor.getByRole('textbox', { name: 'Title' })],
      ['Author', editor.getByRole('combobox', { name: 'Author' })],
      ['Publication year', editor.getByRole('textbox', { name: 'Publication year' })],
      ['Pages', editor.getByRole('spinbutton', { name: 'Pages' })],
      ['Category', editor.getByRole('combobox', { name: 'Category' })],
      ['Original language', editor.getByRole('combobox', { name: 'Original language' })],
      ['Country', editor.getByRole('combobox', { name: /^Country/ })],
    ]
    for (const [name, field] of fields) {
      const box = await field.boundingBox()
      expect(box).not.toBeNull()
      fieldBoxes[name] = { x: box.x, y: box.y, width: box.width, height: box.height }
    }
    page.once('dialog', dialog => dialog.accept())
    await editor.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(editor).toBeHidden()

    await page.getByRole('button', { name: `Edit ${title}`, exact: true }).click()
    editor = page.getByRole('dialog', { name: 'Edit work' })
    const editValues = await fieldValues(editor)
    expect(editValues).toEqual({
      title,
      author: fixture.author,
      year: fixture.year,
      pages: String(fixture.pages),
      category: fixture.category,
      language: fixture.originalLanguage,
      country: fixture.country,
    })
    screenshots.edit = testInfo.outputPath(`${app.name.toLowerCase()}-form-edit.png`)
    await page.screenshot({ path: screenshots.edit, fullPage: true })
    await editor.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(editor).toBeHidden()

    await add.click()
    editor = page.getByRole('dialog', { name: 'Add work' })
    await editor.getByRole('button', { name: 'Batch add', exact: true }).click()
    const batchInput = editor.getByRole('textbox', { name: 'Works' })
    const batchText = [
      `${title} by ${fixture.author} (Canada, 1990), 120 p., English, Stories`,
      `Form Parity Batch New ${testInfo.workerIndex} by Batch Entry Author (France, 1920), 200 p., French, Stories`,
    ].join('\n')
    await batchInput.fill(batchText)
    await expect(editor.getByRole('status')).toContainText('2 valid entries')
    await expect(editor.getByRole('status')).toContainText('Possible duplicates on line 1.')
    screenshots.batch = testInfo.outputPath(`${app.name.toLowerCase()}-form-batch.png`)
    await page.screenshot({ path: screenshots.batch, fullPage: true })

    await editor.getByRole('button', { name: 'Review Batch' }).click()
    await expect(editor.getByRole('heading', { name: /Duplicate Books Detected/ })).toBeFocused()
    await expect(editor.getByRole('button', { name: 'Add Non-Duplicates Only (1)' })).toBeVisible()
    screenshots.duplicates = testInfo.outputPath(`${app.name.toLowerCase()}-form-duplicates.png`)
    await page.screenshot({ path: screenshots.duplicates, fullPage: true })
    const duplicateText = normalizeText(await editor.innerText())
    await editor.getByRole('button', { name: 'Go Back & Edit' }).click()
    page.once('dialog', dialog => dialog.accept())
    await editor.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(editor).toBeHidden()

    await page.getByLabel('Settings', { exact: true }).click()
    await page.getByRole('button', { name: 'Update works from CSV', exact: true }).click()
    await page.getByLabel('Choose CSV updates').setInputFiles({
      name: 'form-parity-pages.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(`ID,Pages\n${existing.id},500`),
    })
    const csvReview = page.getByRole('dialog', { name: 'Review CSV updates' })
    await expect(csvReview).toContainText(`#${existing.id} · ${title}`)
    await expect(csvReview).toContainText(`Current: ${fixture.pages}`)
    await expect(csvReview).toContainText('Proposed: 500')
    screenshots.csv = testInfo.outputPath(`${app.name.toLowerCase()}-form-csv-preview.png`)
    await page.screenshot({ path: screenshots.csv, fullPage: true })
    const csvText = normalizeText(await csvReview.innerText())
    await csvReview.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(csvReview).toBeHidden()

    parity[app.name] = { addValues, fieldBoxes, duplicateText, csvText }
  }

  expect(parity.React.addValues).toEqual(parity.Vue.addValues)
  expect(parity.React.duplicateText).toBe(parity.Vue.duplicateText)
  expect(parity.React.csvText).toBe(parity.Vue.csvText)
  for (const field of Object.keys(parity.React.fieldBoxes)) {
    for (const dimension of ['x', 'y', 'width', 'height']) {
      const tolerance = dimension === 'y' ? 10 : 2
      expect(Math.abs(parity.React.fieldBoxes[field][dimension] - parity.Vue.fieldBoxes[field][dimension]), `${field} ${dimension}`).toBeLessThanOrEqual(tolerance)
    }
  }
})

test('React and Vue preserve editor focus for touch and keyboard at phone, tablet and desktop sizes', async ({ page }, testInfo) => {
  for (const app of [
    { name: 'React', route: '/' },
    { name: 'Vue', route: '/vue.html' },
  ]) {
    for (const [width, height] of [[1366, 768], [820, 680], [375, 812]]) {
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height })
        await page.addInitScript(value => localStorage.setItem('books_library_theme', value), theme)
        await page.goto(app.route)
        await expect(page.locator('html')).toHaveAttribute('data-bs-theme', theme)
        const add = page.getByRole('button', { name: 'Add work', exact: true })
        await add.tap()
        const editor = page.getByRole('dialog', { name: 'Add work' })
        await expect(editor.getByLabel('Title', { exact: true })).toBeFocused()
        await editor.getByRole('button', { name: 'Batch add', exact: true }).tap()
        await expect(editor.getByRole('textbox', { name: 'Works' })).toBeFocused()
        const close = editor.getByRole('button', { name: 'Close', exact: true })
        if (width === 375) {
          const box = await close.boundingBox()
          expect(box.width).toBeGreaterThanOrEqual(44)
          expect(box.height).toBeGreaterThanOrEqual(44)
        }
        await page.keyboard.press('Escape')
        await expect(editor).toBeHidden()
        await expect(add).toBeFocused()

        await page.keyboard.press('Enter')
        const reopened = page.getByRole('dialog', { name: 'Add work' })
        await expect(reopened.getByLabel('Title', { exact: true })).toBeFocused()
        await page.keyboard.press('Escape')
        await expect(reopened).toBeHidden()
        await expect(add).toBeFocused()
        testInfo.annotations.push({ type: 'editor-a11y', description: `${app.name} ${width}px ${theme} mode` })
      }
    }
  }
})
