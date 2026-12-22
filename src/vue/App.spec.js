import { createPinia } from 'pinia'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App.vue'

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
  vi.unstubAllGlobals()
})

it('applies the saved theme and shows a searchable collection from SQLite', async () => {
  localStorage.setItem('books_library_theme', 'light')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      books: [{ id: 1, title: 'São Paulo', author: 'Example Writer' }],
      revision: 'initial', mappings: { geoscheme: {}, aliases: {} },
    }),
  }))
  render(App, { global: { plugins: [createPinia()] } })
  expect(await screen.findByText('São Paulo')).toBeVisible()
  expect(document.documentElement.dataset.bsTheme).toBe('light')
  const search = screen.getByLabelText('Search collection')
  await fireEvent.update(search, 'sao')
  expect(screen.getByText('São Paulo')).toBeVisible()
  await fireEvent.update(search, 'missing')
  expect(screen.getByText('No results for “missing”')).toBeVisible()
})

it('sorts works and clears the finish date only after confirmation', async () => {
  const book = { id: 1, title: 'Alpha', author: 'Writer', year: '2000', read: true, finishedOn: '2025-01-01' }
  const request = vi.fn().mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      books: [book, { id: 2, title: 'Beta', author: 'Writer', year: '1900', read: false }],
      revision: 'initial', mappings: { geoscheme: {}, aliases: {} },
    }),
  }).mockResolvedValueOnce({ ok: true, json: async () => ({ revision: 'next' }) })
  vi.stubGlobal('fetch', request)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)

  try {
    render(App, { global: { plugins: [createPinia()] } })
    await screen.findByText('Alpha')
    await fireEvent.click(screen.getByRole('button', { name: 'Year' }))
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('Beta')

    const checkbox = screen.getByRole('checkbox', { name: 'Mark Alpha as read' })
    await fireEvent.click(checkbox)
    expect(checkbox).toBeChecked()
    expect(request).toHaveBeenCalledTimes(1)
    await fireEvent.click(checkbox)
    await waitFor(() => expect(checkbox).not.toBeChecked())
    const payload = JSON.parse(request.mock.calls[1][1].body)
    expect(payload).toMatchObject({ revision: 'initial', action: 'edit', books: [{ id: 1, read: false }] })
    expect(payload.books[0]).not.toHaveProperty('finishedOn')
  } finally {
    confirm.mockRestore()
  }
})

it('loads the next page automatically when the end sentinel intersects and resets with a new search', async () => {
  let intersect
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) { intersect = callback }
    observe = vi.fn()
    disconnect = vi.fn()
  })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      books: Array.from({ length: 51 }, (_, id) => ({ id, title: 'Work ' + String(id).padStart(2, '0') })),
      revision: 'initial', mappings: { geoscheme: {}, aliases: {} },
    }),
  }))
  render(App, { global: { plugins: [createPinia()] } })
  await screen.findByRole('button', { name: 'Work 49', exact: true })
  expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Work 50', exact: true })).toBeNull()
  intersect([{ isIntersecting: true }])
  expect(await screen.findByRole('button', { name: 'Work 50', exact: true })).toBeVisible()
  await fireEvent.update(screen.getByLabelText('Search collection'), 'Work')
  expect(screen.queryByText('Work 50')).toBeNull()
})

it('shows details and can restore the last deleted work even from an empty collection', async () => {
  const book = {
    id: 1, title: 'Example Details', author: 'Writer', year: '1900', pages: 120,
    region: 'South America', category: 'Stories', tags: ['fiction'],
    startedOn: '2025-01-01', finishedOn: '2025-01-03', read: true,
    description: 'A long description about the collection. '.repeat(12) + 'Last words.',
  }
  const request = vi.fn().mockResolvedValueOnce({
    ok: true,
    json: async () => ({ books: [book], revision: 'initial', mappings: { geoscheme: {}, aliases: {} } }),
  }).mockResolvedValueOnce({ ok: true, json: async () => ({ revision: 'deleted' }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ revision: 'restored' }) })
  vi.stubGlobal('fetch', request)
  render(App, { global: { plugins: [createPinia()] } })

  await fireEvent.click(await screen.findByRole('button', { name: book.title, exact: true }))
  expect(screen.getByRole('region', { name: 'Details for ' + book.title })).toHaveTextContent('120 pages')
  expect(screen.queryByText(/Last words/)).not.toBeInTheDocument()
  await fireEvent.click(screen.getByRole('button', { name: 'Read full description' }))
  expect(screen.getByText(/Last words/)).toBeVisible()

  await fireEvent.click(screen.getByRole('button', { name: 'Delete ' + book.title }))
  await fireEvent.click(screen.getByRole('button', { name: 'Confirm deletion of ' + book.title }))
  const undo = await screen.findByRole('button', { name: 'Undo' })
  expect(screen.getByText('Collection is empty')).toBeVisible()
  await waitFor(() => expect(undo).toHaveFocus())
  await fireEvent.click(undo)
  const restored = await screen.findByRole('button', { name: book.title, exact: true })
  await waitFor(() => expect(restored).toHaveFocus())
  expect(JSON.parse(request.mock.calls[2][1].body)).toMatchObject({ action: 'restore', books: [book], revision: 'deleted' })
})

it('suggests authors, geography, languages and tags from the loaded catalog', async () => {
  const books = [
    { id: 1, title: 'Suggestion Alpha', author: 'Author Alpha', country: 'Brazil',
      region: 'South America', continent: 'South America', originalLanguage: 'Portuguese', tags: ['fiction', 'history'] },
    { id: 2, title: 'Suggestion Beta', author: 'Author Beta', country: 'France',
      region: 'Western Europe', continent: 'Europe', originalLanguage: 'French', tags: ['memoir'] },
  ]
  const mappings = { geoscheme: { SA: [{ 'South America': ['Brazil'] }], EU: [{ 'Western Europe': ['France'] }] }, aliases: {} }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true, json: async () => ({ books, revision: 'initial', mappings }),
  }))
  render(App, { global: { plugins: [createPinia()] } })
  await fireEvent.click(await screen.findByRole('button', { name: 'Add work' }))
  const editor = within(await screen.findByRole('dialog', { name: 'Add work' }))
  const options = testId => screen.getByTestId(testId).querySelectorAll('option')
  expect([...options('author-suggestions')].map(option => option.value)).toEqual(['Author Alpha', 'Author Beta'])
  expect([...options('language-suggestions')].map(option => option.value)).toEqual(['French', 'Portuguese'])
  expect([...options('country-suggestions')].map(option => option.value)).toEqual(['Brazil', 'France'])
  await fireEvent.update(editor.getByLabelText('Country', { exact: true }), 'Unknownland')
  expect([...options('continent-suggestions')].map(option => option.value)).toContain('Europe')
  expect([...options('region-suggestions')].map(option => option.value)).toContain('Western Europe')
  expect([...options('tag-suggestions')].map(option => option.value)).toEqual(['fiction', 'history', 'memoir'])
  expect(editor.getByLabelText('Author')).toHaveAttribute('list', 'vue-authors')
})

it('restores the original Collection view after following a related author', async () => {
  const first = { id: 1, title: 'First story', author: 'Related Writer', year: '1900', category: 'Stories' }
  const second = { ...first, id: 2, title: 'Second novel', category: 'Novel' }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      books: [first, second], revision: 'initial', mappings: { geoscheme: {}, aliases: {} },
    }),
  }))
  render(App, { global: { plugins: [createPinia()] } })
  const search = await screen.findByLabelText('Search collection')
  await fireEvent.update(search, 'First')
  await fireEvent.update(screen.getByRole('combobox', { name: 'Category' }), 'Stories')
  await fireEvent.click(screen.getByRole('button', { name: first.title, exact: true }))
  const details = screen.getByRole('region', { name: 'Details for ' + first.title })
  const authorLink = within(details).getByRole('button', { name: first.author, exact: true })
  await fireEvent.click(authorLink)
  const back = screen.getByRole('button', { name: 'Back to previous results' })
  await waitFor(() => expect(back).toHaveFocus())
  expect(screen.getByRole('button', { name: second.title, exact: true })).toBeVisible()

  await fireEvent.click(back)
  const relatedAuthor = within(screen.getByRole('region', { name: 'Details for ' + first.title }))
    .getByRole('button', { name: first.author })
  await waitFor(() => expect(relatedAuthor).toHaveFocus())
  expect(search).toHaveValue('First')
  expect(screen.getByRole('combobox', { name: 'Category' })).toHaveValue('Stories')
  expect(screen.queryByRole('button', { name: second.title, exact: true })).toBeNull()
})

it('normalizes and saves the individual editor fields and restores focus', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ books: [], revision: 'initial', mappings: { geoscheme: {}, aliases: {} } }),
    })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ ids: [10], revision: 'saved' }) })
  vi.stubGlobal('fetch', request)
  render(App, { global: { plugins: [createPinia()] } })
  const add = await screen.findByRole('button', { name: 'Add work' })
  add.focus()
  await fireEvent.click(add)
  const editor = within(screen.getByRole('dialog', { name: 'Add work' }))
  for (const [label, value] of [
    ['Title', ' Story '], ['Author', ' Writer '], ['Publication year', 'c. 1900'],
    ['Country', 'Unknownland'], ['Continent', 'South America'], ['Region', 'South America'],
    ['Finished on', '2026-01-01'],
  ]) {
    const field = label === 'Continent' ? editor.getByLabelText(/Continent/) : editor.getByLabelText(label, { exact: true })
    await fireEvent.update(field, value)
  }
  const tags = editor.getByLabelText('Tags', { exact: true })
  await fireEvent.update(tags, ' One! ')
  await fireEvent.click(editor.getByRole('button', { name: 'Add', exact: true }))
  expect(editor.getByRole('button', { name: 'Remove tag one' })).toBeVisible()
  await fireEvent.update(tags, 'one')
  await fireEvent.keyDown(tags, { key: 'Enter' })
  expect(tags).toHaveValue('')
  expect(editor.getAllByRole('button', { name: 'Remove tag one' })).toHaveLength(1)
  await fireEvent.click(editor.getByRole('button', { name: 'Remove tag one' }))
  expect(editor.queryByRole('button', { name: 'Remove tag one' })).toBeNull()
  await fireEvent.update(tags, 'ONE')
  await fireEvent.keyDown(tags, { key: 'Enter' })
  await fireEvent.update(tags, 'two')
  await fireEvent.click(editor.getByRole('button', { name: 'Add', exact: true }))
  expect(editor.getByRole('checkbox', { name: 'Mark as Read', exact: true })).toBeChecked()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  try {
    await fireEvent.click(editor.getByRole('checkbox', { name: 'Mark as Read', exact: true }))
    expect(editor.getByLabelText('Finished on')).toHaveValue('2026-01-01')
  } finally {
    confirm.mockRestore()
  }
  await fireEvent.submit(editor.getByRole('button', { name: 'Save work' }).form)
  await waitFor(() => expect(add).toHaveFocus())
  expect(JSON.parse(request.mock.calls[1][1].body)).toMatchObject({
    action: 'add', revision: 'initial', books: [{
      title: 'Story', author: 'Writer', year: '1900', country: 'Unknownland',
      continent: 'South America', region: 'South America', tags: ['one', 'two'], read: true, finishedOn: '2026-01-01',
    }],
  })
})

it('keeps the editor values visible when a save conflicts', async () => {
  const book = { id: 1, title: 'Existing', author: 'Writer', year: '1900', country: 'Brazil',
    region: 'South America', continent: 'South America', tags: [], read: false }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
    ok: true,
    json: async () => ({ books: [book], revision: 'initial', mappings: { geoscheme: {}, aliases: {} } }),
  }).mockResolvedValueOnce({ ok: false, status: 409 }))
  render(App, { global: { plugins: [createPinia()] } })
  await fireEvent.click(await screen.findByRole('button', { name: 'Edit Existing' }))
  const editor = within(screen.getByRole('dialog', { name: 'Edit work' }))
  const title = editor.getByLabelText('Title', { exact: true })
  await fireEvent.update(title, 'Unsaved title')
  const save = editor.getByRole('button', { name: 'Save Changes' })
  await fireEvent.submit(save.form)
  expect(await editor.findByRole('alert')).toHaveTextContent('Your entries are still here.')
  expect(title).toHaveValue('Unsaved title')
  expect(save).toBeDisabled()
  const discard = vi.spyOn(window, 'confirm').mockReturnValue(true)
  try {
    await fireEvent.click(editor.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  } finally {
    discard.mockRestore()
  }
})

it('validates batches and saves only the selected non-duplicates', async () => {
  const request = vi.fn().mockResolvedValueOnce({
    ok: true,
    json: async () => ({ books: [], revision: 'initial', mappings: { geoscheme: {}, aliases: {} } }),
  }).mockResolvedValueOnce({ ok: true, json: async () => ({ ids: [1], revision: 'saved' }) })
  vi.stubGlobal('fetch', request)
  render(App, { global: { plugins: [createPinia()] } })
  await fireEvent.click(await screen.findByRole('button', { name: 'Add work' }))
  const editor = within(screen.getByRole('dialog', { name: 'Add work' }))
  await fireEvent.update(editor.getByLabelText('Title', { exact: true }), 'Unsaved single title')
  await fireEvent.click(editor.getByRole('button', { name: 'Batch add', exact: true }))
  const input = () => editor.getByRole('textbox', { name: 'Works' })
  expect(editor.getByRole('button', { name: 'Add Batch', exact: true })).toBeDisabled()
  const work = 'Batch Example by Writer (Brazil, 1900), 120 p., Portuguese, Novel'
  await fireEvent.update(input(), work + '\nBroken')
  expect(editor.getByRole('alert')).toHaveTextContent('line 2')
  await fireEvent.update(input(), work + '\n' + work)
  await fireEvent.click(editor.getByRole('button', { name: 'Single work' }))
  expect(editor.getByLabelText('Title', { exact: true })).toHaveValue('Unsaved single title')
  await fireEvent.click(editor.getByRole('button', { name: 'Batch add', exact: true }))
  await fireEvent.update(editor.getByRole('combobox', { name: 'Category for all' }), 'Stories')
  const review = () => fireEvent.click(editor.getByRole('button', { name: 'Review Batch' }))
  await review()
  expect(editor.getByRole('heading', { name: /Duplicate Books Detected/ })).toHaveFocus()
  await fireEvent.click(editor.getByRole('button', { name: 'Go Back & Edit' }))
  expect(input()).toHaveFocus()
  await review()
  await fireEvent.click(editor.getByRole('button', { name: 'Add Non-Duplicates Only (1)' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(JSON.parse(request.mock.calls[1][1].body)).toMatchObject({
    action: 'add', books: [{ title: 'Batch Example', category: 'Stories', pages: 120 }],
  })
})

it('recovers a stored edit and blocks saving conflicting fields until reviewed', async () => {
  const base = { id: 3, title: 'Draft example', author: 'Writer', year: '1900',
    country: 'Brazil', continent: 'South America', read: false, tags: [] }
  sessionStorage.setItem('biblios.workDraft.v1', JSON.stringify({
    mode: 'single', base, fields: { ...base, year: '1901' },
  }))
  const request = vi.fn().mockResolvedValueOnce({
    ok: true, json: async () => ({
      books: [{ ...base, year: '1902', description: 'Current note' }],
      revision: 'current', mappings: { geoscheme: {}, aliases: {} },
    }),
  }).mockResolvedValueOnce({ ok: true, json: async () => ({ revision: 'saved' }) })
  vi.stubGlobal('fetch', request)
  render(App, { global: { plugins: [createPinia()] } })
  const editor = within(await screen.findByRole('dialog', { name: 'Edit work' }))
  const conflict = within(editor.getByRole('region', { name: 'Conflicting edits' }))
  expect(conflict.getByText(/Saved: 1902/)).toHaveTextContent('Draft: 1901')
  const save = editor.getByRole('button', { name: 'Save Changes' })
  expect(save).toBeDisabled()
  await fireEvent.click(conflict.getByRole('checkbox'))
  expect(save).toBeEnabled()
  await fireEvent.submit(save.form)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(JSON.parse(request.mock.calls[1][1].body)).toMatchObject({
    action: 'edit', revision: 'current', books: [{ id: 3, year: '1901', description: 'Current note' }],
  })
  expect(sessionStorage.getItem('biblios.workDraft.v1')).toBeNull()
})

it('suggests author geography and rolls back only untouched metadata suggestions', async () => {
  const request = vi.fn().mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      books: [{ id: 1, title: 'Existing', author: 'Writer', country: 'Brazil',
        continent: 'South America', region: 'South America', originalLanguage: 'Portuguese' }],
      revision: 'initial', mappings: { geoscheme: {}, aliases: {} },
    }),
  }).mockResolvedValueOnce({
    ok: true,
    json: async () => ({ docs: [{ title: 'Remote title', author_name: ['Writer'],
      first_publish_year: 1900, number_of_pages_median: 120, language: ['por'] }] }),
  }).mockResolvedValueOnce({
    ok: true, json: async () => ({ items: [{ volumeInfo: { description: 'Suggested note' } }] }),
  })
  vi.stubGlobal('fetch', request)
  render(App, { global: { plugins: [createPinia()] } })
  await fireEvent.click(await screen.findByRole('button', { name: 'Add work' }))
  const editor = within(screen.getByRole('dialog', { name: 'Add work' }))
  await fireEvent.update(editor.getByLabelText('Title', { exact: true }), 'Typed title')
  await fireEvent.click(editor.getByRole('button', { name: 'Fetch Metadata' }))
  expect(await editor.findByText('Review the suggested fields.')).toBeVisible()
  expect(editor.getByLabelText('Country', { exact: true })).toHaveValue('Brazil')
  expect(editor.getByLabelText('Original language')).toHaveValue('Portuguese')
  await fireEvent.update(editor.getByLabelText('Pages'), 150)
  await fireEvent.click(editor.getByRole('button', { name: 'Undo suggestions' }))
  expect(editor.getByLabelText('Country', { exact: true })).toHaveValue('')
  expect(editor.getByLabelText('Pages')).toHaveValue(150)
  expect(editor.getByLabelText('Title', { exact: true })).toHaveValue('Typed title')
})

it('opens related works from Overview and Atlas through the Vue navigation', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      books: [
        { id: 1, title: 'Brazil story', author: 'Author One', country: 'Brazil', continent: 'South America', region: 'South America' },
        { id: 2, title: 'French story', author: 'Author Two', country: 'France', continent: 'Europe', region: 'Western Europe' },
      ],
      revision: 'initial', mappings: { geoscheme: {}, aliases: {} },
    }),
  }))
  render(App, { global: { plugins: [createPinia()] } })
  const nav = within(await screen.findByRole('navigation', { name: 'Main' }))
  await fireEvent.click(nav.getByRole('button', { name: 'Overview' }))
  await fireEvent.click(await screen.findByRole('button', { name: 'Countries', exact: true }))
  await fireEvent.update(screen.getByRole('searchbox', { name: 'Search countries' }), 'Brazil')
  await fireEvent.click(screen.getByRole('button', { name: 'View country Brazil in Collection (1)' }))
  expect(screen.getByRole('button', { name: 'Brazil story', exact: true })).toBeVisible()
  await fireEvent.click(screen.getByRole('button', { name: 'Back to Overview' }))
  await fireEvent.click(nav.getByRole('button', { name: 'Collection' }))
  expect(screen.getByRole('button', { name: 'French story', exact: true })).toBeVisible()

  await fireEvent.click(nav.getByRole('button', { name: 'Atlas' }))
  await fireEvent.update(await screen.findByRole('combobox', { name: 'Atlas continent' }), 'Europe')
  await fireEvent.update(screen.getByRole('combobox', { name: 'Atlas region' }), 'Western Europe')
  await fireEvent.update(screen.getByRole('combobox', { name: 'Atlas country' }), 'France')
  await fireEvent.update(screen.getByRole('searchbox', { name: 'Filter works in country' }), 'French')
  await fireEvent.click(screen.getByRole('button', { name: 'View in Collection (1)' }))
  expect(screen.getByRole('button', { name: 'French story', exact: true })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Brazil story', exact: true })).toBeNull()
  await fireEvent.click(screen.getByRole('button', { name: 'French story', exact: true }))
  expect(screen.getByRole('region', { name: 'Details for French story' })).toBeVisible()
  await fireEvent.click(nav.getByRole('button', { name: 'Collection' }))
  expect(screen.queryByRole('region', { name: 'Details for French story' })).toBeNull()
})

it('retries a failed catalog load and shows the empty collection state', async () => {
  const request = vi.fn().mockRejectedValueOnce(new Error('Local database unavailable')).mockResolvedValueOnce({
    ok: true,
    json: async () => ({ books: [], revision: 'initial', mappings: { geoscheme: {}, aliases: {} } }),
  })
  vi.stubGlobal('fetch', request)
  render(App, { global: { plugins: [createPinia()] } })
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the collection.')
  const retry = await screen.findByRole('button', { name: 'Retry' })
  await waitFor(() => expect(retry).toBeEnabled())
  await fireEvent.click(retry)
  expect(await screen.findByText('Collection is empty')).toBeVisible()
  expect(request).toHaveBeenCalledTimes(2)
})

it('keeps Collection visible after a write error and reloads the saved read status', async () => {
  const book = { id: 1, title: 'Read Recovery', author: 'Writer', year: '1900', country: 'Brazil',
    region: 'South America', continent: 'South America', read: false, tags: [] }
  const catalog = { books: [book], revision: 'initial', mappings: { geoscheme: {}, aliases: {} } }
  const request = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => catalog })
    .mockResolvedValueOnce({ ok: false, status: 500 })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ ...catalog, revision: 'latest' }) })
  vi.stubGlobal('fetch', request)
  render(App, { global: { plugins: [createPinia()] } })
  const read = await screen.findByRole('checkbox', { name: 'Mark Read Recovery as read' })
  await fireEvent.click(read)
  const failure = await screen.findByRole('alert')
  expect(failure).toHaveTextContent('Could not confirm the database operation')
  expect(screen.getByRole('heading', { name: 'Collection' })).toBeVisible()
  expect(read).not.toBeChecked()

  await fireEvent.click(within(failure).getByRole('button', { name: 'Reload collection' }))
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  expect(screen.getByRole('checkbox', { name: 'Mark Read Recovery as read' })).not.toBeChecked()
  expect(request).toHaveBeenCalledTimes(3)
})

it('recomputes a CSV preview against the latest catalog after a revision conflict', async () => {
  const book = { id: 5, title: 'CSV Recovery', author: 'Writer', year: '1900', country: 'Brazil',
    region: 'South America', continent: 'South America', pages: 120, tags: [], read: false }
  const mappings = { geoscheme: {}, aliases: {} }
  const request = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ books: [book], revision: 'initial', mappings }) })
    .mockResolvedValueOnce({ ok: false, status: 409 })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ books: [{ ...book, pages: 140 }], revision: 'external', mappings }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ revision: 'saved' }) })
  vi.stubGlobal('fetch', request)
  render(App, { global: { plugins: [createPinia()] } })
  await screen.findByRole('button', { name: 'CSV' })
  const csv = new File(['ID,Pages\n5,160'], 'updates.csv', { type: 'text/csv' })
  Object.defineProperty(csv, 'text', { value: async () => 'ID,Pages\n5,160' })
  await fireEvent.change(screen.getByLabelText('Choose CSV updates'), { target: { files: [csv] } })
  const review = await screen.findByRole('dialog', { name: 'Review CSV updates' })
  await fireEvent.click(within(review).getByRole('button', { name: 'Apply updates' }))
  expect(await within(review).findByRole('alert')).toHaveTextContent('Could not apply this CSV')

  await fireEvent.click(within(review).getByRole('button', { name: 'Reload collection' }))
  await waitFor(() => expect(within(review).getByText('Current: 140')).toBeVisible())
  expect(review).toHaveTextContent('Proposed: 160')
  await fireEvent.click(within(review).getByRole('button', { name: 'Apply updates' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(JSON.parse(request.mock.calls[3][1].body)).toMatchObject({ action: 'csvEdit', books: [{ id: 5, pages: 160 }] })
})

it('shows the saved mapping snapshot and requires review after a conflict', async () => {
  const original = { geoscheme: {}, aliases: { existing: 'Brazil' } }
  const latest = { geoscheme: {}, aliases: { existing: 'Brazil', 'other-tab': 'France' } }
  const request = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ books: [], revision: 'initial', mappings: original }) })
    .mockResolvedValueOnce({ ok: true, json: async () => original })
    .mockResolvedValueOnce({ ok: false, status: 409 })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ books: [], revision: 'external', mappings: latest }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ revision: 'saved' }) })
  vi.stubGlobal('fetch', request)
  render(App, { global: { plugins: [createPinia()] } })
  await fireEvent.click(await screen.findByLabelText('Settings'))
  await fireEvent.click(screen.getByRole('button', { name: 'Atlas Editor' }))
  const editor = await screen.findByRole('region', { name: 'Atlas Mapping Editor' })
  await within(editor).findByRole('button', { name: 'EU' })
  await fireEvent.update(within(editor).getByRole('textbox', { name: 'Alias' }), 'local-alias')
  await fireEvent.update(within(editor).getByRole('combobox', { name: 'Official country' }), 'Brazil')
  await fireEvent.click(within(editor).getByRole('button', { name: 'Add alias' }))
  await fireEvent.click(within(editor).getByRole('button', { name: 'Save Mappings' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('changed in another tab')

  await fireEvent.click(screen.getByRole('button', { name: 'Reload collection' }))
  const review = await within(editor).findByRole('alert')
  await fireEvent.click(within(review).getByText('Latest saved mapping snapshot'))
  expect(within(review).getByTestId('saved-mapping-snapshot')).toHaveTextContent('"other-tab": "France"')
  const save = within(editor).getByRole('button', { name: 'Save Mappings' })
  expect(save).toBeDisabled()
  await fireEvent.update(within(editor).getByRole('textbox', { name: 'Alias' }), 'other-tab')
  await fireEvent.update(within(editor).getByRole('combobox', { name: 'Official country' }), 'France')
  await fireEvent.click(within(editor).getByRole('button', { name: 'Add alias' }))
  await fireEvent.click(within(review).getByRole('checkbox', {
    name: 'I reviewed the saved snapshot and want to keep these pending changes.',
  }))
  await fireEvent.click(save)
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Region mappings saved'))
  expect(JSON.parse(request.mock.calls[4][1].body).mappings.aliases).toEqual({
    ...latest.aliases, 'local-alias': 'Brazil',
  })
})

it('opens the Atlas Mapping Editor and reports a successful save', async () => {
  const mappings = {
    geoscheme: { EU: [{ 'Northern Europe': ['Norway'] }] }, aliases: { no: 'Norway' },
  }
  const request = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ books: [], revision: 'initial', mappings }) })
    .mockResolvedValueOnce({ ok: true, json: async () => mappings })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ revision: 'saved' }) })
  vi.stubGlobal('fetch', request)
  render(App, { global: { plugins: [createPinia()] } })
  await fireEvent.click(await screen.findByLabelText('Settings'))
  await fireEvent.click(screen.getByRole('button', { name: 'Atlas Editor' }))
  await fireEvent.click(await screen.findByRole('button', { name: 'Save Mappings' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Region mappings saved and synced successfully!')
  expect(JSON.parse(request.mock.calls[2][1].body)).toMatchObject({ action: 'edit', mappings })
})
