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
