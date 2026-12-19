import { collectionCountry } from './collection.js'
import { centuryLabel, centuryOf } from './collectionSearch.js'
import { normalizeForSearch, parseYear } from './dataUtils.js'

const periods = ['Pre-1850', '1850-1874', '1875-1899', '1900-1924', '1925-1949', '1950-1974', '1975-1999', '2000+']

function period(year) {
  const value = parseYear(year)
  if (!value) return 'Unknown'
  if (value < 1850) return periods[0]
  if (value >= 2000) return periods.at(-1)
  return periods[1 + Math.floor((value - 1850) / 25)]
}

function continent(name) {
  if (['North America', 'South America', 'Central America'].includes(name)) return 'Americas'
  if (['Asia', 'Oceania'].includes(name)) return 'Asia and Oceania'
  return name
}

const labels = {
  country: b => [collectionCountry(b.country)],
  region: b => [b.region],
  continent: b => [continent(b.continent)],
  language: b => [b.originalLanguage],
  century: b => [centuryLabel(centuryOf(b.year))],
  author: b => [b.author?.trim()],
  category: b => [b.category],
  tag: b => Array.isArray(b.tags) ? [...new Set(b.tags)] : [],
  period: b => [period(b.year)]
}

export function matchesOverview(book, { field, label }) {
  return labels[field](book).includes(label)
}

export function overviewGroups(books) {
  const chronology = new Map()
  for (const book of books) {
    const century = centuryOf(book.year)
    chronology.set(centuryLabel(century), century || Infinity)
  }
  return Object.fromEntries(Object.entries(labels).map(([field, values]) => {
    const counts = new Map()
    if (field === 'period') periods.forEach(label => counts.set(label, 0))
    for (const book of books) {
      for (const label of values(book)) {
        if (label) counts.set(label, (counts.get(label) || 0) + 1)
      }
    }
    const items = Array.from(counts, ([label, count]) => ({ field, label, count }))
    if (field === 'century') items.sort((a, b) => chronology.get(a.label) - chronology.get(b.label))
    return [field, items]
  }))
}

const alphabet = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

export function rankedGroups(groups, search = '', column = 'count', direction = 'desc') {
  const term = normalizeForSearch(search)
  const result = groups.filter(item => item.count && normalizeForSearch(item.label).includes(term))
  return result.sort((a, b) => {
    const names = alphabet.compare(a.label, b.label)
    const delta = column === 'count' ? a.count - b.count : names
    return (direction === 'desc' ? -delta : delta) || names
  })
}
