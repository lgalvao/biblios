// @vitest-environment node
import { expect, it } from 'vitest'
import { filterCollection } from '../collectionFilters'
import { indexCollection, searchCollection } from '../collectionSearch'

const base = {
  author: 'José Silva', year: '1950', category: 'Novel', country: 'Brazil',
  continent: 'South America', region: 'South America', originalLanguage: 'Portuguese',
  tags: ['fiction'], read: false,
}
const books = [
  { ...base, title: 'Across the river', pages: 120, startedOn: '2026-01-01' },
  { ...base, title: 'Beyond the river', pages: 200, read: true },
  { ...base, title: 'River notes', pages: '', category: 'Essay' },
  { ...base, title: 'River stones', pages: 300, year: '1850', country: 'Portugal',
    continent: 'Europe', region: 'Southern Europe', author: 'Ana Silva', tags: [] },
]
const index = indexCollection(books)
const titles = results => results.map(book => book.title)

it('intersects search with reading, geography, metadata, and date filters', () => {
  const matches = searchCollection(index, '"the river"')
  expect(titles(filterCollection(matches, {
    filterRead: 'progress', selectedCountry: 'brazil', filterContinent: 'South America',
    filterRegion: 'South America', filterTag: 'fiction', selectedAuthor: 'JOSÉ SILVA',
    selectedLanguage: 'portuguese', selectedCategory: 'Novel', filterCentury: '20',
  }))).toEqual(['Across the river'])
  expect(titles(filterCollection(matches, { filterRead: 'read' }))).toEqual(['Beyond the river'])
  expect(titles(filterCollection(index, { filterRead: 'unread', filterCentury: '19' }))).toEqual(['River stones'])
})

it('honors the Atlas phrase and Overview group together', () => {
  expect(titles(filterCollection(index, {
    atlasQuery: 'jose silva', group: { field: 'category', label: 'Essay' },
  }))).toEqual(['River notes'])
})

it.each([
  [{ filterPagesDir: 'under', filterPagesVal: '200' }, ['Across the river']],
  [{ filterPagesDir: 'over', filterPagesVal: '200' }, ['River stones']],
  [{ filterPagesDir: 'between', filterPagesVal: '120', filterPagesValMax: '200' }, ['Across the river', 'Beyond the river']],
  [{ filterPagesDir: 'between', filterPagesValMax: '200' }, ['Across the river', 'Beyond the river']],
  [{ filterPagesDir: 'between', filterPagesVal: '200' }, ['Beyond the river', 'River stones']],
])('applies page limits and excludes works without a page count (%o)', (filters, expected) => {
  expect(titles(filterCollection(index, filters))).toEqual(expected)
})
