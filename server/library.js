import { readingError } from '../src/utils/reading.js'
import { DatabaseSync } from 'node:sqlite'
import { reconcileIds } from '../src/utils/bookIdentity.js'
import { createHash, randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { env } from 'node:process'

export const databasePath = env.BIBLIOS_DB || join(homedir(), '.biblios', 'biblios.db')

const fields = ['title','author','year','country','region','continent','originalLanguage','description','category']
const columns = [...fields, 'read', 'tags', 'pages', 'startedOn', 'finishedOn']

function validMappings(mappings) {
  const record = value => value && typeof value === 'object' && !Array.isArray(value)
  const text = value => typeof value === 'string' && value.trim()
  return record(mappings?.aliases) && Object.values(mappings.aliases).every(text) &&
    record(mappings.geoscheme) && Object.values(mappings.geoscheme).every(regions =>
      Array.isArray(regions) && regions.every(region => record(region) &&
        Object.values(region).every(countries => Array.isArray(countries) && countries.every(text))))
}

function check(ok) {
  if (!ok) throw Object.assign(new Error('Invalid library change'), { status: 400 })
}

function values(book) {
  check(book && Number.isSafeInteger(book.id) && book.id > 0 &&
    fields.every(key => typeof book[key] === 'string') && book.title.trim() && book.author.trim() &&
    typeof book.read === 'boolean' && Array.isArray(book.tags) && book.tags.every(t => typeof t === 'string' && t && t === t.trim() && !t.includes(';')) &&
    (book.pages === '' || (Number.isSafeInteger(book.pages) && book.pages > 0)))
  check(!readingError(book))
  return [...fields.map(key => book[key]), Number(book.read), JSON.stringify(book.tags), book.pages === '' ? null : book.pages, book.startedOn || null, book.finishedOn || null]
}

export const schemaVersion = 2

function installIdentity(db) {
  db.exec(`ALTER TABLE library ADD COLUMN lastId INTEGER NOT NULL DEFAULT 0 CHECK(lastId >= 0);
    ALTER TABLE library ADD COLUMN deletedFingerprint TEXT;
    UPDATE library SET lastId = (SELECT coalesce(max(id), 0) FROM books);
    PRAGMA user_version=2;`)
}

export function initialize(db, books, mappings) {
  check(Array.isArray(books) && validMappings(mappings))
  db.exec(`BEGIN IMMEDIATE;
    CREATE TABLE library (id INTEGER PRIMARY KEY CHECK(id=1), revision TEXT NOT NULL, mappings TEXT NOT NULL) STRICT;
    CREATE TABLE books (
      id INTEGER PRIMARY KEY, position INTEGER NOT NULL,
      title TEXT NOT NULL, author TEXT NOT NULL, year TEXT NOT NULL,
      country TEXT NOT NULL, region TEXT NOT NULL, continent TEXT NOT NULL,
      originalLanguage TEXT NOT NULL, description TEXT NOT NULL, category TEXT NOT NULL,
      read INTEGER NOT NULL CHECK(read IN (0,1)), tags TEXT NOT NULL CHECK(json_valid(tags)), pages INTEGER,
      startedOn TEXT, finishedOn TEXT CHECK(finishedOn IS NULL OR (read=1 AND (startedOn IS NULL OR finishedOn>=startedOn)))
    ) STRICT;
    PRAGMA user_version=1;`)
  try {
    db.prepare('INSERT INTO library VALUES (1, ?, ?)').run(randomUUID(), JSON.stringify(mappings))
    insert(db, books)
    installIdentity(db)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

function insert(db, books) {
  const start = db.prepare('SELECT coalesce(min(position),0) AS first FROM books').get().first - books.length
  const names = ['id', 'position', ...columns]
  const stmt = db.prepare(`INSERT INTO books (${names.join(',')}) VALUES (${names.map(() => '?').join(',')})`)
  books.forEach((book, i) => stmt.run(book.id, start + i, ...values(book)))
}

function readBook(row) {
  delete row.position
  if (!row.startedOn) delete row.startedOn
  if (!row.finishedOn) delete row.finishedOn
  return { ...row, read: Boolean(row.read), tags: JSON.parse(row.tags), pages: row.pages ?? '' }
}

// Undo is limited to the exact last deleted record. No second copy of its contents is stored.
function fingerprint(book) {
  return createHash('sha256').update(JSON.stringify([book.id, ...values(book)])).digest('hex')
}

export function snapshot(db) {
  db.exec('BEGIN')
  try {
    const { revision, mappings } = db.prepare('SELECT revision,mappings FROM library').get()
    const books = db.prepare('SELECT * FROM books ORDER BY position').all().map(readBook)
    return { revision, books, mappings: JSON.parse(mappings) }
  } finally {
    db.exec('END')
  }
}

function validateRequest(request) {
  check(request && typeof request === 'object')
  const { revision, action, books, mappings } = request
  check(['add', 'edit', 'delete', 'restore', 'replace'].includes(action))
  check(typeof revision === 'string' && revision.length > 0)
  check(Array.isArray(books) && (books.length || mappings))
  check(books.every(book => book && typeof book === 'object' && !Array.isArray(book)))
  if (action === 'add') check(books.every(book => book.id == null))
  const ids = books.map(b => b.id).filter(id => id != null)
  check(new Set(ids).size === ids.length)
  if (mappings !== undefined) check(action === 'edit' && validMappings(mappings))
}

function prepareInsert(db, action, books) {
  let { lastId } = db.prepare('SELECT lastId FROM library').get()
  if (action === 'replace') {
    const existing = db.prepare('SELECT id, title, author, year FROM books').all()
    try {
      books = reconcileIds(books, existing, lastId === 0)
    } catch (error) {
      throw Object.assign(error, { status: 400 })
    }
    for (const book of books) lastId = Math.max(lastId, book.id ?? 0)
  }
  const records = books.map(book => ({ ...book, id: book.id ?? ++lastId }))
  records.forEach(values)
  return { records, lastId }
}

export function validateReplacement(db, request) {
  validateRequest(request)
  check(request.action === 'replace')
  if (!db.prepare('SELECT 1 FROM library WHERE revision=?').get(request.revision)) {
    throw Object.assign(new Error('Library changed'), { status: 409 })
  }
  prepareInsert(db, 'replace', request.books)
}

export function change(db, request) {
  validateRequest(request)
  const { revision, action, books, mappings } = request
  db.exec('BEGIN IMMEDIATE')
  try {
    const next = randomUUID()
    if (!db.prepare('UPDATE library SET revision=? WHERE revision=?').run(next, revision).changes) {
      throw Object.assign(new Error('Library changed'), { status: 409 })
    }
    let ids
    if (action === 'replace' || action === 'add') {
      const { records, lastId } = prepareInsert(db, action, books)
      if (action === 'replace') {
        db.exec('DELETE FROM books; UPDATE library SET deletedFingerprint=NULL')
      }
      db.prepare('UPDATE library SET lastId=?').run(lastId)
      insert(db, records)
      ids = records.map(book => book.id)
    } else if (action === 'delete') {
      check(books.length === 1 && Number.isSafeInteger(books[0].id))
      const row = db.prepare('DELETE FROM books WHERE id=? RETURNING *').get(books[0].id)
      check(row)
      db.prepare('UPDATE library SET deletedFingerprint=?').run(fingerprint(readBook(row)))
    } else if (action === 'restore') {
      check(books.length === 1)
      check(db.prepare('UPDATE library SET deletedFingerprint=NULL WHERE deletedFingerprint=?')
        .run(fingerprint(books[0])).changes)
      insert(db, books)
    } else if (action === 'edit') {
      const assignments = columns.map(key => key + '=?')
      const stmt = db.prepare('UPDATE books SET ' + assignments.join(',') + ' WHERE id=?')
      for (const book of books) check(stmt.run(...values(book), book.id).changes)
    } else check(false)
    if (mappings) {
      db.prepare('UPDATE library SET mappings=?').run(JSON.stringify(mappings))
    }
    db.exec('COMMIT')
    return ids ? { revision: next, ids } : { revision: next }
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export function openLibrary(path = databasePath) {
  const db = new DatabaseSync(path, { allowExtension: false, timeout: 3000 })
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='books'").get()) return db
  try {
    db.exec('BEGIN IMMEDIATE')
    const version = db.prepare('PRAGMA user_version').get().user_version
    if (version > schemaVersion) throw new Error('Unsupported Biblios database version')
    if (version === 0) {
      db.exec(`ALTER TABLE books ADD COLUMN startedOn TEXT;
        ALTER TABLE books ADD COLUMN finishedOn TEXT
          CHECK(finishedOn IS NULL OR (read=1 AND (startedOn IS NULL OR finishedOn>=startedOn)));
        PRAGMA user_version=1;`)
    }
    if (version < 2) {
      installIdentity(db)
      db.prepare('UPDATE library SET revision=?').run(randomUUID())
    }
    db.exec('COMMIT')
    return db
  } catch (error) {
    db.close()
    throw error
  }
}
