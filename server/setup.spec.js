// @vitest-environment node
import { expect, it } from 'vitest'
import { mkdtempSync, existsSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { execPath, env } from 'node:process'
import { openLibrary, snapshot } from './library.js'

it('restores a private database only into an unused path and rejects invalid backups', () => {
  const dir = mkdtempSync(join(tmpdir(), 'biblios-'))
  const run = (name, ...args) => execFileSync(execPath, ['server/setup.js', ...args],
    { env: { ...env, BIBLIOS_DB: join(dir, name) }, stdio: 'pipe' })
  try {
    run('first', 'empty')
    const source = join(dir, 'first')
    const db = openLibrary(source)
    const original = snapshot(db)
    db.close()
    expect(original.books).toEqual([])
    run('second', 'restore', source)
    expect(() => run('second', 'restore', source)).toThrow(/already exists/)
    const copy = openLibrary(join(dir, 'second'))
    expect(snapshot(copy)).toEqual(original)
    copy.close()
    writeFileSync(join(dir, 'bad'), 'invalid')
    expect(() => run('third', 'restore', join(dir, 'bad'))).toThrow()
    expect(existsSync(join(dir, 'third'))).toBe(false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
