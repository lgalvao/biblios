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

const mappings = { aliases: {}, geoscheme: {} }
const response = data => ({ ok: true, json: async () => data })

it('does not allow writes if loading fails', async () => {
  const request = vi.fn().mockResolvedValue({ ok: false })
  vi.stubGlobal('fetch', request)
  const { result } = renderHook(useLibrary)
  await waitFor(() => expect(result.current.syncStatus).toBe('error'))
  expect(await result.current.save('delete', [{ id: 1 }])).toBe(false)
  expect(request).toHaveBeenCalledTimes(1)
})

it.each([
  ['conflict', () => ({ ok: false, status: 409 })],
  ['error', () => ({ ok: false, status: 500 })],
  ['error', () => response({ revision: 'b', ids: [0] })],
  ['error', () => { throw new Error('Unavailable') }],
])('keeps the catalog intact when a write ends in %s', async (status, write) => {
  const books = [{ id: 2, title: 'Saved' }]
  const request = vi.fn().mockResolvedValueOnce(response({ revision: 'a', mappings, books }))
    .mockImplementationOnce(write)
  vi.stubGlobal('fetch', request)
  const { result } = renderHook(useLibrary)
  await waitFor(() => expect(result.current.syncStatus).toBe('synced'))
  await act(async () => expect(await result.current.save('add', [{ title: 'Draft' }])).toBe(false))
  expect(result.current.syncStatus).toBe(status)
  expect(result.current.books).toEqual(books)
})

it('serializes writes and restores the same ID after a deletion', async () => {
  const book = { id: 2, title: 'Saved' }
  let finishWrite
  const request = vi.fn().mockResolvedValueOnce(response({ revision: 'a', mappings, books: [book] }))
    .mockImplementationOnce(() => new Promise(resolve => { finishWrite = resolve }))
    .mockResolvedValueOnce(response({ revision: 'c' }))
  vi.stubGlobal('fetch', request)
  const { result } = renderHook(useLibrary)
  await waitFor(() => expect(result.current.syncStatus).toBe('synced'))
  await act(async () => {
    const deletion = result.current.save('delete', [book])
    expect(await result.current.save('delete', [book])).toBe(false)
    finishWrite(response({ revision: 'b' }))
    expect(await deletion).toBe(true)
  })
  expect(result.current.books).toEqual([])
  await act(async () => expect(await result.current.save('restore', [book])).toBe(true))
  expect(result.current.books).toEqual([book])
  expect(JSON.parse(request.mock.calls[2][1].body).revision).toBe('b')
})
