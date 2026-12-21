import { afterEach, expect, it, vi } from 'vitest'
import { clearDraft, readDraft, recoverFields, storeDraft } from '../workDraft'

const fields = { title: 'Original', tags: ['a'] }

afterEach(() => {
  vi.restoreAllMocks()
  sessionStorage.clear()
})

it('round trips both editor modes and removes a discarded draft', () => {
  for (const mode of ['single', 'batch']) {
    const draft = { mode, fields }
    expect(storeDraft(draft)).toBe(true)
    expect(readDraft()).toEqual(draft)
  }
  clearDraft()
  expect(readDraft()).toBeNull()
})

it('ignores invalid or unreadable drafts', () => {
  for (const draft of [{ mode: 'unknown', fields }, { mode: 'single' }, { mode: 'batch', fields: { title: 'Book' } }]) {
    storeDraft(draft)
    expect(readDraft()).toBeNull()
  }
  sessionStorage.setItem('biblios.workDraft.v1', '{')
  expect(readDraft()).toBeNull()
})

it('discards stale data after a failed write and tolerates blocked storage', () => {
  storeDraft({ mode: 'single', fields })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Quota exceeded') })
  expect(storeDraft({ mode: 'single', fields: { ...fields, title: 'New' } })).toBe(false)
  expect(readDraft()).toBeNull()
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('Blocked') })
  expect(() => clearDraft()).not.toThrow()
})

it('adopts changes elsewhere only for untouched fields and reports conflicts', () => {
  const base = { ...fields, pages: 10, description: '' }
  const draft = { base, fields: { ...base, title: 'My title', tags: ['b'], pages: 11 } }
  const saved = { ...base, title: 'Other title', tags: ['b'], description: 'New description' }
  expect(recoverFields(draft, saved)).toEqual({
    fields: { title: 'My title', tags: ['b'], pages: 11, description: 'New description' },
    conflicts: ['title'],
  })
  expect(recoverFields(null, saved)).toEqual({ fields: saved, conflicts: [] })
  expect(recoverFields(draft, null)).toEqual({ fields: draft.fields, conflicts: [] })
})
