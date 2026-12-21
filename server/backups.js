import { closeSync, linkSync, openSync, unlinkSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { backup, DatabaseSync } from 'node:sqlite'
import { change, validateBatchEdit } from './library.js'

export async function backupLibrary(db) {
  const source = db.location()
  if (!source) throw new Error('A file-backed library is required')
  const path = join(dirname(source), 'backup-' + randomUUID() + '.db')
  const temp = path + '.partial'
  closeSync(openSync(temp, 'wx', 0o600))
  try {
    // Keep the backup independent of statements on the live connection.
    const reader = new DatabaseSync(source, { readOnly: true })
    try {
      await backup(reader, temp)
    } finally {
      reader.close()
    }
    const copy = new DatabaseSync(temp, { readOnly: true })
    try {
      if (copy.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') {
        throw new Error('Backup integrity check failed')
      }
    } finally {
      copy.close()
    }
    linkSync(temp, path)
    return path
  } finally {
    unlinkSync(temp)
  }
}

export async function saveChange(db, request, createBackup = backupLibrary) {
  if (request?.action === 'replace') throw Object.assign(new Error('Unsupported operation'), { status: 400 })
  if (request?.action === 'csvEdit') {
    request = { ...request, action: 'edit' }
    validateBatchEdit(db, request)
    await createBackup(db)
  }
  // The revision must still match inside the write transaction after the await.
  return change(db, request)
}
