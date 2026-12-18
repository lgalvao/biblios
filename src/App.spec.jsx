import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import App from './App'

afterEach(() => {
  cleanup()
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
  const row = (await screen.findByText(book.title)).closest('tr')
  const checkbox = row.querySelector('input[type=checkbox]')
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

it('cancels a duplicate CSV before replacing any books', async () => {
  const request = vi.fn().mockResolvedValue({ ok: true, json: async () => ({
    books: [], mappings: { geoscheme: {}, aliases: {} }, revision: 'first'
  }) })
  const confirm = vi.fn(() => false)
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
  vi.stubGlobal('fetch', request)
  vi.stubGlobal('confirm', confirm)
  const { container } = render(<App />)
  await waitFor(() => expect(screen.queryByText('Loading collection…')).not.toBeInTheDocument())
  const input = container.querySelector('input[type=file]')
  const csv = 'Title,Author,Year,Country,Region,Continent,Read,OriginalLanguage,Pages,Description,Tags,Category\n' +
    'Death in Spring,Merce Rodoreda,1986,Spain,Southern Europe,Europe,,Catalan,150,,,Novel\n' +
    'Death and Spring,Merce Rodoreda,1986,Spain,Southern Europe,Europe,,Catalan,151,,,Novel'
  fireEvent.change(input, { target: { files: [new File([csv], 'test.csv')] } })
  await waitFor(() => expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Death in Spring')))
  expect(request).toHaveBeenCalledTimes(1)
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
  expect(screen.getByRole('navigation').querySelectorAll('button')).toHaveLength(3)
  const search = await screen.findByRole('textbox', { name: 'Search collection' })
  fireEvent.change(search, { target: { value: 'One' } })
  expect(screen.queryByRole('combobox', { name: 'Reading status' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Overview' }))
  fireEvent.click(await screen.findByRole('button', { name: /Drama/ }, { timeout: 5000 }))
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
  await screen.findByRole('button', { name: /Drama/ }, { timeout: 5000 })
  fireEvent.click(screen.getByRole('button', { name: 'Collection' }))
  expect(screen.getByText('2 works')).toBeVisible()
  fireEvent.click(screen.getByText(/Back to previous results/))
  expect(search).toHaveValue('borges argentina')
  expect(screen.getByRole('region', { name: 'Details for Ficciones' })).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Collection' }))
  expect(screen.queryByRole('region', { name: 'Details for Ficciones' })).not.toBeInTheDocument()
  expect(screen.getByText('Ficciones')).toHaveAttribute('aria-expanded', 'false')
  expect(search).toHaveValue('borges argentina')
  expect(screen.queryByText('The Chairs')).not.toBeInTheDocument()
})
