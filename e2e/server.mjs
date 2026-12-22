import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { createServer, preview } from 'vite'

const directory = mkdtempSync(join(tmpdir(), 'biblios-e2e-'))
process.env.BIBLIOS_DB = join(directory, 'library.db')
process.once('exit', () => rmSync(directory, { recursive: true, force: true }))

execFileSync(process.execPath, ['server/setup.js', 'empty'], { stdio: 'inherit' })
const production = process.argv.includes('--preview')
const server = production
  ? await preview({ preview: { port: 3181, strictPort: true } })
  : await createServer({ server: { port: 3180, strictPort: true } })
if (!production) await server.listen()

async function shutdown() {
  await server.close()
  process.exit()
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
