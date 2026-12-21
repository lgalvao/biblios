import { parseYear } from './dataUtils.js'
import { collectionCountry, collectionSummary } from './collection.js'
import { matchesAtlasQuery } from './collectionSearch.js'
import { mapCode } from './worldMapData.js'

const alphabet = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

function compareWorks(a, b, { column, direction }) {
  const left = column === 'year' ? parseYear(a.year) : a[column]?.trim()
  const right = column === 'year' ? parseYear(b.year) : b[column]?.trim()
  const missingLeft = left == null || left === ''
  const missingRight = right == null || right === ''
  if (missingLeft !== missingRight) return missingLeft ? 1 : -1
  const order = missingLeft ? 0 : column === 'year' ? left - right : alphabet.compare(left, right)
  return (direction === 'asc' ? order : -order) ||
    alphabet.compare(a.title, b.title) || alphabet.compare(a.author, b.author)
}

const options = (items, key) => [...new Set(items.map(book => book[key]).filter(Boolean))].sort()

export function atlasSelection(books, allBooks, { continent, region, selectedCountry, search, sort }) {
  const inContinent = books.filter(book => !continent || book.continent === continent)
  const visible = inContinent.filter(book => !region || book.region === region)
  const countryStats = Map.groupBy(visible, book => collectionCountry(book.country))
  const catalog = Map.groupBy(allBooks, book => collectionCountry(book.country))
  const names = [...countryStats.keys()].filter(Boolean).sort()
  const selectedCode = mapCode(selectedCountry)
  const relatedNames = selectedCode ? names.filter(name =>
    name !== selectedCountry && mapCode(name) === selectedCode) : []
  const stats = countryStats.get(selectedCountry)
  const countryTotal = catalog.get(selectedCountry)?.length || 0
  const currentBooks = selectedCountry
    ? (stats || []).filter(book => matchesAtlasQuery(book, search)).sort((a, b) => compareWorks(a, b, sort))
    : visible
  const group = selectedCountry ? { field: 'country', label: selectedCountry } : null

  return {
    continents: options(books, 'continent'),
    regions: options(inContinent, 'region'),
    visible, countryStats, catalog, names, relatedNames, stats, countryTotal, currentBooks,
    summary: collectionSummary(stats || []),
    selection: { continent, region, group, query: search.trim() },
    broaderSelection: { group, category: 'all' },
  }
}
