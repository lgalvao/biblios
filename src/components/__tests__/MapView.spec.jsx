import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import MapView from '../MapView'
import { collectionSummary } from '../../utils/collection'

vi.mock('../WorldMap', () => ({
  default: ({ onCountryClick }) => <button onClick={() => onCountryClick('gb')}>Select UK</button>
}))

const books = [
  { id: 1, country: 'England', continent: 'Europe', region: 'Northern Europe', title: 'One', author: 'A', originalLanguage: 'English', read: true },
  { id: 2, country: 'Wales', continent: 'Europe', region: 'Northern Europe', title: 'Two', author: 'B', originalLanguage: 'Welsh', read: false },
  { id: 3, country: 'Brazil', continent: 'South America', region: 'South America', title: 'Three', author: 'C', originalLanguage: 'Portuguese', read: false }
]

describe('Atlas', () => {
  it('counts represented countries independently of reading status', () => {
    expect(collectionSummary(books)).toEqual({ Works: 3, Authors: 3, Countries: 2, Languages: 3 })
    render(<MapView books={books} />)
    expect(screen.getByText('2 countries represented')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Select UK'))
    expect(screen.getByText('2 works · 2 authors · 2 languages')).toBeInTheDocument()
    expect(screen.queryByText(/books read/i)).not.toBeInTheDocument()
  })

  it('exports only the country search results and clears dependent filters', () => {
    const onExport = vi.fn()
    render(<MapView books={books} onExportFilteredCSV={onExport} />)
    const choose = (field, value) => fireEvent.change(screen.getByLabelText('Atlas ' + field), { target: { value } })
    choose('region', 'Northern Europe')
    choose('country', 'UK')
    fireEvent.change(screen.getByLabelText('Filter works in country'), { target: { value: 'Two' } })
    fireEvent.click(screen.getByLabelText('Export matching works'))
    expect(onExport).toHaveBeenCalledWith([books[1]], 'UK_books.csv')
    choose('continent', 'South America')
    expect(screen.getByLabelText('Atlas region')).toHaveValue('')
    expect(screen.getByLabelText('Atlas country')).toHaveValue('')
    expect(screen.getByText('1 country represented')).toBeInTheDocument()
  })
})

it('offers a broader selection only when the country exists in the canon', () => {
  const open = vi.fn()
  const { rerender } = render(<MapView books={books.slice(2)} allBooks={books} onOpenSelection={open} />)
  fireEvent.click(screen.getByText('Select UK'))
  expect(screen.getByText(/No works match/)).toBeVisible()
  fireEvent.click(screen.getByText('View all in Collection (2)'))
  expect(open).toHaveBeenCalledWith({ group: { field: 'country', label: 'UK' }, category: 'all' })
  rerender(<MapView books={books.slice(2)} />)
  expect(screen.getByText(/No works from this country in the canon/)).toBeVisible()
  expect(screen.queryByText(/View all in Collection/)).toBeNull()
})

it('opens a region without requiring a country', () => {
  const open = vi.fn()
  render(<MapView books={books} onOpenSelection={open} />)
  fireEvent.change(screen.getByLabelText('Atlas region'), { target: { value: 'Northern Europe' } })
  fireEvent.click(screen.getByText('View in Collection (2)'))
  expect(open).toHaveBeenCalledWith({ region: 'Northern Europe', continent: '', group: null, query: '' })
})

it('shows a compact preview and restores focus on Escape', () => {
  render(<MapView books={books} />)
  fireEvent.click(screen.getByText('Select UK'))
  const preview = screen.getByRole('dialog', { name: /UK/ })
  expect(preview).toHaveTextContent('One')
  expect(preview).not.toHaveTextContent('Welsh')
  expect(screen.queryByRole('checkbox')).toBeNull()
  fireEvent.keyDown(screen.getByLabelText('Filter works in country'), { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByLabelText('Atlas country')).toHaveFocus()
})

it('orders the preview and export, keeps missing years last and remembers the column', () => {
  const works = [
    { ...books[0], title: 'Zeta', author: 'Émile', year: '120 BC' },
    { ...books[1], title: 'Água', author: 'Zora', year: '420 BC' },
    { ...books[0], id: 8, title: 'Moon', author: 'Ana', year: '' },
    { ...books[0], id: 9, title: 'Book', author: 'Ana', year: '1800' },
    books[2]
  ]
  const onExport = vi.fn()
  render(<MapView books={works} onExportFilteredCSV={onExport} />)
  const titles = () => screen.getAllByRole('row').slice(1).map(row => row.cells[0].textContent)
  const sort = name => fireEvent.click(screen.getByRole('button', { name }))
  fireEvent.click(screen.getByText('Select UK'))
  expect(titles()).toEqual(['Água', 'Book', 'Moon', 'Zeta'])
  sort('Author')
  expect(titles()).toEqual(['Book', 'Moon', 'Zeta', 'Água'])
  sort('Year')
  expect(titles()).toEqual(['Água', 'Zeta', 'Book', 'Moon'])
  sort('Year')
  expect(titles()).toEqual(['Book', 'Zeta', 'Água', 'Moon'])
  fireEvent.click(screen.getByLabelText('Export matching works'))
  expect(onExport.mock.calls[0][0].map(b => b.title)).toEqual(titles())
  fireEvent.change(screen.getByLabelText('Atlas country'), { target: { value: 'Brazil' } })
  expect(screen.getByRole('columnheader', { name: 'Year' })).toHaveAttribute('aria-sort', 'descending')
})
