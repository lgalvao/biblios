import { cleanup, fireEvent, render, screen, within } from '@testing-library/vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import OverviewView from './OverviewView.vue'
import { useLibraryStore } from './libraryStore.js'
import { downloadCsv } from '../utils/downloadText.js'

vi.mock('./libraryStore.js', () => ({ useLibraryStore: vi.fn() }))
vi.mock('./CollectionExports.vue', () => ({ default: { template: '<div>Collection exports</div>' } }))
vi.mock('../utils/downloadText.js', () => ({ downloadCsv: vi.fn() }))

const category = 'Stories'
const books = [
  ...Array.from({ length: 12 }, (_, index) => ({
    id: index + 1,
    title: 'Volume ' + index,
    author: 'Author ' + String(index + 1).padStart(2, '0'),
    year: '1900',
    category,
    country: 'Brazil',
    region: 'South America',
    continent: 'South America',
    originalLanguage: 'Portuguese',
    pages: 120,
    read: index < 2,
    finishedOn: index < 2 ? '2025-03-04' : '',
    startedOn: index === 2 ? '2026-01-02' : '',
  })),
  {
    id: 13, title: 'Novel', author: 'Novel Author', year: '2000', category: 'Novel',
    country: 'Japan', region: 'East Asia', continent: 'Asia', originalLanguage: 'Japanese',
    pages: 180, read: true,
  },
]

beforeEach(() => useLibraryStore.mockReturnValue({ books }))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

it('filters the Overview by category and opens that category in Collection', async () => {
  const onSelect = vi.fn()
  render(OverviewView, { props: { onSelect } })
  await fireEvent.click(screen.getByRole('button', { name: /^Stories/ }))

  expect(screen.getByRole('heading', { name: 'Stories' })).toBeVisible()
  expect(screen.getByText('12 works')).toBeVisible()
  await fireEvent.click(screen.getByRole('button', { name: 'View in Collection' }))
  expect(onSelect).toHaveBeenCalledWith({ group: null, category: 'Stories' })
})

it('searches, sorts, paginates, clears and exports the current indicator rows', async () => {
  render(OverviewView)
  const index = screen.getByRole('region', { name: 'Explore the canon' })
  const table = within(index).getByRole('table', { name: 'Works by authors' })
  expect(within(table).getAllByRole('row')).toHaveLength(11)
  const authorHeader = within(table).getByRole('columnheader', { name: 'Authors' })
  await fireEvent.click(within(authorHeader).getByRole('button', { name: 'Authors' }))
  expect(authorHeader).toHaveAttribute('aria-sort', 'ascending')
  await fireEvent.click(within(authorHeader).getByRole('button', { name: 'Authors' }))
  expect(authorHeader).toHaveAttribute('aria-sort', 'descending')
  await fireEvent.click(within(index).getByRole('button', { name: 'Next page' }))
  expect(within(index).getByText('11–13 of 13')).toBeVisible()

  const search = within(index).getByRole('searchbox', { name: 'Search authors' })
  await fireEvent.update(search, 'Novel Author')
  expect(within(index).getByText('1–1 of 1')).toBeVisible()
  await fireEvent.update(search, 'no matching author')
  expect(within(index).getByText('No matching authors.')).toBeVisible()
  await fireEvent.click(within(index).getByRole('button', { name: 'Clear search' }))
  expect(within(index).getByText('1–10 of 13')).toBeVisible()
  await fireEvent.click(within(index).getByRole('button', { name: 'Indicator CSV' }))
  expect(downloadCsv).toHaveBeenCalledWith(expect.stringContaining('Author 12,1'), 'biblios_authors.csv')
})

it('switches chronology scale and opens a matching period selection', async () => {
  const onSelect = vi.fn()
  render(OverviewView, { props: { onSelect } })
  await fireEvent.click(screen.getByRole('button', { name: 'Periods' }))
  const period = screen.getByRole('button', { name: 'View 1900-1924 in Collection (12)' })
  expect(period).toBeVisible()
  await fireEvent.click(period)
  expect(onSelect).toHaveBeenCalledWith({
    group: { field: 'period', label: '1900-1924', count: 12 }, category: 'all',
  })
})

it('shows reading totals and completed years for the selected category', async () => {
  render(OverviewView)
  await fireEvent.click(screen.getByRole('button', { name: /^Stories/ }))
  await fireEvent.click(screen.getByText('My reading history', { exact: true }))
  expect(screen.getByText('2 works read (17%) · 240 / 1,440 pages')).toBeVisible()
  expect(screen.getByText('1 in progress · 0 completed without a finish date')).toBeVisible()
  expect(screen.getByText('2025', { exact: true })).toBeVisible()
})
