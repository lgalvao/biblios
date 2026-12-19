import { normalizeForSearch, parseYear } from './dataUtils.js'

export function centuryOf(year) {
  const value = parseYear(year)
  if (!value) return 0
  return Math.sign(value) * Math.ceil(Math.abs(value) / 100)
}

export function centuryLabel(value) {
  if (!value) return 'Unknown'
  const n = Math.abs(value)
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({1: 'st', 2: 'nd', 3: 'rd'}[n % 10] || 'th')
  return n + suffix + ' Century' + (value < 0 ? ' BC' : '')
}

function normalize(text) {
  return normalizeForSearch(String(text ?? '')).replace(/\s+/g, ' ')
}

// Keep fields separate so a quoted phrase cannot span title and author.
export function indexCollection(books, extended) {
  return books.map(book => {
    const fields = [book.title, book.author, book.country, book.originalLanguage, book.category, ...(book.tags || [])]
    if (extended) fields.push(book.description, book.year, book.continent, book.region, book.pages)
    return { book, century: centuryOf(book.year), fields: fields.map(normalize) }
  })
}

export function searchCollection(index, query) {
  const terms = Array.from(normalize(query).matchAll(/"([^"]*)"?|[^"\s]+/g),
    match => (match[1] ?? match[0]).trim()).filter(Boolean)
  if (!terms.length) return index
  return index.filter(({ fields }) => terms.every(term => fields.some(field => field.includes(term))))
}

export function collectionOptions(books) {
  const unique = values => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b))
  return {
    authors: unique(books.map(b => b.author)),
    countries: unique(books.map(b => b.country)),
    continents: unique(books.map(b => b.continent)),
    regions: unique(books.map(b => b.region)),
    languages: unique(books.map(b => b.originalLanguage)),
    tags: unique(books.flatMap(b => b.tags || [])),
    centuries: [...new Set(books.map(b => centuryOf(b.year)))].sort((a, b) => b - a)
  }
}

// The Atlas matches a continuous phrase within either title or author.
export function matchesAtlasQuery(book, query) {
  const phrase = normalizeForSearch(query)
  return !phrase || normalizeForSearch(book.title).includes(phrase) ||
    normalizeForSearch(book.author).includes(phrase)
}
