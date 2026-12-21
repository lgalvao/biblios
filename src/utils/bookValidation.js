import { readingError } from './reading.js'

export function validPages(pages) {
  return pages === '' || (Number.isSafeInteger(pages) && pages > 0)
}

function validTag(tag) {
  return typeof tag === 'string' && tag.length > 0 && tag === tag.trim() && !tag.includes(';')
}

export function bookError(book) {
  if (typeof book.title !== 'string' || !book.title.trim() ||
      typeof book.author !== 'string' || !book.author.trim()) return 'Please fill required fields.'
  if (!validPages(book.pages)) return 'Enter a positive whole number of pages or leave the field blank.'
  if (!Array.isArray(book.tags) || !book.tags.every(validTag)) return 'Invalid tags.'
  if (typeof book.read !== 'boolean') return 'Invalid read status.'
  return readingError(book)
}
