import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { createServer } from 'vite'

const directory = mkdtempSync(join(tmpdir(), 'biblios-e2e-'))
process.env.BIBLIOS_DB = join(directory, 'library.db')
process.once('exit', () => rmSync(directory, { recursive: true, force: true }))

execFileSync(process.execPath, ['server/setup.js', 'empty'], { stdio: 'inherit' })
const server = await createServer({ server: { port: 3180, strictPort: true } })
await server.listen()

process.once('SIGTERM', async () => {
  await server.close()
  process.exit()
})
