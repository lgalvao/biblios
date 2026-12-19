import { existsSync } from 'node:fs'
import { Buffer } from 'node:buffer'
import { databasePath, openLibrary, snapshot } from './library.js'
import { saveChange } from './backups.js'

export async function readRequest(req, limit = 16_000_000) {
  let body = ''
  let bytes = 0
  req.setEncoding('utf8')
  for await (const chunk of req) {
    bytes += Buffer.byteLength(chunk)
    if (bytes > limit) throw Object.assign(new Error('Request too large'), { status: 413 })
    body += chunk
  }
  return JSON.parse(body)
}

export function installApi(server) {
  if (!existsSync(databasePath)) throw new Error('Missing SQLite database. Use npm run db:restore -- /path/to/backup.db or npm run db:init for an empty library.')
  const db = openLibrary()
  server.httpServer?.once('close', () => db.close())
  server.middlewares.use(async (req, res, next) => {
    const path = req.url.split('?')[0]
    // Also cover static assets in public/ and preview, outside Vite's fs.deny.
    let decoded
    try {
      decoded = decodeURIComponent(path)
    } catch {
      res.writeHead(400).end()
      return
    }
    if (/\.(?:csv|(?:db|sqlite3?)(?:-wal|-shm|-journal)?)$/i.test(decoded)) {
      res.writeHead(403).end()
      return
    }
    if (!path.startsWith('/api/')) return next()
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    function send(status, data) {
      res.statusCode = status
      res.end(JSON.stringify(data))
    }
    try {
      if (req.method === 'GET' && path === '/api/books') {
        const state = snapshot(db)
        const pristine = !state.books.length && db.prepare('SELECT lastId FROM library').get().lastId === 0
        return send(200, { ...state, pristine })
      }
      if (req.method === 'GET' && path === '/api/regions') {
        return send(200, JSON.parse(db.prepare('SELECT mappings FROM library').get().mappings))
      }
      if (req.method !== 'POST' || path !== '/api/books') return send(404, {})
      if (req.headers['content-type'] !== 'application/json' ||
          (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)) return send(403, {})
      const request = await readRequest(req)
      send(200, await saveChange(db, request))
    } catch (error) {
      const status = error.status || (error instanceof SyntaxError ? 400 : 500)
      if (status >= 500) console.error(error)
      send(status, { error: 'Library operation failed' })
    }
  })
}
