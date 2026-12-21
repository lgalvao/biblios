import { afterEach, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { useLibrary } from './useLibrary'

afterEach(() => vi.unstubAllGlobals())

it('uses the IDs returned by storage for batch creation, CSV updates and subsequent edits', async () => {
  const response = data => ({ ok: true, json: async () => data })
  const request = vi.fn()
    .mockResolvedValueOnce(response({ revision: 'a', books: [], pristine: true, mappings: { aliases: {}, geoscheme: {} } }))
    .mockResolvedValueOnce(response({ revision: 'b', ids: [37, 38] }))
    .mockResolvedValueOnce(response({ revision: 'c' }))
    .mockResolvedValueOnce(response({ revision: 'd' }))
  vi.stubGlobal('fetch', request)
  const { result } = renderHook(useLibrary)
  await waitFor(() => expect(result.current.syncStatus).toBe('synced'))
  await act(() => result.current.save('add', [{ title: 'A' }, { title: 'B' }]))
  expect(result.current.books.map(b => b.id)).toEqual([37, 38])
  expect(result.current.pristine).toBe(false)
  await act(() => result.current.save('csvEdit', [{ ...result.current.books[1], title: 'C' }]))
  expect(result.current.books.map(b => b.id)).toEqual([37, 38])
  await act(() => result.current.save('edit', [{ ...result.current.books[1], title: 'Edited' }]))
  expect(JSON.parse(request.mock.calls[3][1].body)).toEqual({
    revision: 'c', action: 'edit', books: [{ id: 38, title: 'Edited' }]
  })
})
