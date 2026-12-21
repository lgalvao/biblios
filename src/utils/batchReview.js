import { bookError } from './bookValidation.js'
import { parseBatchText } from './dataUtils.js'
import { findDuplicates } from './duplicates.js'

export function prepareBatch(text, category, existing) {
  const entries = []
  const invalid = []
  const lineNumbers = new Map()

  text.split(/\r?\n/).forEach((line, index) => {
    if (!line.trim()) return
    const [row] = parseBatchText(line)
    const lineNumber = index + 1
    if (!row || bookError(row)) {
      invalid.push(lineNumber)
      return
    }
    const entry = { ...row, category: category || row.category }
    entries.push(entry)
    lineNumbers.set(entry, lineNumber)
  })

  const matches = entries.length ? findDuplicates(entries, existing) : []
  const duplicates = matches.map(pair => ({
    ...pair, lineNumber: lineNumbers.get(pair.book),
  }))
  const flagged = new Set(duplicates.map(({ book }) => book))
  const unique = entries.filter(book => !flagged.has(book))
  const status = invalid.length ? 'invalid' : !entries.length ? 'empty' : duplicates.length ? 'review' : 'ready'
  return { entries, invalid, duplicates, unique, status }
}
