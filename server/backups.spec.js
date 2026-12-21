// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { execFileSync } from 'node:child_process'
import process from 'node:process'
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
  request = { action: 'csvEdit', revision: original.revision, books: [{ ...book, pages: 125 }] }
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

it('validates the whole batch edit and revision before any backup', async () => {
  const backup = vi.fn()
  for (const invalid of [null, { ...request, action: 'replace' }, { ...request, books: [] }, { ...request, mappings: {} },
    { ...request, books: [book, book] }, { ...request, books: [{ ...book, id: 99 }] }, { ...request, books: [book, { ...book, id: 2, pages: 0 }] }]) {
    await expect(saveChange(db, invalid, backup)).rejects.toMatchObject({ status: 400 })
  }
  await expect(saveChange(db, { ...request, revision: 'stale' }, backup)).rejects.toMatchObject({ status: 409 })
  expect(backup).not.toHaveBeenCalled()
  expect(snapshot(db)).toEqual(original)
})

it('publishes a private complete backup before a valid batch edit', async () => {
  await saveChange(db, request)
  const files = readdirSync(dir).filter(name => name !== 'test.db')
  expect(files).toHaveLength(1)
  expect(files[0]).toMatch(/^backup-.*\.db$/)
  const path = join(dir, files[0])
  expect(statSync(path).mode & 0o077).toBe(0)
  const restored = join(dir, 'restored.db')
  execFileSync(process.execPath, ['server/setup.js', 'restore', path], {
    env: { ...process.env, BIBLIOS_DB: restored }
  })
  const copy = new DatabaseSync(restored, { readOnly: true })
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

it('rolls back the whole CSV edit when the second write fails', async () => {
  const added = change(db, { revision: original.revision, action: 'add', books: [{ ...book, id: null, title: 'Second' }] })
  const before = snapshot(db)
  db.exec(`CREATE TRIGGER interrupt_edit BEFORE UPDATE ON books WHEN NEW.id = 1
    BEGIN SELECT RAISE(ABORT, 'interrupted'); END`)
  await expect(saveChange(db, {
    action: 'csvEdit', revision: added.revision,
    books: [{ ...before.books.find(row => row.id === added.ids[0]), pages: 444 }, ...request.books]
  })).rejects.toThrow('interrupted')
  expect(snapshot(db)).toEqual(before)
})

it('recovers a v0 database after an interrupted migration and upgrades it once', () => {
  const path = db.location()
  db.exec(`ALTER TABLE books DROP COLUMN finishedOn;
    ALTER TABLE books DROP COLUMN startedOn;
    ALTER TABLE library DROP COLUMN deletedFingerprint;
    ALTER TABLE library DROP COLUMN lastId;
    PRAGMA user_version=0;
    CREATE TRIGGER interrupt_upgrade BEFORE UPDATE ON library
      BEGIN SELECT RAISE(ABORT, 'upgrade interrupted'); END`)
  db.close()
  expect(() => openLibrary(path)).toThrow('upgrade interrupted')
  db = new DatabaseSync(path)
  expect(db.prepare('PRAGMA user_version').get().user_version).toBe(0)
  expect(db.prepare('PRAGMA table_info(books)').all().map(row => row.name)).not.toContain('startedOn')
  expect(db.prepare('SELECT revision FROM library').get().revision).toBe(original.revision)
  db.exec('DROP TRIGGER interrupt_upgrade')
  db.close()
  db = openLibrary(path)
  const migrated = snapshot(db)
  const priorBook = { ...book }
  delete priorBook.finishedOn
  expect(migrated.books).toEqual([priorBook])
  expect(migrated.mappings).toEqual(original.mappings)
  expect(migrated.revision).not.toBe(original.revision)
  db.close()
  db = openLibrary(path)
  expect(snapshot(db)).toEqual(migrated)
  const edited = change(db, { revision: migrated.revision, action: 'edit', books: [book] })
  expect(snapshot(db).revision).toBe(edited.revision)
  expect(snapshot(db).books).toEqual([book])
})

it('refuses a newer database and leaves its data and version intact', () => {
  const path = db.location()
  db.exec('PRAGMA user_version=999')
  db.close()
  expect(() => openLibrary(path)).toThrow('Unsupported Biblios database version')
  db = new DatabaseSync(path)
  expect(db.prepare('PRAGMA user_version').get().user_version).toBe(999)
  expect(snapshot(db)).toEqual(original)
})

it('finishes a CSV backup after deleting and restoring a work on the same connection', async () => {
  const deleted = change(db, { action: 'delete', revision: original.revision, books: [{ id: book.id }] })
  const restored = change(db, { action: 'restore', revision: deleted.revision, books: [book] })
  await saveChange(db, { ...request, revision: restored.revision })
  expect(snapshot(db).books[0].pages).toBe(125)
  const backups = readdirSync(dir).filter(name => name.startsWith('backup-'))
  expect(backups).toHaveLength(1)
  expect(backups[0]).toMatch(/\.db$/)
  const copy = new DatabaseSync(join(dir, backups[0]), { readOnly: true })
  try {
    expect(snapshot(copy)).toMatchObject({ revision: restored.revision, books: [book] })
  } finally {
    copy.close()
  }
})
