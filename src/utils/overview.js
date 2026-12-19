import { collectionCountry } from './collection.js'
import { centuryLabel, centuryOf } from './collectionSearch.js'
import { parseYear } from './dataUtils.js'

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
  return Object.fromEntries(Object.entries(labels).map(([field, values]) => {
    const counts = new Map()
    if (field === 'period') periods.forEach(label => counts.set(label, 0))
    for (const book of books) {
      for (const label of values(book)) {
        if (label) counts.set(label, (counts.get(label) || 0) + 1)
      }
    }
    return [field, Array.from(counts, ([label, count]) => ({ field, label, count }))]
  }))
}
