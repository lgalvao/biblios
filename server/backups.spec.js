// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { Buffer } from 'node:buffer'
import { Readable } from 'node:stream'
import { readRequest } from './api.js'
import { saveChange } from './backups.js'
import { initialize, openLibrary, snapshot, change } from './library.js'

const book = { id: 1, title: 'Coração', author: 'João', year: '2000', country: 'Brazil',
  region: 'South America', continent: 'South America', originalLanguage: 'Portuguese',
  description: '', category: 'Novel', read: true, tags: ['arte'], pages: 90, finishedOn: '2025-01-02' }

let dir, db, original, request
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'biblios-tx-'))
  db = openLibrary(join(dir, 'test.db'))
  initialize(db, [book], { aliases: {}, geoscheme: {} })
  original = snapshot(db)
  request = { action: 'replace', revision: original.revision, books: [{ ...book, pages: 125 }] }
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

it('validates the whole replacement and revision before any backup', async () => {
  const backup = vi.fn()
  for (const invalid of [null, { ...request, books: [] }, { ...request, mappings: {} },
    { ...request, books: [book, book] }, { ...request, books: [{ ...book, id: 99 }] }, { ...request, books: [book, { ...book, id: 2, pages: 0 }] }]) {
    await expect(saveChange(db, invalid, backup)).rejects.toMatchObject({ status: 400 })
  }
  await expect(saveChange(db, { ...request, revision: 'stale' }, backup)).rejects.toMatchObject({ status: 409 })
  expect(backup).not.toHaveBeenCalled()
  expect(snapshot(db)).toEqual(original)
})

it('publishes a private complete backup before a valid replacement', async () => {
  await saveChange(db, request)
  const files = readdirSync(dir).filter(name => name !== 'test.db')
  expect(files).toHaveLength(1)
  expect(files[0]).toMatch(/^backup-.*\.db$/)
  const path = join(dir, files[0])
  expect(statSync(path).mode & 0o077).toBe(0)
  const copy = new DatabaseSync(path, { readOnly: true })
  try {
    expect(snapshot(copy)).toEqual(original)
  } finally {
    copy.close()
  }
  expect(snapshot(db).books).toEqual(request.books)
})

it('does not write when backup fails', async () => {
  await expect(saveChange(db, request, async () => { throw new Error('disk full') })).rejects.toThrow('disk full')
  expect(snapshot(db)).toEqual(original)
})

it('protects edits made by another connection during the backup', async () => {
  const edited = { ...book, pages: 99 }
  await expect(saveChange(db, request, async () => {
    const other = openLibrary(join(dir, 'test.db'))
    try {
      change(other, { ...request, action: 'edit', books: [edited] })
    } finally {
      other.close()
    }
  })).rejects.toMatchObject({ status: 409 })
  expect(snapshot(db).books).toEqual([edited])
})

it('limits UTF-8 bytes and preserves characters split across chunks', async () => {
  const data = Buffer.from(JSON.stringify(request))
  const offset = data.indexOf('ç') + 1
  const chunks = () => Readable.from([data.subarray(0, offset), data.subarray(offset)])
  await expect(readRequest(chunks(), data.length)).resolves.toEqual(request)
  await expect(readRequest(chunks(), data.length - 1)).rejects.toMatchObject({ status: 413 })
})

it('migrates a v1 catalog once and remembers the counter after closing and reopening', () => {
  const path = db.location()
  db.exec('ALTER TABLE library DROP COLUMN deletedFingerprint; ALTER TABLE library DROP COLUMN lastId; PRAGMA user_version=1')
  db.close()
  db = openLibrary(path)
  const migrated = snapshot(db)
  expect(migrated.books).toEqual(original.books)
  expect(migrated.mappings).toEqual(original.mappings)
  expect(migrated.revision).not.toBe(original.revision)
  const deleted = change(db, { revision: migrated.revision, action: 'delete', books: [{ id: 1 }] })
  db.close()
  db = openLibrary(path)
  expect(change(db, { ...deleted, action: 'add', books: [{ ...book, id: null }] }).ids).toEqual([2])
})
