import { catalogKey, workKey } from './catalogKeys.js'

const legacyKey = book => JSON.stringify([workKey(book), catalogKey(book.year)])

// An ID is local to the catalog. A legacy row may claim an existing ID only
// when the bibliographic key identifies exactly one work in both sets.
export function reconcileIds(incoming, existing, pristine = false) {
  const byId = new Map(existing.map(book => [book.id, book]))
  const byWork = Map.groupBy(existing, legacyKey)
  const rows = Map.groupBy(incoming, legacyKey)
  const used = new Set()
  return incoming.map((book, index) => {
    const fail = message => { throw new Error(`CSV record ${index + 2}: ${message}`) }
    let id = book.id
    if (id == null) {
      const key = legacyKey(book)
      const candidates = byWork.get(key) || []
      if (!candidates.length) return book
      if (candidates.length !== 1 || rows.get(key).length !== 1) {
        fail('Ambiguous work. Use a full export with IDs to distinguish matching titles.')
      }
      id = candidates[0].id
    } else {
      if (!Number.isSafeInteger(id) || id < 1) fail('Invalid ID.')
      const original = byId.get(id)
      if (!original && !pristine) fail('Unknown or retired ID. Leave the ID blank for a new work.')
      if (original && catalogKey(original.title) !== catalogKey(book.title) &&
          catalogKey(original.author) !== catalogKey(book.author)) {
        fail('The ID belongs to a different title and author. Check the source catalog.')
      }
    }
    if (used.has(id)) fail('Duplicate ID.')
    used.add(id)
    return { ...book, id }
  })
}
