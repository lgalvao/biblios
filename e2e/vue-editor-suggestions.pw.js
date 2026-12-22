import { expect, test } from '@playwright/test'

async function seedSuggestionWorks(request) {
  const { revision } = await (await request.get('/api/books')).json()
  const response = await request.post('/api/books', { data: {
    revision,
    action: 'add',
    books: [
      { title: 'Suggestion Work Alpha', author: 'Author Alpha', year: '1900', country: 'Brazil',
        region: 'South America', continent: 'South America', originalLanguage: 'Portuguese',
        description: '', category: 'Stories', tags: ['fiction', 'history'], pages: 120, read: false },
      { title: 'Suggestion Work Beta', author: 'Author Beta', year: '1901', country: 'France',
        region: 'Western Europe', continent: 'Europe', originalLanguage: 'French',
        description: '', category: 'Stories', tags: ['memoir'], pages: 130, read: false },
    ],
  } })
  expect(response.ok()).toBe(true)
}

async function optionValues(list) {
  return list.locator('option').evaluateAll(options => options.map(option => option.value))
}

test('React and Vue provide matching editor suggestions and keyboard selection', async ({ page, request }) => {
  await seedSuggestionWorks(request)

  const recordedSuggestions = []
  for (const app of [
    { name: 'React', route: '/' },
    { name: 'Vue', route: '/vue.html' },
  ]) {
    await page.goto(app.route)
    await page.getByRole('button', { name: 'Add work', exact: true }).click()
    const editor = page.getByRole('dialog', { name: 'Add work' })
    await expect(editor).toBeVisible()

    const suggestions = {
      author: await optionValues(editor.getByTestId('author-suggestions')),
      language: await optionValues(editor.getByTestId('language-suggestions')),
      country: await optionValues(editor.getByTestId('country-suggestions')),
      tags: await optionValues(editor.getByTestId('tag-suggestions')),
    }
    expect(suggestions.author).toEqual(expect.arrayContaining(['Author Alpha', 'Author Beta']))
    expect(suggestions.language).toEqual(expect.arrayContaining(['French', 'Portuguese']))
    expect(suggestions.country).toContain('Brazil')
    expect(suggestions.tags).toEqual(expect.arrayContaining(['fiction', 'history', 'memoir']))
    recordedSuggestions.push(suggestions)

    const author = editor.getByLabel('Author')
    await author.pressSequentially('Author Alpha')
    await author.press('Tab')
    await expect(author).toHaveValue('Author Alpha')
    await expect(editor.getByLabel('Country')).toHaveValue('Brazil')
    await expect(editor.getByLabel('Original language')).toHaveValue('Portuguese')

    await editor.getByLabel('Country').fill('Newland')
    expect(await optionValues(editor.getByTestId('continent-suggestions'))).toContain('Europe')
    expect(await optionValues(editor.getByTestId('region-suggestions'))).toContain('Western Europe')

    const cancel = editor.getByRole('button', { name: 'Cancel' })
    page.once('dialog', dialog => dialog.accept())
    await cancel.click()
    await expect(editor).toBeHidden()
  }

  expect(recordedSuggestions[1]).toEqual(recordedSuggestions[0])
})
