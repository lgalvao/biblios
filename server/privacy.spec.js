// @vitest-environment node
import { it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { env, execPath } from 'node:process'

it('keeps private files off HTTP in dev and preview while allowing the library API', () => {
  const dir = mkdtempSync(join(tmpdir(), 'biblios-http-'))
  const root = join(dir, 'site')
  const sandbox = { ...env, BIBLIOS_DB: join(dir, 'test.db'), TEST_ROOT: root,
    TEST_CONFIG: resolve('vite.config.js') }
  try {
    for (const folder of [root, join(root, 'public'), join(root, 'dist')]) {
      mkdirSync(folder)
      for (const name of ['goodreads_library_export.csv', 'test.db', 'test.sqlite3-wal']) {
        writeFileSync(join(folder, name), 'private fixture')
      }
    }
    execFileSync(execPath, ['server/setup.js', 'empty'], { env: sandbox })
    // Run Vite in isolation so the real database path is never imported.
    execFileSync(execPath, ['--input-type=module', '-e', `
      import { createServer, preview } from 'vite'
      import assert from 'node:assert/strict'
      const options = { host: '127.0.0.1', port: 0, open: false }
      const config = { root: process.env.TEST_ROOT, configFile: process.env.TEST_CONFIG,
        server: options, preview: options, logLevel: 'silent' }
      for (const mode of ['dev', 'preview']) {
        const server = mode === 'dev' ? await createServer(config) : await preview(config)
        try {
          if (mode === 'dev') await server.listen()
          const base = 'http://127.0.0.1:' + server.httpServer.address().port
          for (const path of ['/goodreads_library_export.csv', '/goodreads_library_export%2Ecsv?raw',
            '/test.db', '/test.sqlite3-wal', '/test.db?url']) {
            const response = await fetch(base + path)
            assert.equal(response.status, 403, mode + path)
            assert.ok(!(await response.text()).includes('private fixture'))
          }
          assert.deepEqual((await (await fetch(base + '/api/books')).json()).books, [])
        } finally {
          await server.close()
        }
      }
    `], { env: sandbox, timeout: 15000 })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}, 20000)
