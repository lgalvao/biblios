import { getGeoInfo, updateGeoschemeData } from './utils/dataUtils'

export const initialLibraryState = { books: [], mappings: null, syncStatus: 'loading', pristine: false, loaded: false }

export function createLibrarySession(publish, request = fetch) {
  let state = initialLibraryState
  let revision = null
  let regions = null

  function update(changes) {
    state = { ...state, ...changes }
    publish(state)
  }

  async function load(signal) {
    try {
      const response = await request('/api/books', { signal })
      if (!response.ok) throw new Error('Database unavailable')
      const data = await response.json()
      if (signal?.aborted) return
      updateGeoschemeData(data.mappings.geoscheme, data.mappings.aliases)
      regions = data.mappings
      revision = data.revision
      update({
        books: data.books,
        mappings: data.mappings,
        pristine: data.pristine ?? !data.books.length,
        syncStatus: 'synced',
        loaded: true,
      })
    } catch {
      if (!signal?.aborted) update({ syncStatus: 'error' })
    }
  }

  async function save(action, changes, mappings) {
    if (state.syncStatus !== 'synced') return false
    update({ syncStatus: 'saving' })
    try {
      const response = await request('/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision, action, books: changes, mappings }),
      })
      if (!response.ok) {
        update({ syncStatus: response.status === 409 ? 'conflict' : 'error' })
        return false
      }

      const result = await response.json()
      let { books, pristine } = state
      if (action === 'add') {
        if (result.ids?.length !== changes.length || !result.ids.every(id => Number.isSafeInteger(id) && id > 0)) {
          throw new Error('Missing database IDs')
        }
        changes = changes.map((book, index) => ({ ...book, id: result.ids[index] }))
        pristine = false
      }

      const byId = new Map(changes.map(book => [book.id, book]))
      if (action === 'edit' || action === 'csvEdit') books = books.map(book => byId.get(book.id) ?? book)
      if (action === 'add' || action === 'restore') books = [...changes, ...books]
      if (action === 'delete') books = books.filter(book => !byId.has(book.id))
      revision = result.revision
      if (mappings) regions = mappings
      update({ books, mappings: mappings ?? state.mappings, pristine, syncStatus: 'synced' })
      return true
    } catch {
      update({ syncStatus: 'error' })
      return false
    }
  }

  async function saveMappings(mappings) {
    if (state.syncStatus !== 'synced') return false
    updateGeoschemeData(mappings.geoscheme, mappings.aliases)
    const changes = []
    for (const book of state.books) {
      const geo = getGeoInfo(book.country)
      if (geo.region && (geo.region !== book.region || geo.continent !== book.continent)) {
        changes.push({ ...book, region: geo.region, continent: geo.continent })
      }
    }
    const ok = await save('edit', changes, mappings)
    if (!ok) updateGeoschemeData(regions.geoscheme, regions.aliases)
    return ok
  }

  return { load, save, saveMappings }
}
