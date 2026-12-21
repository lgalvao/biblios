import { useEffect, useRef } from 'react'

function display(value) {
  return Array.isArray(value) ? value.join('; ') : String(value ?? '')
}

export default function CsvReview({ preview, onClose, onApply, saving }) {
  const panel = useRef(null)
  useEffect(() => {
    const dialog = panel.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  const { updates, errors } = preview
  return (
    <dialog ref={panel} className="work-editor" aria-labelledby="csv-title"
      onCancel={event => { event.preventDefault(); if (!saving) onClose() }}>
      <header className="editor-head"><h2 id="csv-title">Review CSV updates</h2></header>
      <div className="editor-body text-start" style={{ overflowWrap: 'anywhere' }}>
        <p>{preview.name} · {updates.length} works with changes</p>
        <p className="small">Filled cells can overwrite recent edits. Blank cells are skipped. A SQLite backup will be created before saving.</p>
        {errors.length > 0 && <div role="alert" className="alert alert-danger">
          {errors.map(error => <div key={error}>{error}</div>)}
        </div>}
        {preview.loading && <p role="status">Reading CSV…</p>}
        {!preview.loading && !errors.length && !updates.length && <p>No changes to apply.</p>}
        {updates.map(({ book, title, changes }) => (
          <section key={book.id} className="border-top py-2">
            <strong>#{book.id} · {title}</strong>
            {changes.map(({ field, before, after }) => (
              <div key={field} className="small my-2" style={{ whiteSpace: 'pre-wrap' }}>
                <b>{field}</b>
                <div>Current: {display(before) || '—'}</div>
                <div>Proposed: {display(after) || <strong className="text-danger">Clear field</strong>}</div>
              </div>
            ))}
          </section>
        ))}
      </div>
      <footer className="editor-footer">
        <button className="btn btn-outline-secondary" disabled={saving} onClick={onClose}>Cancel</button>
        <button className="btn canon-add" disabled={saving || !!errors.length || !updates.length}
          onClick={() => onApply(updates.map(update => update.book))}>Apply updates</button>
      </footer>
    </dialog>
  )
}
