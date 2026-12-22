import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { preview } from 'vite'

const directory = mkdtempSync(join(tmpdir(), 'biblios-preview-e2e-'))
process.env.BIBLIOS_DB = join(directory, 'library.db')
process.once('exit', () => rmSync(directory, { recursive: true, force: true }))

execFileSync(process.execPath, ['server/setup.js', 'empty'], { stdio: 'inherit' })
const server = await preview({ preview: { host: 'localhost', port: 3181, strictPort: true } })

async function shutdown() {
  await server.close()
  process.exit()
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
