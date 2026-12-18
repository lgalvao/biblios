import { existsSync } from 'node:fs'
import { databasePath, openLibrary } from './library.js'
import { backupLibrary } from './backups.js'

if (!existsSync(databasePath)) throw new Error('Missing database')
const db = openLibrary()
try {
  console.log(await backupLibrary(db))
} finally {
  db.close()
}
