import { readingError } from '../src/utils/reading.js'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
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

export function snapshot(db) {
  db.exec('BEGIN')
  try {
    const { revision, mappings } = db.prepare('SELECT revision,mappings FROM library').get()
    const books = db.prepare('SELECT * FROM books ORDER BY position').all().map(row => {
      delete row.position
      if (!row.startedOn) delete row.startedOn
      if (!row.finishedOn) delete row.finishedOn
      return { ...row, read: Boolean(row.read), tags: JSON.parse(row.tags), pages: row.pages ?? '' }
    })
    return { revision, books, mappings: JSON.parse(mappings) }
  } finally {
    db.exec('END')
  }
}

function validateRequest(request) {
  check(request && typeof request === 'object')
  const { revision, action, books, mappings } = request
  check(['add', 'edit', 'delete', 'replace'].includes(action))
  check(typeof revision === 'string' && revision.length > 0)
  check(Array.isArray(books) && (books.length || mappings))
  check(new Set(books.map(b => b?.id)).size === books.length)
  if (mappings !== undefined) check(action === 'edit' && validMappings(mappings))
}

export function validateReplacement(db, request) {
  validateRequest(request)
  check(request.action === 'replace')
  if (!db.prepare('SELECT 1 FROM library WHERE revision=?').get(request.revision)) {
    throw Object.assign(new Error('Library changed'), { status: 409 })
  }
  request.books.forEach(values)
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
    if (action === 'replace' || action === 'add') {
      if (action === 'replace') db.exec('DELETE FROM books')
      insert(db, books)
    } else if (action === 'delete') {
      check(books.length === 1 && Number.isSafeInteger(books[0]?.id))
      check(db.prepare('DELETE FROM books WHERE id=?').run(books[0].id).changes)
    } else if (action === 'edit') {
      const assignments = columns.map(key => key + '=?')
      const stmt = db.prepare('UPDATE books SET ' + assignments.join(',') + ' WHERE id=?')
      for (const book of books) check(stmt.run(...values(book), book.id).changes)
    } else check(false)
    if (mappings) {
      db.prepare('UPDATE library SET mappings=?').run(JSON.stringify(mappings))
    }
    db.exec('COMMIT')
    return { revision: next }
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
    if (version > 1) throw new Error('Unsupported Biblios database version')
    if (version === 0) {
      db.exec(`ALTER TABLE books ADD COLUMN startedOn TEXT;
        ALTER TABLE books ADD COLUMN finishedOn TEXT
          CHECK(finishedOn IS NULL OR (read=1 AND (startedOn IS NULL OR finishedOn>=startedOn)));
        PRAGMA user_version=1;`)
      db.prepare('UPDATE library SET revision=?').run(randomUUID())
    }
    db.exec('COMMIT')
    return db
  } catch (error) {
    db.close()
    throw error
  }
}
