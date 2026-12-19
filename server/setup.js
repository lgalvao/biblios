import { backup, DatabaseSync } from 'node:sqlite'
import { closeSync, existsSync, linkSync, mkdirSync, openSync, unlinkSync } from 'node:fs'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { deepStrictEqual } from 'node:assert'
import { argv } from 'node:process'
import { databasePath, initialize, openLibrary, snapshot, schemaVersion } from './library.js'
import atlas from '../src/data/region-mapping.json' with { type: 'json' }
import { defaultAliases } from '../src/utils/atlasDefaults.js'

const [, , mode, source] = argv
if (!(mode === 'restore' && source && argv.length === 4 || mode === 'empty' && argv.length === 3)) {
  throw new Error('Use npm run db:restore -- /path/to/backup.db or npm run db:init for an empty library.')
}
for (const suffix of ['', '-wal', '-shm', '-journal']) {
  if (existsSync(databasePath + suffix)) throw new Error('Destination already exists: ' + databasePath + suffix)
}

mkdirSync(dirname(databasePath), { recursive: true, mode: 0o700 })
const temp = databasePath + '.' + randomUUID()
closeSync(openSync(temp, 'wx', 0o600))
try {
  if (mode === 'restore') {
    const original = new DatabaseSync(source, { readOnly: true })
    try {
      await backup(original, temp)
    } finally {
      original.close()
    }
  }
  const db = openLibrary(temp)
  let count
  try {
    if (mode === 'empty') initialize(db, [], { geoscheme: atlas.geoscheme, aliases: defaultAliases })
    deepStrictEqual(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
    deepStrictEqual(db.prepare('PRAGMA user_version').get().user_version, schemaVersion)
    deepStrictEqual(db.prepare('SELECT lastId >= (SELECT coalesce(max(id), 0) FROM books) AS valid FROM library').get().valid, 1)
    const { books, mappings, revision } = snapshot(db)
    if (!revision || typeof revision !== 'string') throw new Error('Missing revision')
    const check = openLibrary(':memory:')
    try {
      initialize(check, books, mappings)
      deepStrictEqual(snapshot(check).books, books)
    } finally {
      check.close()
    }
    count = books.length
  } finally {
    db.close()
  }
  // Publish only after validation, with no overwrite even if another process won the race.
  linkSync(temp, databasePath)
  console.log(databasePath, count, 'books verified')
} finally {
  unlinkSync(temp)
}
