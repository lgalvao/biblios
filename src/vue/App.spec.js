import { createPinia } from 'pinia'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/vue'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App.vue'

afterEach(() => {
  cleanup()
  localStorage.clear()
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
  const search = screen.getByRole('searchbox', { name: 'Search collection' })
  await fireEvent.update(search, 'sao')
  expect(screen.getByText('São Paulo')).toBeVisible()
  await fireEvent.update(search, 'missing')
  expect(screen.getByText('No matching works')).toBeVisible()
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

it('shows the remaining works when requested and resets the limit with a new search', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      books: Array.from({ length: 51 }, (_, id) => ({ id, title: 'Work ' + String(id).padStart(2, '0') })),
      revision: 'initial', mappings: { geoscheme: {}, aliases: {} },
    }),
  }))
  render(App, { global: { plugins: [createPinia()] } })
  await fireEvent.click(await screen.findByRole('button', { name: 'Show more' }))
  expect(screen.getByText('Work 50')).toBeVisible()
  await fireEvent.update(screen.getByRole('searchbox'), 'Work')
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
