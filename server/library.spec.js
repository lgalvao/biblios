// @vitest-environment node
import { afterEach, beforeEach, expect, it } from 'vitest'
import { openLibrary, snapshot, initialize, change } from './library.js'

const book = { id: 4, title: 'Été', author: 'João', year: '-300', country: 'Brasil',
  region: '', continent: '', read: false, originalLanguage: 'Portuguese',
  pages: '', description: 'a, "b"\nc', tags: ['á'], category: '' }
const mappings = { geoscheme: {}, aliases: {} }
let db, revision
beforeEach(() => {
  db = openLibrary(':memory:')
  initialize(db, [book], mappings)
  revision = snapshot(db).revision
})
afterEach(() => db.close())

it('preserves order and metadata across batch add, delete and undo', () => {
  const batch = [2,1].map(id => ({ ...book, id, pages: 200 }))
  const added = change(db, { revision, action: 'add', books: batch })
  expect(snapshot(db).books).toEqual([...batch, book])
  const deleted = change(db, { ...added, action: 'delete', books: [{ id: 2 }] })
  expect(snapshot(db).books).toEqual([batch[1],book])
  change(db, { ...deleted, action: 'add', books: [batch[0]] })
  expect(snapshot(db).books).toEqual([...batch, book])
})

it('rejects stale tabs without overwriting a newer edit', () => {
  const edit = { revision, action: 'edit', books: [{ ...book, read: true }] }
  change(db, edit)
  expect(() => change(db, { revision, action: 'delete', books: [book] })).toThrow('Library changed')
  expect(snapshot(db).books).toEqual(edit.books)
})

it('rolls back a failed replacement including its revision', () => {
  const books = [book, { ...book, id: 5, author: '' }]
  expect(() => change(db, { revision, action: 'replace', books })).toThrow()
  expect(snapshot(db)).toEqual({ revision, books: [book], mappings })
})

it('commits mappings and affected books together', () => {
  const request = { revision, action: 'edit', books: [{ ...book, region: 'South America' }],
    mappings: { ...mappings, aliases: { brasil: 'Brazil' } } }
  const result = change(db, request)
  expect(snapshot(db)).toEqual({ ...result, books: request.books, mappings: request.mappings })
})

it('keeps dates optional and rejects inconsistent dates without losing prior edits', () => {
  const started = { ...book, startedOn: '2024-02-29' }
  const result = change(db, { revision, action: 'edit', books: [started] })
  for (const invalid of [
    { startedOn: '2023-02-29' },
    { finishedOn: '2024-03-02' },
    { finishedOn: '2024-02-28', read: true }
  ]) {
    expect(() => change(db, { ...result, action: 'edit', books: [{ ...started, ...invalid }] })).toThrow()
    expect(snapshot(db).books).toEqual([started])
  }
  const finished = { ...started, finishedOn: '2024-03-02', read: true }
  change(db, { ...result, action: 'edit', books: [finished] })
  expect(snapshot(db).books).toEqual([finished])
})

it('rejects invalid pages and malformed Atlas data without advancing the revision', () => {
  const edit = { revision, action: 'edit', books: [book] }
  expect(() => change(db, { ...edit, books: [{ ...book, pages: -1 }] })).toThrow()
  expect(() => change(db, { ...edit, mappings: { aliases: {}, geoscheme: { AF: ['bad'] } } })).toThrow()
  expect(snapshot(db)).toEqual({ revision, books: [book], mappings })
})
