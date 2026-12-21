import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import Dashboard from '../Dashboard';

const mockBooks = [
  {
    id: 1,
    title: "Book One",
    author: "Author A",
    year: "1961",
    country: "Spain",
    region: "Southern Europe",
    continent: "Europe",
    read: true,
    originalLanguage: "Spanish",
    pages: 100,
    description: "Nice book.",
    tags: ["classic", "fiction"]
  },
  {
    id: 2,
    title: "Book Two",
    author: "Author B",
    year: "1987",
    country: "Hungary",
    region: "Eastern Europe",
    continent: "Europe",
    read: false,
    originalLanguage: "Hungarian",
    pages: 200,
    description: "Good book.",
    tags: ["fiction", "history"]
  }
];

const button = name => screen.getByRole('button', { name })
const dimension = name => within(screen.getByRole('group', { name: 'Explore by' })).getByText(name)

it('keeps personal data collapsed and avoids redundant category cards', () => {
  const books = mockBooks.map(b => ({ ...b, category: 'Drama', tags: [] }))
  const open = vi.fn()
  render(<Dashboard books={books} category="Drama" onOpenGroup={open} />)
  expect(screen.getByText('2 authors')).toBeVisible()
  expect(screen.queryByText('Categories')).toBeNull()
  expect(screen.queryByText('Tags')).toBeNull()
  expect(screen.getAllByRole('table')).toHaveLength(1)
  fireEvent.click(button('View in Collection'))
  expect(open).toHaveBeenCalledWith()
  const history = screen.getByText('My reading history').closest('details')
  expect(history.open).toBe(false)
  fireEvent.click(screen.getByText('My reading history'))
  expect(history).toHaveTextContent('1 work read (50%)')
  expect(history).toHaveTextContent('100 / 300')
})

it('offers one searchable dimension and one empty state', () => {
  render(<Dashboard books={mockBooks} />)
  fireEvent.click(dimension('Tags'))
  expect(screen.getByText('fiction').closest('tr')).toHaveTextContent('2')
  expect(screen.getByText('classic').closest('tr')).toHaveTextContent('1')
  const search = screen.getByLabelText('Search tags')
  fireEvent.change(search, { target: { value: 'hist' } })
  expect(screen.getByText('history')).toBeVisible()
  expect(screen.queryByText('classic')).toBeNull()
  fireEvent.change(search, { target: { value: 'no match' } })
  expect(screen.getAllByText(/No matching tags/)).toHaveLength(1)
  fireEvent.click(button('Clear search'))
  expect(search).toHaveValue('')
  fireEvent.click(dimension('Languages'))
  expect(screen.getByText('Spanish')).toBeVisible()
  expect(screen.queryByText('classic')).toBeNull()
})

it('returns null when empty', () => {
  expect(render(<Dashboard books={[]} />).container.firstChild).toBeNull()
})

it('opens every century and period, including BC, unknown and ordinal suffixes', () => {
  const open = vi.fn()
  const years = ['1', '1010', '1110', '1211', '2005', '2102', '2201', 'Unknown', '370 BC']
  render(<Dashboard books={years.map(year => ({ ...mockBooks[0], year }))} onOpenGroup={open} />)
  fireEvent.click(button(/earlier centuries/))
  for (const label of ['1st', '11th', '12th', '13th', '21st', '22nd', '23rd']) {
    expect(screen.getByText(label + ' Century')).toBeVisible()
  }
  expect(screen.getByText('Unknown')).toBeVisible()
  fireEvent.click(screen.getByText('4th Century BC'))
  expect(open).toHaveBeenCalledWith({ field: 'century', label: '4th Century BC', count: 1 })
  fireEvent.click(button('Periods'))
  fireEvent.click(screen.getByText('Pre-1850'))
  expect(open).toHaveBeenCalledWith({ field: 'period', label: 'Pre-1850', count: 5 })
})

it('uses UK, Americas and Asia and Oceania throughout', () => {
  const countries = ['England', 'Scotland', 'Wales', 'Northern Ireland', 'UK']
  const continents = ['South America', 'Central America', 'North America', 'Asia', 'Oceania']
  render(<Dashboard books={countries.map((country, i) => ({ ...mockBooks[0], country, continent: continents[i] }))} />)
  expect(button('View Americas in Collection (3)')).toBeVisible()
  expect(button('View Asia and Oceania in Collection (2)')).toBeVisible()
  fireEvent.click(dimension('Countries'))
  expect(button('View country UK in Collection (5)')).toBeVisible()
})

it('shows only meaningful tags', () => {
  render(<Dashboard books={[{ ...mockBooks[0], tags: ['Valid', '', null, undefined] }]} />)
  fireEvent.click(dimension('Tags'))
  expect(screen.getByText('Valid')).toBeVisible()
})

it('exports all matching rows in display order and scopes the report to the whole category', async () => {
  const books = Array.from({ length: 13 }, (_, i) => ({
    ...mockBooks[0], author: i ? 'Writer ' + i : 'Other', category: 'Drama'
  }))
  const create = vi.fn(() => 'blob:test')
  const revoke = vi.fn()
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = create
    static revokeObjectURL = revoke
  })
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  try {
    render(<Dashboard books={books} category="Drama" />)
    fireEvent.change(screen.getByLabelText('Search authors'), { target: { value: 'writer' } })
    fireEvent.click(within(screen.getByRole('table')).getByText('Authors'))
    fireEvent.click(button('Next page'))
    expect(screen.getByText('Writer 12')).toBeVisible()
    fireEvent.click(screen.getByText('Export'))
    expect(screen.getByText('Authors · 12 rows')).toBeVisible()
    expect(screen.getByText('Statistics · Drama · 13 works')).toBeVisible()
    fireEvent.click(button('Download indicator CSV'))
    const text = await new Promise(resolve => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.readAsText(create.mock.calls[0][0])
    })
    expect(text.split('\r\n')).toEqual(['Authors,Works', ...Array.from({ length: 12 }, (_, i) => 'Writer ' + (i + 1) + ',1')])
    expect(click).toHaveBeenCalled()
    expect(revoke).toHaveBeenCalled()
  } finally {
    click.mockRestore()
    vi.unstubAllGlobals()
  }
})
