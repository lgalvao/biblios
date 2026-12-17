import { catalogKey } from './catalogKeys.js'

function fold(text) {
  return catalogKey(text).normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

function near(a, b) {
  if (a === b) return true
  if (Math.min(a.length, b.length) < 8 || Math.abs(a.length - b.length) > 1) return false
  if (a.length > b.length) return near(b, a)
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return a.slice(i + Number(a.length === b.length)) === b.slice(i + 1)
}

function similarTitles(a, b) {
  if (a === b) return true
  // Distinguish numbered volumes and plays such as Richard II and Richard III.
  const parts = /\b(?:[ivxlcdm]+|\d+)\b/g
  if (String(a.match(parts)) !== String(b.match(parts))) return false
  if (near(a, b)) return true
  const core = s => s.split(' ').filter(w => !['a','an','the','of','and','in'].includes(w)).join(' ')
  const x = core(a), y = core(b)
  return x && (x === y || (x.includes(' ') && y.endsWith(' ' + x)) ||
    (y.includes(' ') && x.endsWith(' ' + y)))
}

// One warning per incoming row. Keep the first occurrence as the comparison
// target so skipping flagged rows never removes both copies of a work.
export function findDuplicates(incoming, existing = []) {
  const titles = new Map(), authors = new Map(), matches = []
  function index(map, key, entry) {
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(entry)
  }
  function visit(book, check) {
    const title = fold(book.title), author = fold(book.author)
    if (!title || !author) return
    if (check) {
      const match = titles.get(title)?.find(e => near(author, e.author)) ??
        authors.get(author)?.find(e => similarTitles(title, e.title))
      if (match) {
        matches.push({ book, other: match.book })
        return
      }
    }
    const entry = { book, title, author }
    index(titles, title, entry)
    index(authors, author, entry)
  }
  existing.forEach(book => visit(book, false))
  incoming.forEach(book => visit(book, true))
  return matches
}

export function confirmDuplicates(matches) {
  if (!matches.length) return true
  const label = b => [b.title, b.author, b.year].filter(Boolean).join(' — ')
  const examples = matches.slice(0, 8).map(({ book, other }) => label(book) + ' ↔ ' + label(other))
  if (matches.length > 8) examples.push('… and ' + (matches.length - 8) + ' more')
  return window.confirm(['Possible duplicates (' + matches.length + ')', ...examples,
    'Keep these entries anyway?'].join('\n'))
}
