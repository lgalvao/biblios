const key = 'biblios.workDraft.v1'

export function readDraft() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key))
    if (!draft || !['single', 'batch'].includes(draft.mode) ||
        typeof draft.fields?.title !== 'string' || !Array.isArray(draft.fields.tags)) return null
    return draft
  } catch {
    return null
  }
}

export function clearDraft() {
  try {
    sessionStorage.removeItem(key)
  } catch {
    // Storage may be disabled in this browser.
  }
}

export function storeDraft(draft) {
  try {
    sessionStorage.setItem(key, JSON.stringify(draft))
    return true
  } catch {
    clearDraft()
    return false
  }
}

function same(a, b) {
  if (Array.isArray(a) || Array.isArray(b)) return JSON.stringify(a) === JSON.stringify(b)
  return String(a ?? '') === String(b ?? '')
}

// Adopt edits made elsewhere only where this tab left the original value untouched.
export function recoverFields(draft, book) {
  const fields = { ...(draft?.fields ?? book) }
  const conflicts = []
  if (draft?.base && book) {
    for (const field of Object.keys(fields)) {
      const original = draft.base[field]
      if (same(original, book[field])) continue
      if (same(original, fields[field])) fields[field] = book[field]
      else if (!same(fields[field], book[field])) conflicts.push(field)
    }
  }
  return { fields, conflicts }
}
