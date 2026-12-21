import { bookError } from './bookValidation.js'
import { cleanYear } from './dataUtils.js'
import { findDuplicates } from './duplicates.js'

export function prepareWork(fields, id) {
  const work = {
    id: id || null,
    startedOn: fields.startedOn,
    finishedOn: fields.finishedOn,
    title: fields.title.trim(),
    author: fields.author.trim(),
    year: cleanYear(fields.year),
    country: fields.country.trim(),
    region: fields.region.trim(),
    continent: fields.continent,
    read: fields.read,
    originalLanguage: fields.originalLanguage.trim(),
    pages: fields.pages ? Number(fields.pages) : '',
    category: fields.category.trim(),
    description: fields.description.trim(),
    tags: fields.tags,
  }
  const error = bookError(work) ||
    (!work.year || !work.country || !work.continent.trim() ? 'Please fill required fields.' : '')
  return { work, error }
}

export function findWorkMatches(title, author, existing, original) {
  const candidate = { title: title.trim(), author: author.trim() }
  if (!candidate.title || !candidate.author) return []
  if (original?.title === candidate.title && original.author === candidate.author) return []
  const others = original ? existing.filter(book => book.id !== original.id) : existing
  return findDuplicates([candidate], others)
}
