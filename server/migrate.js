import { prepareSeed } from './catalogMaintenance.js'
import { readFileSync, mkdirSync, linkSync, unlinkSync, existsSync, chmodSync } from 'node:fs'
import { dirname } from 'node:path'
import { deepStrictEqual } from 'node:assert'
import { randomUUID } from 'node:crypto'
import { databasePath, openLibrary, initialize, snapshot } from './library.js'

if (existsSync(databasePath)) throw new Error('Database already exists: ' + databasePath)
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const books = read('src/data/data.json')
const mappings = read('src/data/region-mapping.json')
prepareSeed(books, mappings)
mkdirSync(dirname(databasePath), { recursive: true, mode: 0o700 })
const temp = databasePath + '.' + randomUUID()
const db = openLibrary(temp)
try {
  chmodSync(temp, 0o600)
  initialize(db, books, mappings)
  const result = snapshot(db)
  deepStrictEqual(result.books, books)
  deepStrictEqual(result.mappings, mappings)
  deepStrictEqual(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
  db.close()
  linkSync(temp, databasePath)
  console.log(databasePath, books.length, 'books verified,', books.filter(b => b.read).length, 'read')
} finally {
  if (db.isOpen) db.close()
  unlinkSync(temp)
}
