// @vitest-environment node
import { createPinia } from 'pinia'
import { afterEach, expect, it, vi } from 'vitest'
import { useLibraryStore } from './libraryStore.js'

afterEach(() => vi.unstubAllGlobals())

it('publishes the library session state and computes the collection summary', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      books: [{ id: 1, title: 'Example', author: 'Writer', country: 'Brazil' }],
      revision: 'initial', mappings: { geoscheme: {}, aliases: {} },
    }),
  }))
  const library = useLibraryStore(createPinia())
  expect(library.syncStatus).toBe('loading')
  await library.load()
  expect(library.syncStatus).toBe('error')
  await library.load()
  expect(library.syncStatus).toBe('synced')
  expect(library.summary).toMatchObject({ Works: 1, Authors: 1, Countries: 1 })
  expect(useLibraryStore(createPinia()).books).toEqual([])
})
