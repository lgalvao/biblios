import { useEffect, useRef, useState } from 'react'
import { getGeoInfo, updateGeoschemeData } from './utils/dataUtils'

export function useLibrary() {
  const [pristine, setPristine] = useState(false)
  const [books, setBooks] = useState([])
  const [syncStatus, setStatus] = useState('loading')
  const revision = useRef(null)
  const regions = useRef(null)
  const busy = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/books', { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Database unavailable')
        return response.json()
      })
      .then(data => {
        if (controller.signal.aborted) return
        updateGeoschemeData(data.mappings.geoscheme, data.mappings.aliases)
        regions.current = data.mappings
        revision.current = data.revision
        setPristine(data.pristine ?? !data.books.length)
        setBooks(data.books)
        setStatus('synced')
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error')
      })
    return () => controller.abort()
  }, [])

  async function save(action, changes, mappings) {
    if (busy.current || syncStatus !== 'synced') return false
    busy.current = true
    setStatus('saving')
    try {
      const response = await fetch('/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision: revision.current, action, books: changes, mappings })
      })
      if (!response.ok) {
        setStatus(response.status === 409 ? 'conflict' : 'error')
        return false
      }
      const result = await response.json()
      if (action === 'add' || action === 'replace') {
        if (result.ids?.length !== changes.length || !result.ids.every(id => Number.isSafeInteger(id) && id > 0)) {
          throw new Error('Missing database IDs')
        }
        changes = changes.map((book, index) => ({ ...book, id: result.ids[index] }))
        setPristine(false)
      }
      revision.current = result.revision
      const byId = new Map(changes.map(book => [book.id, book]))
      if (action === 'edit') setBooks(books.map(book => byId.get(book.id) ?? book))
      if (action === 'add' || action === 'restore') setBooks([...changes, ...books])
      if (action === 'delete') setBooks(books.filter(book => !byId.has(book.id)))
      if (action === 'replace') setBooks(changes)
      setStatus('synced')
      return true
    } catch {
      setStatus('error')
      return false
    } finally {
      busy.current = false
    }
  }

  async function saveMappings(mappings) {
    updateGeoschemeData(mappings.geoscheme, mappings.aliases)
    const changes = []
    for (const book of books) {
      const geo = getGeoInfo(book.country)
      if (geo.region && (geo.region !== book.region || geo.continent !== book.continent)) {
        changes.push({ ...book, region: geo.region, continent: geo.continent })
      }
    }
    const ok = await save('edit', changes, mappings)
    if (ok) regions.current = mappings
    else updateGeoschemeData(regions.current.geoscheme, regions.current.aliases)
    return ok
  }
  return { books, syncStatus, save, saveMappings, pristine }
}
