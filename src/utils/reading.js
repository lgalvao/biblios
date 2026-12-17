function validDate(value) {
  if (!value) return value == null || value === ''
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function readingError({ startedOn, finishedOn, read }) {
  if (!validDate(startedOn) || !validDate(finishedOn)) return 'Use valid dates in YYYY-MM-DD format.'
  if (finishedOn && !read) return 'A book with a finish date must be marked as read.'
  if (startedOn && finishedOn && startedOn > finishedOn) return 'Finish date cannot precede start date.'
  return ''
}

export function readingHistory(books) {
  const years = new Map()
  let undated = 0
  let inProgress = 0
  for (const book of books) {
    if (!book.read) {
      if (book.startedOn) inProgress++
    } else if (!book.finishedOn) {
      undated++
    } else {
      const year = book.finishedOn.slice(0, 4)
      years.set(year, (years.get(year) ?? 0) + 1)
    }
  }
  return { undated, inProgress, years: [...years].sort(([a], [b]) => b.localeCompare(a)) }
}
