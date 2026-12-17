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
  await waitFor(() => expect(screen.queryByText('Loading library…')).not.toBeInTheDocument())
  const input = container.querySelector('input[type=file]')
  const csv = 'Title,Author,Year,Country,Region,Continent,Read,OriginalLanguage,Pages,Description,Tags,Category\n' +
    'Death in Spring,Merce Rodoreda,1986,Spain,Southern Europe,Europe,,Catalan,150,,,Novel\n' +
    'Death and Spring,Merce Rodoreda,1986,Spain,Southern Europe,Europe,,Catalan,151,,,Novel'
  fireEvent.change(input, { target: { files: [new File([csv], 'test.csv')] } })
  await waitFor(() => expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Death in Spring')))
  expect(request).toHaveBeenCalledTimes(1)
})
