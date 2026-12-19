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
  const batch = ['One', 'Two'].map(title => ({ ...book, title, id: null, pages: 200 }))
  const added = change(db, { revision, action: 'add', books: batch })
  expect(added.ids).toEqual([5, 6])
  const records = batch.map((b, i) => ({ ...b, id: added.ids[i] }))
  expect(snapshot(db).books).toEqual([...records, book])
  const deleted = change(db, { ...added, action: 'delete', books: [{ id: 5 }] })
  expect(snapshot(db).books).toEqual([records[1], book])
  change(db, { ...deleted, action: 'restore', books: [records[0]] })
  expect(snapshot(db).books).toEqual([...records, book])
})

it('never recycles a deleted ID and restores only the original work once', () => {
  const deleted = change(db, { revision, action: 'delete', books: [{ id: book.id }] })
  const fresh = { ...book, id: null, title: 'New' }
  expect(() => change(db, { ...deleted, action: 'add', books: [book] })).toThrow()
  expect(() => change(db, { ...deleted, action: 'replace', books: [book] })).toThrow()
  const added = change(db, { ...deleted, action: 'add', books: [fresh] })
  expect(added.ids).toEqual([5])
  expect(() => change(db, { ...added, action: 'restore', books: [{ ...book, author: 'Other' }] })).toThrow()
  const restored = change(db, { ...added, action: 'restore', books: [book] })
  expect(() => change(db, { ...restored, action: 'restore', books: [book] })).toThrow()
  expect(snapshot(db).books).toEqual([book, { ...fresh, id: 5 }])
})

it('survives reordering, removing the highest ID, and adding a legacy row', () => {
  const added = change(db, { revision, action: 'add', books: [
    { ...book, id: null, author: 'Other' }, { ...book, id: null, title: 'Removed' }
  ] })
  const replaced = change(db, { ...added, action: 'replace', books: [
    { ...book, id: undefined }, { ...book, id: undefined, author: 'Other' }, { ...book, id: undefined, title: 'New' }
  ] })
  expect(replaced.ids).toEqual([4, 5, 7])
  expect(snapshot(db).books.map(b => b.id)).toEqual(replaced.ids)
})

it('requires explicit IDs for ambiguous legacy rows and permits reordering homonyms', () => {
  const added = change(db, { revision, action: 'add', books: [{ ...book, id: null, pages: 100 }] })
  const before = snapshot(db)
  expect(() => change(db, { ...added, action: 'replace', books: [{ ...book, id: null }] })).toThrow(/Ambiguous/)
  expect(snapshot(db)).toEqual(before)
  const replaced = change(db, { ...added, action: 'replace', books: [...before.books].reverse() })
  expect(replaced.ids).toEqual([4, 5])
})

it('preserves IDs on first import into an empty database and allocates beyond them', () => {
  const empty = openLibrary(':memory:')
  try {
    initialize(empty, [], mappings)
    const imported = change(empty, { revision: snapshot(empty).revision, action: 'replace',
      books: [{ ...book, id: null, title: 'New' }, book] })
    expect(imported.ids).toEqual([5, 4])
    expect(change(empty, { ...imported, action: 'add', books: [{ ...book, id: null }] }).ids).toEqual([6])
  } finally {
    empty.close()
  }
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
