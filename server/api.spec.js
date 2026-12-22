// @vitest-environment node
import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mappings = { aliases: {}, geoscheme: {} }
let dir, server, middleware, revision

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'biblios-api-'))
  vi.stubEnv('BIBLIOS_DB', join(dir, 'library.db'))
  vi.resetModules()
  const { installApi } = await import('./api.js')
  const { openLibrary, initialize, snapshot } = await import('./library.js')
  server = new EventEmitter()
  const vite = { httpServer: server, middlewares: { use: handler => { middleware = handler } } }
  expect(() => installApi(vite)).toThrow('Missing SQLite database')
  const db = openLibrary()
  try {
    initialize(db, [], mappings)
    revision = snapshot(db).revision
  } finally {
    db.close()
  }
  installApi(vite)
})

afterEach(() => {
  server?.emit('close')
  rmSync(dir, { recursive: true, force: true })
  vi.unstubAllEnvs()
})

async function request(url, { method = 'GET', headers = {}, body = '' } = {}) {
  const req = Object.assign(Readable.from([body]), { url, method, headers })
  const response = {
    headers: {},
    setHeader(key, value) { this.headers[key] = value },
    writeHead(status) { this.statusCode = status; return this },
    end(data) { this.data = data && JSON.parse(data) },
  }
  const next = vi.fn()
  await middleware(req, response, next)
  return { status: response.statusCode, headers: response.headers, data: response.data, next }
}

it('returns the revision and mappings for an empty library', async () => {
  const result = await request('/api/books?view=all')
  expect(result).toMatchObject({
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    data: { books: [], revision, pristine: true },
  })
  expect((await request('/api/regions')).data).toEqual(mappings)
  expect((await request('/api/unknown')).status).toBe(404)
  expect((await request('/')).next).toHaveBeenCalledOnce()
})

it('rejects malformed request data and reports a stale revision', async () => {
  const headers = { 'content-type': 'application/json' }
  expect((await request('/api/books', { method: 'POST' })).status).toBe(403)
  expect((await request('/api/books', { method: 'POST', headers, body: '{' })).status).toBe(400)
  const write = body => request('/api/books', { method: 'POST', headers, body: JSON.stringify(body) })
  expect((await write({ action: 'replace', books: [{ title: 'Replacement' }], revision })).status).toBe(400)
  const saved = await write({ action: 'edit', books: [], mappings, revision })
  expect(saved).toMatchObject({ status: 200, data: { revision: expect.any(String) } })
  expect((await write({ action: 'edit', books: [], mappings, revision: 'stale' })).status).toBe(409)
  expect((await request('/api/books')).data.revision).toBe(saved.data.revision)
})
