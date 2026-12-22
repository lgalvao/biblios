// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { createLibrarySession, initialLibraryState } from './librarySession'
import { getGeoInfo } from './utils/dataUtils'

const mappings = { aliases: {}, geoscheme: {} }
const response = data => ({ ok: true, json: async () => data })
const savedBook = { id: 2, title: 'Saved' }

function setup() {
  const request = vi.fn()
  const publish = vi.fn()
  const library = createLibrarySession(publish, request)
  return {
    request, publish, library,
    state: () => publish.mock.lastCall?.[0] ?? initialLibraryState,
    write: index => JSON.parse(request.mock.calls[index][1].body),
  }
}

it('uses database IDs and the latest revision for batch creation, CSV updates, and edits', async () => {
  const { request, library, state, write } = setup()
  request.mockResolvedValueOnce(response({ revision: 'a', books: [], pristine: true, mappings }))
    .mockResolvedValueOnce(response({ revision: 'b', ids: [37, 38] }))
    .mockResolvedValueOnce(response({ revision: 'c' }))
    .mockResolvedValueOnce(response({ revision: 'd' }))

  await library.load()
  expect(state()).toEqual({ books: [], mappings, syncStatus: 'synced', pristine: true, loaded: true })
  expect(await library.save('add', [{ title: 'A' }, { title: 'B' }])).toBe(true)
  expect(state().books.map(book => book.id)).toEqual([37, 38])
  expect(state().pristine).toBe(false)
  expect(await library.save('csvEdit', [{ ...state().books[1], title: 'C' }])).toBe(true)
  expect(state().books).toEqual([{ id: 37, title: 'A' }, { id: 38, title: 'C' }])
  expect(await library.save('edit', [{ ...state().books[1], title: 'Edited' }])).toBe(true)
  expect(write(3)).toEqual({ revision: 'c', action: 'edit', books: [{ id: 38, title: 'Edited' }] })
})

it('blocks edits and mapping saves before the catalog is loaded or after a load failure', async () => {
  const { request, library, state } = setup()
  expect(await library.save('delete', [{ id: 1 }])).toBe(false)
  expect(await library.saveMappings(mappings)).toBe(false)
  expect(request).not.toHaveBeenCalled()

  request.mockResolvedValueOnce({ ok: false })
  await library.load()
  expect(state().syncStatus).toBe('error')
  expect(state().loaded).toBe(false)
  expect(await library.save('delete', [{ id: 1 }])).toBe(false)
  expect(request).toHaveBeenCalledTimes(1)
})

it.each([true, false])('ignores a load completed after cancellation (success: %s)', async success => {
  const { request, library, publish } = setup()
  const controller = new AbortController()
  let resolve
  let reject
  request.mockImplementation(() => new Promise((onResolve, onReject) => { resolve = onResolve; reject = onReject }))
  const pending = library.load(controller.signal)
  controller.abort()
  if (success) resolve(response({ revision: 'a', books: [], mappings }))
  else reject(new Error('Aborted'))
  await pending
  expect(request).toHaveBeenCalledWith('/api/books', { signal: controller.signal })
  expect(publish).not.toHaveBeenCalled()
})

it.each([
  ['conflict', () => ({ ok: false, status: 409 })],
  ['error', () => ({ ok: false, status: 500 })],
  ['error', () => response({ revision: 'b', ids: [0] })],
  ['error', () => { throw new Error('Unavailable') }],
])('keeps the catalog intact after a write ends in %s', async (status, write) => {
  const { request, library, state } = setup()
  request.mockResolvedValueOnce(response({ revision: 'a', mappings, books: [savedBook] }))
    .mockImplementationOnce(write)
  await library.load()
  expect(await library.save('add', [{ title: 'Draft' }])).toBe(false)
  expect(state().syncStatus).toBe(status)
  expect(state().loaded).toBe(true)
  expect(state().books).toEqual([savedBook])
  expect(await library.save('edit', [savedBook])).toBe(false)
  expect(request).toHaveBeenCalledTimes(2)
})

it('blocks overlapping writes and restores the same ID after deleting a work', async () => {
  const { request, library, state, write } = setup()
  let finishWrite
  request.mockResolvedValueOnce(response({ revision: 'a', mappings, books: [savedBook] }))
    .mockImplementationOnce(() => new Promise(resolve => { finishWrite = resolve }))
    .mockResolvedValueOnce(response({ revision: 'c' }))
  await library.load()
  const deletion = library.save('delete', [savedBook])
  expect(state().syncStatus).toBe('saving')
  expect(await library.save('delete', [savedBook])).toBe(false)
  expect(await library.saveMappings(mappings)).toBe(false)
  finishWrite(response({ revision: 'b' }))
  expect(await deletion).toBe(true)
  expect(state().books).toEqual([])
  expect(await library.save('restore', [savedBook])).toBe(true)
  expect(state().books).toEqual([savedBook])
  expect(write(2).revision).toBe('b')
})

it('saves changed regions and restores the last accepted mappings after a conflict', async () => {
  const { request, library, state, write } = setup()
  const book = { ...savedBook, country: 'Sweden', region: 'North', continent: 'Europe' }
  const original = { aliases: {}, geoscheme: { EU: [{ North: ['Sweden'] }] } }
  const accepted = { aliases: {}, geoscheme: { EU: [{ Scandinavia: ['Sweden'] }] } }
  const rejected = { aliases: {}, geoscheme: { EU: [{ Nordic: ['Sweden'] }] } }
  request.mockResolvedValueOnce(response({ revision: 'a', books: [book], mappings: original }))
    .mockResolvedValueOnce(response({ revision: 'b' }))
    .mockResolvedValueOnce({ ok: false, status: 409 })
  await library.load()
  expect(await library.saveMappings(accepted)).toBe(true)
  expect(write(1)).toMatchObject({ revision: 'a', mappings: accepted, books: [{ id: 2, region: 'Scandinavia' }] })
  expect(await library.saveMappings(rejected)).toBe(false)
  expect(state().books[0].region).toBe('Scandinavia')
  expect(getGeoInfo('Sweden').region).toBe('Scandinavia')
})
