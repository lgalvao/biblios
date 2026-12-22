import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import CollectionView from './CollectionView.vue'
import { useLibraryStore } from './libraryStore.js'

vi.mock('./libraryStore.js', () => ({ useLibraryStore: vi.fn() }))

const books = [
  { id: 1, title: 'Alpha Story', author: 'Alice Writer', year: '1900', country: 'Brazil', continent: 'South America', region: 'South America', originalLanguage: 'Portuguese', category: 'Stories', pages: 120, tags: ['mystery'], read: false },
  { id: 2, title: 'Beta Story', author: 'Alice Writer', year: '2000', country: 'Brazil', continent: 'South America', region: 'South America', originalLanguage: 'Portuguese', category: 'Stories', pages: 240, tags: [], read: true },
  { id: 3, title: 'Novel', author: 'Bob Writer', year: '1950', country: 'France', continent: 'Europe', region: 'Western Europe', originalLanguage: 'French', category: 'Novel', pages: 300, tags: ['classic'], read: false, description: 'An unusual search phrase in the description.' },
]

beforeEach(() => useLibraryStore.mockReturnValue({ books, syncStatus: 'synced', save: vi.fn().mockResolvedValue(true) }))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

it('starts with filters collapsed and applies the shared category scope', () => {
  render(CollectionView, { props: { category: 'Stories' } })
  expect(screen.getByRole('button', { name: 'Filters' })).toHaveAttribute('aria-expanded', 'false')
  expect(screen.getByRole('table', { name: 'Works in collection' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Alpha Story', exact: true })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Beta Story', exact: true })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Novel', exact: true })).toBeNull()
})

it('filters by author and clears the active filter chip', async () => {
  render(CollectionView)
  await fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
  expect(screen.getByRole('combobox', { name: 'Author' })).toBeVisible()
  await fireEvent.update(screen.getByRole('combobox', { name: 'Author' }), 'Alice Writer')
  expect(screen.getAllByRole('row')).toHaveLength(3)
  expect(screen.queryByRole('button', { name: 'Novel', exact: true })).toBeNull()
  await fireEvent.click(screen.getByRole('button', { name: 'Remove Author filter: Alice Writer' }))
  expect(screen.getByRole('button', { name: 'Novel', exact: true })).toBeVisible()
})

it('sorts the visible works by year in both directions', async () => {
  render(CollectionView)
  const table = screen.getByRole('table', { name: 'Works in collection' })
  const year = within(table).getByRole('button', { name: 'Year' })
  await fireEvent.click(year)
  expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Alpha Story')
  await fireEvent.click(year)
  expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Beta Story')
})

it('searches extended fields and recovers from an empty query result', async () => {
  render(CollectionView)
  const search = screen.getByRole('textbox', { name: 'Search collection' })
  await fireEvent.update(search, 'unusual search phrase')
  expect(screen.getByText('No results for “unusual search phrase”')).toBeVisible()
  await fireEvent.click(screen.getByRole('button', { name: 'Include more fields' }))
  expect(screen.getByRole('button', { name: 'Novel', exact: true })).toBeVisible()
  await fireEvent.update(search, 'not in the catalog')
  await fireEvent.click(screen.getByRole('button', { name: 'Clear query' }))
  expect(screen.getByRole('button', { name: 'Alpha Story', exact: true })).toBeVisible()
})

it('opens a work, filters from a row and restores the previous result list', async () => {
  render(CollectionView)
  await fireEvent.click(screen.getByRole('button', { name: 'Alpha Story', exact: true }))
  const details = screen.getByRole('region', { name: 'Details for Alpha Story' })
  expect(details).toBeVisible()
  await fireEvent.click(within(details).getByRole('button', { name: 'Alice Writer' }))
  expect(screen.getByRole('button', { name: 'Back to previous results' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Novel', exact: true })).toBeNull()
  await fireEvent.click(screen.getByRole('button', { name: 'Back to previous results' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Novel', exact: true })).toBeVisible())
})

it('keeps the current search when applying an author filter from a row', async () => {
  render(CollectionView)
  const search = screen.getByRole('textbox', { name: 'Search collection' })
  await fireEvent.update(search, 'Alpha')
  const author = within(screen.getByTestId('mobile-work-meta')).getByRole('button', { name: 'Filter current results by author: Alice Writer' })
  await fireEvent.click(author)
  expect(search).toHaveValue('Alpha')
  expect(screen.getByRole('button', { name: 'Alpha Story', exact: true })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Beta Story', exact: true })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Back to previous results' })).toBeNull()
})

it('loads the next result page when the end sentinel intersects', async () => {
  let intersect
  const observe = vi.fn()
  const disconnect = vi.fn()
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) { intersect = callback }
    observe = observe
    disconnect = disconnect
  })
  const manyBooks = Array.from({ length: 51 }, (_, index) => ({
    ...books[0], id: index + 10, title: 'Work ' + String(index).padStart(2, '0'),
  }))
  useLibraryStore.mockReturnValue({ books: manyBooks, syncStatus: 'synced', save: vi.fn() })
  render(CollectionView)
  await waitFor(() => expect(observe).toHaveBeenCalled())
  expect(screen.queryByRole('button', { name: 'Work 50', exact: true })).toBeNull()
  intersect([{ isIntersecting: true }])
  expect(await screen.findByRole('button', { name: 'Work 50', exact: true })).toBeVisible()
  await waitFor(() => expect(disconnect).toHaveBeenCalled())
})

it('updates global category selection from a row and shows the return-to-origin chip', async () => {
  const onCategoryChange = vi.fn()
  render(CollectionView, { props: { originName: 'Overview', onCategoryChange } })
  await fireEvent.click(screen.getAllByRole('button', { name: 'Filter current results by category: Stories' })[0])
  expect(onCategoryChange).toHaveBeenCalledWith('Stories')
  expect(screen.getByRole('button', { name: 'Back to Overview' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Remove Category filter: Stories' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Novel', exact: true })).toBeNull()
})

it('opens search help and confirms clearing the finish date before changing read status', async () => {
  const save = vi.fn().mockResolvedValue(true)
  const finishedBook = { ...books[1], id: 4, title: 'Finished Story', finishedOn: '2025-05-06', read: true }
  useLibraryStore.mockReturnValue({ books: [...books, finishedBook], syncStatus: 'synced', save })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  render(CollectionView)
  await fireEvent.click(screen.getByRole('button', { name: 'Search help' }))
  expect(screen.getByText(/Search covers title, author, country/)).toBeVisible()
  await fireEvent.click(screen.getByRole('checkbox', { name: 'Mark Finished Story as read' }))
  expect(confirm).toHaveBeenCalledWith('Mark as unread and clear the finish date?')
  expect(save).not.toHaveBeenCalled()
  confirm.mockRestore()
})

it('combines a page range and clears the filters back to the full collection', async () => {
  const onCategoryChange = vi.fn()
  render(CollectionView, { props: { originName: 'Overview', onCategoryChange } })
  await fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
  await fireEvent.click(screen.getByText('More filters', { exact: true }))
  await fireEvent.update(screen.getByRole('combobox', { name: 'Page range' }), 'between')
  await fireEvent.update(screen.getByRole('spinbutton', { name: 'Minimum pages' }), '200')
  await fireEvent.update(screen.getByRole('spinbutton', { name: 'Maximum pages' }), '250')
  expect(screen.getByRole('button', { name: 'Beta Story', exact: true })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Alpha Story', exact: true })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Novel', exact: true })).toBeNull()

  await fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(onCategoryChange).toHaveBeenCalledWith('all')
  expect(screen.getByRole('button', { name: 'Alpha Story', exact: true })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Beta Story', exact: true })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Novel', exact: true })).toBeVisible()
})

it('saves read status and asks the application to delete after the second action', async () => {
  const save = vi.fn().mockResolvedValue(true)
  useLibraryStore.mockReturnValue({ books, syncStatus: 'synced', save })
  const view = render(CollectionView)
  await fireEvent.click(screen.getByRole('checkbox', { name: 'Mark Alpha Story as read' }))
  expect(save).toHaveBeenCalledWith('edit', [{ ...books[0], read: true }])

  await fireEvent.click(screen.getByRole('button', { name: 'Delete Alpha Story' }))
  await fireEvent.click(screen.getByRole('button', { name: 'Confirm deletion of Alpha Story' }))
  expect(view.emitted('delete')).toEqual([[books[0]]])
})

it('filters by a language value and restores the prior results', async () => {
  render(CollectionView)
  await fireEvent.click(screen.getByRole('button', { name: 'Alpha Story', exact: true }))
  const details = screen.getByRole('region', { name: 'Details for Alpha Story' })
  const language = within(details).getByRole('button', { name: 'Portuguese' })
  await fireEvent.click(language)
  expect(screen.getByRole('button', { name: 'Back to previous results' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Alpha Story', exact: true })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Novel', exact: true })).toBeNull()
  await fireEvent.click(screen.getByRole('button', { name: 'Back to previous results' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Novel', exact: true })).toBeVisible())
  await waitFor(() => expect(within(screen.getByRole('region', { name: 'Details for Alpha Story' }))
    .getByRole('button', { name: 'Portuguese' })).toHaveFocus())
})

it('restores focus to a work after the application undoes a deletion', async () => {
  const view = render(CollectionView, { props: { focusBookId: 2 } })
  const title = screen.getByRole('button', { name: 'Beta Story', exact: true })
  await waitFor(() => expect(title).toHaveFocus())
  expect(view.emitted('focus-restored')).toHaveLength(1)
})
