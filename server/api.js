import { existsSync, chmodSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { backup } from 'node:sqlite'
import { databasePath, openLibrary, snapshot, change } from './library.js'

export async function backupLibrary(db) {
  const path = join(dirname(databasePath), 'backup-' + randomUUID() + '.db')
  await backup(db, path)
  chmodSync(path, 0o600)
  return path
}

export function installApi(server) {
  if (!existsSync(databasePath)) throw new Error('Missing SQLite database. Use npm run db:restore -- /path/to/backup.db or npm run db:init for an empty library.')
  const db = openLibrary()
  server.httpServer?.once('close', () => db.close())
  server.middlewares.use(async (req, res, next) => {
    const path = req.url.split('?')[0]
    if (!path.startsWith('/api/')) return next()
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    function send(status, data) {
      res.statusCode = status
      res.end(JSON.stringify(data))
    }
    try {
      if (req.method === 'GET' && path === '/api/books') return send(200, snapshot(db))
      if (req.method === 'GET' && path === '/api/regions') {
        return send(200, JSON.parse(db.prepare('SELECT mappings FROM library').get().mappings))
      }
      if (req.method !== 'POST' || path !== '/api/books') return send(404, {})
      if (req.headers['content-type'] !== 'application/json' ||
          (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)) return send(403, {})
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > 16000000) return send(413, {})
      }
      const request = JSON.parse(body)
      if (request?.action === 'replace') await backupLibrary(db)
      send(200, change(db, request))
    } catch (error) {
      console.error(error)
      send(error.status || (error instanceof SyntaxError ? 400 : 500), { error: 'Library operation failed' })
    }
  })
}
