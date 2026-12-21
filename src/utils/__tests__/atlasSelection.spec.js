// @vitest-environment node
import { expect, it } from 'vitest'
import { atlasSelection } from '../atlasSelection'

const base = { continent: 'Europe', region: 'Northern Europe', originalLanguage: 'English' }
const books = [
  { ...base, id: 1, title: 'River Á', author: 'Ana', country: 'England', year: '400 BC' },
  { ...base, id: 2, title: 'River B', author: 'Ana', country: 'Scotland', year: '' },
  { ...base, id: 3, title: 'River C', author: 'Bob', country: 'Wales', year: '120 BC' },
  { ...base, id: 4, title: 'Lake', author: 'Chris', country: 'France', region: 'Western Europe', year: '1800' },
  { ...base, id: 5, title: 'River Brazil', author: 'Ana', country: 'Brazil',
    continent: 'South America', region: 'South America', year: '1900' },
]
const state = {
  continent: 'Europe', region: 'Northern Europe', selectedCountry: 'UK', search: ' river ',
  sort: { column: 'year', direction: 'desc' },
}

it('groups UK entries and sorts filtered works with missing years last', () => {
  const result = atlasSelection(books, books, state)
  expect(result.continents).toEqual(['Europe', 'South America'])
  expect(result.regions).toEqual(['Northern Europe', 'Western Europe'])
  expect(result.names).toEqual(['UK'])
  expect(result.summary).toEqual({ Works: 3, Authors: 2, Countries: 1, Languages: 1 })
  expect(result.currentBooks.map(book => book.id)).toEqual([3, 1, 2])
  expect(result.selection).toEqual({
    continent: 'Europe', region: 'Northern Europe', group: { field: 'country', label: 'UK' }, query: 'river',
  })
})

it('searches for a phrase inside a single field and keeps the country total', () => {
  const found = atlasSelection(books, books, { ...state, search: 'river a' })
  expect(found.currentBooks.map(book => book.id)).toEqual([1])
  expect(atlasSelection(books, books, { ...state, search: 'river ana' }).currentBooks).toEqual([])
  expect(found.countryTotal).toBe(3)
})

it('offers the full catalog scope when a selected country is outside the filters', () => {
  const result = atlasSelection(books.slice(3), books, state)
  expect(result.stats).toBeUndefined()
  expect(result.currentBooks).toEqual([])
  expect(result.countryTotal).toBe(3)
  expect(result.broaderSelection).toEqual({ group: { field: 'country', label: 'UK' }, category: 'all' })
  const region = atlasSelection(books, books, { ...state, selectedCountry: null, search: '' })
  expect(region.currentBooks).toEqual(books.slice(0, 3))
  expect(region.selection.group).toBeNull()
})

it('keeps related catalog names mapped to the same shape', () => {
  const works = [
    { ...books[4], country: 'French Canada', continent: 'North America', region: 'North America' },
    { ...books[4], country: 'Canada', continent: 'North America', region: 'North America' },
  ]
  expect(atlasSelection(works, works, {
    ...state, continent: '', region: '', selectedCountry: 'Canada', search: '', sort: { column: 'title', direction: 'asc' },
  }).relatedNames).toEqual(['French Canada'])
})
