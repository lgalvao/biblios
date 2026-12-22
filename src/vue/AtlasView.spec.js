import { cleanup, fireEvent, render, screen, within } from '@testing-library/vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import AtlasView from './AtlasView.vue'
import { useLibraryStore } from './libraryStore.js'
import { downloadWorksCsv } from '../utils/downloadText.js'

vi.mock('./libraryStore.js', () => ({ useLibraryStore: vi.fn() }))
vi.mock('../utils/downloadText.js', () => ({ downloadWorksCsv: vi.fn() }))

const books = [
  { id: 1, title: 'Atlas Vue Brazil Alpha', author: 'Atlas Author', year: '1900', country: 'Brazil', continent: 'South America', region: 'South America', originalLanguage: 'Portuguese' },
  { id: 2, title: 'Atlas Vue Brazil Beta', author: 'Second Author', year: '2000', country: 'Brazil', continent: 'South America', region: 'South America', originalLanguage: 'Portuguese' },
  { id: 3, title: 'Atlas Vue Canada', author: 'Northern Author', year: '1800', country: 'Canada', continent: 'North America', region: 'Northern America', originalLanguage: 'English' },
  { id: 4, title: 'Atlas Vue French Canada', author: 'Northern Author', year: '1900', country: 'French Canada', continent: 'North America', region: 'Northern America', originalLanguage: 'French' },
  { id: 5, title: 'Atlas Vue France', author: 'Western Author', year: '1950', country: 'France', continent: 'Europe', region: 'Western Europe', originalLanguage: 'French' },
]

beforeEach(() => useLibraryStore.mockReturnValue({ books }))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

it('shows related country names and sends the same filtered selection to Collection', async () => {
  const onSelect = vi.fn()
  render(AtlasView, { props: { onSelect } })
  await fireEvent.update(screen.getByRole('combobox', { name: 'Atlas continent' }), 'North America')
  await fireEvent.update(screen.getByRole('combobox', { name: 'Atlas region' }), 'Northern America')
  await fireEvent.update(screen.getByRole('combobox', { name: 'Atlas country' }), 'Canada')

  const panel = screen.getByRole('dialog', { name: 'Canada' })
  expect(within(panel).getByText('French Canada (1)')).toBeVisible()
  await fireEvent.click(within(panel).getByRole('button', { name: 'French Canada (1)' }))
  expect(within(screen.getByRole('dialog', { name: 'French Canada' })).getByRole('heading', { name: 'French Canada' })).toBeVisible()
  await fireEvent.click(screen.getByRole('button', { name: 'View in Collection (1)' }))
  expect(onSelect).toHaveBeenCalledWith({
    continent: 'North America', region: 'Northern America',
    group: { field: 'country', label: 'French Canada' }, query: '',
  })
})

it('searches, sorts, exports and opens country works in Collection', async () => {
  const onSelect = vi.fn()
  render(AtlasView, { props: { onSelect } })
  await fireEvent.update(screen.getByRole('combobox', { name: 'Atlas country' }), 'Brazil')
  const panel = screen.getByRole('dialog', { name: 'Brazil' })
  const table = within(panel).getByRole('table', { name: 'Works from Brazil' })
  const search = within(panel).getByRole('searchbox', { name: 'Filter works in country' })
  await fireEvent.update(search, 'Beta')
  expect(within(table).getAllByRole('row')).toHaveLength(2)
  expect(within(table).getAllByRole('row')[1].textContent).toContain('Atlas Vue Brazil Beta')
  await fireEvent.click(within(panel).getByRole('button', { name: 'Export matching works' }))
  expect(downloadWorksCsv).toHaveBeenCalledWith([books[1]], 'Brazil_books.csv')

  await fireEvent.update(search, 'missing work')
  await fireEvent.click(within(panel).getByRole('button', { name: 'Clear search' }))
  const year = within(panel).getByRole('button', { name: 'Year' })
  await fireEvent.click(year)
  await fireEvent.click(year)
  expect(within(table).getAllByRole('row')[1].textContent).toContain('Atlas Vue Brazil Beta')
  await fireEvent.click(within(panel).getByRole('button', { name: 'View in Collection (2)' }))
  expect(onSelect).toHaveBeenCalledWith({
    continent: '', region: '', group: { field: 'country', label: 'Brazil' }, query: '',
  })
})

it('can open a country outside the active geography and view its full catalog entries', async () => {
  const onSelect = vi.fn()
  render(AtlasView, { props: { onSelect } })
  await fireEvent.update(screen.getByRole('combobox', { name: 'Atlas continent' }), 'Europe')
  await fireEvent.update(screen.getByRole('combobox', { name: 'Atlas region' }), 'Western Europe')
  await fireEvent.click(screen.getByRole('button', { name: 'Brazil · 0 works' }))
  const panel = screen.getByRole('dialog', { name: 'Brazil' })
  expect(within(panel).getByText('No works match the current filters.')).toBeVisible()
  await fireEvent.click(within(panel).getByRole('button', { name: 'View all in Collection (2)' }))
  expect(onSelect).toHaveBeenCalledWith({ group: { field: 'country', label: 'Brazil' }, category: 'all' })
})

it('closes the panel on Escape and returns focus to the country picker', async () => {
  render(AtlasView)
  const countrySelect = screen.getByRole('combobox', { name: 'Atlas country' })
  await fireEvent.update(countrySelect, 'Brazil')
  await fireEvent.keyDown(screen.getByRole('dialog', { name: 'Brazil' }), { key: 'Escape' })
  expect(screen.queryByRole('dialog', { name: 'Brazil' })).toBeNull()
  expect(countrySelect).toHaveFocus()
})

it('selects and toggles a country from the map', async () => {
  render(AtlasView)
  await fireEvent.click(screen.getByRole('button', { name: 'Brazil · 2 works' }))
  expect(screen.getByRole('dialog', { name: 'Brazil' })).toBeVisible()
  await fireEvent.click(screen.getByRole('button', { name: 'Brazil · 2 works' }))
  expect(screen.queryByRole('dialog', { name: 'Brazil' })).toBeNull()
})

it('limits the Atlas to the selected category', async () => {
  const categorized = books.map((book, index) => ({ ...book, category: index === 0 ? 'Stories' : 'Novel' }))
  useLibraryStore.mockReturnValue({ books: categorized })
  render(AtlasView, { props: { category: 'Stories' } })
  await fireEvent.update(screen.getByRole('combobox', { name: 'Atlas country' }), 'Brazil')
  const panel = screen.getByRole('dialog', { name: 'Brazil' })
  expect(within(panel).getByText('1 work · 1 author · 1 language')).toBeVisible()
  expect(within(panel).getByRole('row', { name: /Atlas Vue Brazil Alpha/ })).toBeVisible()
  expect(within(panel).queryByRole('row', { name: /Atlas Vue Brazil Beta/ })).toBeNull()
})
