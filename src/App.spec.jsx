import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import App from './App'

afterEach(() => {
  cleanup()
  sessionStorage.clear()
  vi.unstubAllGlobals()
})

it('loads the database and sends only the checked book with its revision', async () => {
  const book = { id: 10, title: 'A test title', author: 'Ana', year: '1990', country: 'Brazil',
    originalLanguage: 'Portuguese', region: '', continent: '', tags: [], pages: 20,
    description: '', category: 'Novel', read: false }
  const storage = new Map()
  vi.stubGlobal('localStorage', { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) })
  localStorage.setItem('books_library_master', '[]')
  const request = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({
      books: [book, { ...book, id: 11, title: 'Z' }],
      mappings: { geoscheme: {}, aliases: {} }, revision: 'first'
    }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ revision: 'second' }) })
    .mockResolvedValueOnce({ ok: false, status: 409 })
  vi.stubGlobal('fetch', request)
  render(<App />)
  const checkbox = await screen.findByRole('checkbox', { name: 'Mark A test title as read' })
  fireEvent.click(checkbox)
  await waitFor(() => expect(checkbox).toBeChecked())
  expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({
    action: 'edit', revision: 'first', books: [{ ...book, read: true }]
  })
  expect(localStorage.getItem('books_library_master')).toBe('[]')
  fireEvent.click(checkbox)
  expect(await screen.findByRole('alert')).toHaveTextContent('Another tab')
  expect(JSON.parse(request.mock.calls[2][1].body).revision).toBe('second')
})

it('keeps the canon primary and preserves a collection search across tabs', async () => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  const book = { id: 1, title: 'One', author: 'A', country: 'Brazil', year: '1970',
    category: 'Drama', tags: [], read: false, originalLanguage: 'Portuguese' }
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({
    books: [book], mappings: { geoscheme: {}, aliases: {} }, revision: 'first'
  }) }))
  render(<App />)
  expect(await screen.findByText('World Literary Canon')).toBeInTheDocument()
  expect(within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('button')).toHaveLength(3)
  const search = await screen.findByRole('textbox', { name: 'Search collection' })
  fireEvent.change(search, { target: { value: 'One' } })
  expect(screen.queryByRole('combobox', { name: 'Reading status' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Overview' }))
  fireEvent.click(await screen.findByRole('button', { name: /^Drama/ }, { timeout: 5000 }))
  fireEvent.click(screen.getByRole('button', { name: 'Collection' }))
  expect(search).toHaveValue('One')
  expect(screen.getByLabelText('Category:')).toHaveValue('Drama')
  fireEvent.click(screen.getByLabelText('Settings'))
  expect(screen.getByText('Atlas Editor')).toBeVisible()
})

it('retains the work draft on a conflict and prevents a stale retry', async () => {
  const book = { id: 10, title: 'A test title', author: 'Ana', year: '1990', country: 'Brazil',
    originalLanguage: 'Portuguese', region: 'South America', continent: 'South America', tags: [], pages: 20,
    description: '', category: 'Novel', read: false }
  const request = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({
      books: [book], mappings: { geoscheme: {}, aliases: {} }, revision: 'first'
    }) })
    .mockResolvedValueOnce({ ok: false, status: 409 })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
  vi.stubGlobal('fetch', request)
  render(<App />)
  fireEvent.click(await screen.findByTitle('Edit'))
  const year = await screen.findByLabelText('Publication year')
  fireEvent.change(year, { target: { value: '1991' } })
  fireEvent.click(screen.getByText('Save Changes'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Another tab')
  expect(year).toHaveValue('1991')
  expect(screen.getByText('Save Changes')).toBeDisabled()
  expect(request).toHaveBeenCalledTimes(2)
})

it('broadens a search without losing the query and restores the expanded work after exploring a century', async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
  const books = [
    { id: 1, title: 'Ficciones', author: 'Jorge Luis Borges', country: 'Argentina', year: '1944', category: 'Stories' },
    { id: 2, title: 'The Chairs', author: 'Eugène Ionesco', country: 'France', year: '1952', category: 'Drama' }
  ].map(b => ({ ...b, read: false, originalLanguage: '', tags: [], pages: '' }))
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({
    books, mappings: { geoscheme: {}, aliases: {} }, revision: 'first'
  }) }))
  render(<App />)
  const search = await screen.findByRole('textbox', { name: 'Search collection' })
  fireEvent.change(search, { target: { value: 'borges argentina' } })
  const category = screen.getByLabelText('Category:')
  fireEvent.change(category, { target: { value: 'Drama' } })
  expect(screen.getByText(/1 work matches outside/)).toBeVisible()
  fireEvent.click(screen.getByText('Show matches across the collection'))
  expect(search).toHaveValue('borges argentina')
  expect(category).toHaveValue('all')
  fireEvent.click(screen.getByText('Ficciones'))
  fireEvent.click(screen.getByRole('button', { name: '20th Century' }))
  expect(screen.getByText('The Chairs')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Overview' }))
  await screen.findByRole('button', { name: /^Drama/ }, { timeout: 5000 })
  fireEvent.click(screen.getByRole('button', { name: 'Collection' }))
  expect(screen.getByText('2 works')).toBeVisible()
  fireEvent.click(screen.getByText(/Back to previous results/))
  expect(search).toHaveValue('borges argentina')
  expect(screen.getByRole('region', { name: 'Details for Ficciones' })).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Collection' }))
  expect(screen.queryByRole('region', { name: 'Details for Ficciones' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Ficciones' })).toHaveAttribute('aria-expanded', 'false')
  expect(search).toHaveValue('borges argentina')
  expect(screen.queryByText('The Chairs')).not.toBeInTheDocument()
})

async function exportSelection() {
  const download = vi.fn(() => 'blob:test')
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = download
    static revokeObjectURL = vi.fn()
  })
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  fireEvent.click(screen.getByTitle('Export'))
  fireEvent.click(screen.getByRole('button', { name: 'CSV', exact: true }))
  click.mockRestore()
  return new Promise(resolve => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.readAsText(download.mock.calls[0][0])
  })
}

it('opens the exact Overview selection, exports it and returns to the breakdown', async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
  const books = Array.from({ length: 14 }, (_, id) => ({
    id: id + 1, title: 'Volume ' + id, author: 'Writer', year: '1900',
    country: id === 13 ? 'France' : id % 2 ? 'Scotland' : 'England',
    category: id === 12 ? 'Drama' : 'Novel', tags: [], read: false
  }))
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({
    books, mappings: { geoscheme: {}, aliases: {} }, revision: 'first'
  }) }))
  render(<App />)
  const search = await screen.findByLabelText('Search collection')
  fireEvent.change(search, { target: { value: 'absent' } })
  const category = screen.getByLabelText('Category:')
  fireEvent.change(category, { target: { value: 'Novel' } })
  fireEvent.click(screen.getByText('Overview'))
  fireEvent.click(await screen.findByRole('button', { name: 'Countries' }))
  const breakdown = screen.getByLabelText('Search countries')
  fireEvent.change(breakdown, { target: { value: 'UK' } })
  const overview = screen.getByTestId('overview-scroll')
  const collection = screen.getByTestId('collection-scroll')
  const table = screen.getByTestId('collection-table-scroll')
  overview.scrollTop = 207
  collection.scrollTop = 40
  table.scrollTop = 310
  const trigger = screen.getByRole('button', { name: 'View country UK in Collection (12)' })
  trigger.focus()
  fireEvent.click(trigger)
  expect(collection.scrollTop).toBe(0)
  expect(table.scrollTop).toBe(0)
  expect(screen.getByText(/Back to Overview/)).toHaveFocus()
  overview.scrollTop = 0
  expect(search).toHaveValue('')
  expect(screen.getByText('12 works')).toBeVisible()
  const csv = await exportSelection()
  expect(csv.split('\r\n').slice(1).map(row => row.split(',')[0])).toEqual(books.slice(0, 12).map(b => b.title).sort((a, b) => a.localeCompare(b)))
  fireEvent.click(screen.getByRole('button', { name: 'Volume 0', exact: true }))
  fireEvent.click(screen.getByRole('button', { name: 'Writer', exact: true }))
  expect(screen.getByText('14 works', { selector: '[role=status]' })).toBeVisible()
  fireEvent.click(screen.getByText(/Back to previous results/))
  expect(screen.getByText('12 works', { selector: '[role=status]' })).toBeVisible()
  fireEvent.click(screen.getByLabelText('Remove Country filter: UK'))
  expect(screen.getByText('13 works', { selector: '[role=status]' })).toBeVisible()
  fireEvent.click(screen.getByText('Clear filters'))
  fireEvent.click(screen.getByText(/Back to Overview/))
  expect(screen.getByRole('button', { name: /^Novel/, pressed: true })).toBeVisible()
  expect(breakdown).toBeVisible()
  expect(breakdown).toHaveValue('UK')
  expect(overview.scrollTop).toBe(207)
  expect(trigger).toHaveFocus()
})

it('carries the Atlas title or author phrase and restores the map after broadening', async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
  const base = { title: 'A', author: 'José Silva', category: 'Novel', country: 'Brazil',
    continent: 'South America', region: 'South America', tags: [], read: false, year: '1970' }
  const books = [
    { ...base, id: 1, title: 'First' },
    { ...base, id: 2, title: 'Second', author: 'José da Silva', tags: ['Jose Silva'] },
    { ...base, id: 3, title: 'Third', category: 'Drama' },
    { ...base, id: 4, title: 'Fourth', country: 'Chile' }
  ]
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({
    books, mappings: { geoscheme: {}, aliases: {} }, revision: 'first'
  }) }))
  render(<App />)
  fireEvent.change(await screen.findByLabelText('Search collection'), { target: { value: 'missing' } })
  const choose = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
  choose('Category:', 'Novel')
  fireEvent.click(screen.getByText('Atlas'))
  await screen.findByRole('combobox', { name: 'Atlas continent' }, { timeout: 5000 })
  choose('Atlas continent', 'South America')
  choose('Atlas region', 'South America')
  choose('Atlas country', 'Brazil')
  choose('Filter works in country', 'jose silva')
  fireEvent.click(screen.getByText('View in Collection (1)'))
  expect(screen.getByText('1 work')).toBeVisible()
  expect(screen.getByRole('button', { name: 'First' })).toBeVisible()
  const csv = await exportSelection()
  expect(csv.split('\r\n').slice(1)).toEqual(['First,José Silva,1970,Brazil,,,Novel'])
  fireEvent.click(screen.getByLabelText('Remove Title or author filter: jose silva'))
  expect(screen.getByText('2 works')).toBeVisible()
  fireEvent.click(screen.getByLabelText('Remove Country filter: Brazil'))
  expect(screen.getByText('3 works')).toBeVisible()
  fireEvent.click(screen.getByText('Clear filters'))
  expect(screen.getByText('4 works')).toBeVisible()
  fireEvent.click(screen.getByText(/Back to Atlas/))
  expect(screen.getByLabelText('Category:')).toHaveValue('Novel')
  expect(screen.getByLabelText('Atlas region')).toHaveValue('South America')
  expect(screen.getByLabelText('Atlas continent')).toHaveValue('South America')
  expect(screen.getByLabelText('Atlas country')).toHaveValue('Brazil')
  expect(screen.getByLabelText('Filter works in country')).toHaveValue('jose silva')
  expect(screen.getByText('View in Collection (1)')).toBeVisible()
})

it('restores each exploration step with its details, filters, sort, scroll and focus', async () => {
  const base = { author: 'Franz Kafka', country: 'Czechia', originalLanguage: 'German',
    category: 'Novel', year: '1920', pages: 100, tags: [], read: true }
  const books = [
    { ...base, id: 1, title: 'Diaries', description: 'A long description. '.repeat(40) + 'Last paragraph.' },
    { ...base, id: 2, title: 'The Trial' },
    { ...base, id: 3, title: 'The Grandmother', author: 'Božena Němcová', originalLanguage: 'Czech' },
    { ...base, id: 4, title: 'The Magic Mountain', author: 'Thomas Mann', country: 'Germany' }
  ]
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({
    books, mappings: { geoscheme: {}, aliases: {} }, revision: 'first'
  }) }))

  render(<App />)
  const search = await screen.findByLabelText('Search collection')
  const button = name => screen.getByRole('button', { name, exact: true })
  const click = name => fireEvent.click(button(name))
  const back = () => click('← Back to previous results')
  const filters = screen.getByRole('button', { name: 'Filters' })
  fireEvent.change(search, { target: { value: 'Diaries' } })
  fireEvent.click(filters)
  fireEvent.change(screen.getByLabelText('Reading status'), { target: { value: 'read' } })
  fireEvent.change(screen.getByLabelText('Category:'), { target: { value: 'Novel' } })
  const year = screen.getByRole('columnheader', { name: 'Year' })
  fireEvent.click(within(year).getByRole('button'))
  for (const [field, value] of [['author', 'Franz Kafka'], ['country', 'Czechia'], ['language', 'German']]) {
    const row = screen.getByRole('row', { name: /Diaries/ })
    const [filterButton] = within(row).getAllByRole('button', { name: `Filter current results by ${field}: ${value}`, exact: true })
    fireEvent.click(filterButton)
    expect(screen.getByLabelText(`Remove ${field[0].toUpperCase() + field.slice(1)} filter: ${value}`)).toBeVisible()
    expect(search).toHaveValue('Diaries')
    expect(screen.queryByRole('button', { name: 'The Trial' })).toBeNull()
  }

  const card = screen.getByTestId('collection-scroll')
  const table = screen.getByTestId('collection-table-scroll')
  click('Diaries')
  const preview = button('Read full description')
  expect(preview).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByText(/Last paragraph/)).not.toBeInTheDocument()
  fireEvent.click(preview)
  expect(screen.getByText(/Last paragraph/)).toBeVisible()
  card.scrollTop = 35
  table.scrollTop = 120
  click('Franz Kafka')
  expect(button('← Back to previous results')).toHaveFocus()
  expect(search).toHaveValue('')
  expect(button('The Trial')).toBeVisible()
  click('The Trial')
  click('Czechia')
  click('The Grandmother')
  click('Božena Němcová')
  expect(screen.queryByRole('button', { name: 'The Trial' })).toBeNull()

  back()
  expect(button('Božena Němcová')).toHaveFocus()
  expect(button('The Trial')).toBeVisible()
  back()
  expect(button('Czechia')).toHaveFocus()
  expect(screen.queryByRole('button', { name: 'The Grandmother' })).toBeNull()
  back()
  expect(button('Franz Kafka')).toHaveFocus()
  expect(button('Diaries')).toHaveAttribute('aria-expanded', 'true')
  expect(search).toHaveValue('Diaries')
  expect(screen.getByLabelText('Reading status')).toHaveValue('read')
  expect(screen.getByLabelText('Category:')).toHaveValue('Novel')
  expect(year).toHaveAttribute('aria-sort', 'ascending')
  expect(button('Show less')).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByText(/Last paragraph/)).toBeVisible()
  expect(card.scrollTop).toBe(35)
  expect(table.scrollTop).toBe(120)

  click('German')
  expect(button('The Magic Mountain')).toBeVisible()
  back()
  expect(button('German')).toHaveFocus()
  expect(screen.queryByRole('button', { name: 'The Magic Mountain' })).toBeNull()
  click('Show less')
  expect(screen.queryByText(/Last paragraph/)).not.toBeInTheDocument()
  click('Collection')
  expect(screen.queryByRole('region', { name: 'Details for Diaries' })).not.toBeInTheDocument()
  click('Diaries')
  expect(button('Read full description')).toHaveAttribute('aria-expanded', 'false')
})

it('reads CSV asynchronously, reports read errors, and applies only reviewed fields', async () => {
  const book = { id: 7, title: 'CSV work', author: 'Ana', year: '1990', country: 'Brazil',
    originalLanguage: 'Portuguese', region: '', continent: '', tags: [], pages: 20,
    description: '', category: 'Novel', read: false }
  const request = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({
      books: [book], mappings: { geoscheme: {}, aliases: {} }, revision: 'first'
    }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ revision: 'second' }) })
  vi.stubGlobal('fetch', request)
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
  try {
    render(<App />)
    await screen.findByText(book.title)
    const settings = screen.getByLabelText('Settings')
    const menu = settings.closest('details')
    menu.open = true
    const theme = screen.getByRole('button', { name: /Use (light|dark) theme/ })
    const oldTheme = document.documentElement.dataset.bsTheme
    fireEvent.click(theme)
    expect(document.documentElement.dataset.bsTheme).not.toBe(oldTheme)
    fireEvent.keyDown(theme, { key: 'Escape' })
    expect(menu.open).toBe(false)
    expect(settings).toHaveFocus()

    menu.open = true
    const input = screen.getByLabelText('Choose CSV updates')
    const choose = vi.spyOn(input, 'click').mockImplementation(() => {})
    fireEvent.click(screen.getByRole('button', { name: 'Update works from CSV' }))
    expect(choose).toHaveBeenCalledOnce()
    expect(menu.open).toBe(false)

    const upload = text => fireEvent.change(input, { target: { files: [{ name: 'pages.csv', text }] } })
    upload(async () => { throw new Error('Cannot read file') })
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot read file')
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Review CSV updates' })).getByRole('button', { name: 'Cancel' }))
    upload(async () => 'ID,Pages\n7,45')
    expect(await screen.findByText('Proposed: 45')).toBeVisible()
    expect(request).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Apply updates' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({
      action: 'csvEdit', revision: 'first', books: [{ ...book, pages: 45 }]
    })
  } finally {
    cleanup()
    delete HTMLDialogElement.prototype.showModal
    delete HTMLDialogElement.prototype.close
  }
})

it('sends deletion and undo with the same work identity', async () => {
  const book = { id: 9, title: 'Undo this work', author: 'Ana', year: '1990', country: 'Brazil',
    originalLanguage: 'Portuguese', tags: [], pages: 20, category: 'Novel', read: false }
  const response = data => ({ ok: true, json: async () => data })
  const request = vi.fn()
    .mockResolvedValueOnce(response({ books: [book], revision: 'a', mappings: { aliases: {}, geoscheme: {} } }))
    .mockResolvedValueOnce(response({ revision: 'b' }))
    .mockResolvedValueOnce(response({ revision: 'c' }))
  vi.stubGlobal('fetch', request)
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Delete Undo this work' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm deletion of Undo this work' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  expect(await screen.findByText(book.title)).toBeVisible()
  expect(request.mock.calls.slice(1).map(([, options]) => JSON.parse(options.body))).toEqual([
    { action: 'delete', revision: 'a', books: [{ id: 9 }] },
    { action: 'restore', revision: 'b', books: [book] },
  ])
})

it('saves the Atlas configuration from Settings', async () => {
  const mappings = { aliases: {}, geoscheme: { EU: [{ 'Northern Europe': ['Sweden'] }] } }
  const response = data => ({ ok: true, json: async () => data })
  const request = vi.fn()
    .mockResolvedValueOnce(response({ books: [], revision: 'a', mappings }))
    .mockResolvedValueOnce(response(mappings))
    .mockResolvedValueOnce(response({ revision: 'b' }))
  vi.stubGlobal('fetch', request)
  render(<App />)
  const settings = await screen.findByLabelText('Settings')
  settings.closest('details').open = true
  fireEvent.click(screen.getByRole('button', { name: 'Atlas Editor' }))
  expect(await screen.findByText('Sweden')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Save Mappings' }))
  expect(await screen.findByText('Region mappings saved and synced successfully!')).toBeVisible()
  expect(JSON.parse(request.mock.calls[2][1].body)).toEqual({
    action: 'edit', revision: 'a', books: [], mappings,
  })
})
