import { recoverFields, storeDraft } from '../utils/workDraft';
import { bookError } from '../utils/bookValidation';
import { catalogKey } from '../utils/catalogKeys';
import { findDuplicates, confirmDuplicates } from '../utils/duplicates';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getGeoInfo, allCountries, allRegions, allContinents, parseBatchText, cleanYear } from '../utils/dataUtils';
import { workMetadata } from '../utils/workMetadata';
import { Download } from 'lucide-react';

const categories = ['Novel', 'Novella', 'Nonfiction', 'Stories', 'Essays', 'Drama', 'Long verse'];

const emptyBooks = [];

function MetadataMarker({ field, edits }) {
  if (!Object.hasOwn(edits, field)) return null;
  return <span id={`metadata-${field}`} className="metadata-marker">Suggested</span>;
}

function CategoryOptions({ current }) {
  return [...new Set([...categories, current].filter(Boolean))].map(name => <option key={name}>{name}</option>);
}

export default function BookModal({ draft, saving, saveError, book, onSave, onClose, books = emptyBooks, authors = [], languages = [], tags: tagsList = [] }) {
  const [{ fields: initial, conflicts }] = useState(() => recoverFields(draft, book));
  const [reviewed, setReviewed] = useState(false);
  const needsReview = conflicts.length > 0 && !reviewed;
  const [mode, setMode] = useState(draft?.mode ?? 'single');
  const [batchText, setBatchText] = useState(draft?.batchText ?? '');
  const [batchCategory, setBatchCategory] = useState(draft?.batchCategory ?? '');
  const [title, setTitle] = useState(initial.title || '');
  const [author, setAuthor] = useState(initial.author || '');
  const [year, setYear] = useState(initial.year || '');
  const [country, setCountry] = useState(initial.country || '');
  const [region, setRegion] = useState(initial.region || '');
  const [continent, setContinent] = useState(initial.continent || '');
  const [startedOn, setStartedOn] = useState(initial.startedOn || '');
  const [finishedOn, setFinishedOn] = useState(initial.finishedOn || '');
  const [read, setRead] = useState(initial.read || false);
  const [originalLanguage, setOriginalLanguage] = useState(initial.originalLanguage || '');
  const [pages, setPages] = useState(initial.pages || '');
  const [category, setCategory] = useState(initial.category || '');
  const [description, setDescription] = useState(initial.description || '');
  const [tags, setTags] = useState(initial.tags || []);
  const [tagInput, setTagInput] = useState(draft?.tagInput ?? '');
  const [error, setError] = useState('');
  const [reviewDuplicates, setReviewDuplicates] = useState(false);
  const [isLoadingMetadata, setIsLoadingMetadata] = useState(false);

  const batch = useMemo(() => {
    const entries = [];
    const invalid = [];
    const lineNumbers = new Map();
    batchText.split(/\r?\n/).forEach((line, index) => {
      if (!line.trim()) return;
      const [row] = parseBatchText(line);
      if (!row || bookError(row)) {
        invalid.push(index + 1);
        return;
      }
      const entry = { ...row, category: batchCategory || row.category };
      entries.push(entry);
      lineNumbers.set(entry, index + 1);
    });
    const duplicates = entries.length ? findDuplicates(entries, books) : [];
    const flagged = new Set(duplicates.map(pair => pair.book));
    return { entries, invalid, duplicates, lineNumbers, unique: entries.filter(row => !flagged.has(row)) };
  }, [batchText, batchCategory, books]);
  const duplicateWarning = reviewDuplicates && !batch.invalid.length && batch.duplicates.length > 0;
  const matches = useMemo(() => {
    if (!title.trim() || !author.trim() || (book && book.title === title.trim() && book.author === author.trim())) return [];
    return findDuplicates([{ title: title.trim(), author: author.trim() }], book ? books.filter(b => b.id !== book.id) : books);
  }, [author, title, books, book]);

  const [suggestion, setSuggestion] = useState('');
  const [metadataEdits, setMetadataEdits] = useState({});
  const dialog = useRef(null);
  const lookup = useRef(null);
  const dirty = useRef(!!draft);

  useEffect(() => {
    const panel = dialog.current;
    if (panel.showModal) panel.showModal();
    else panel.open = true;
    return () => {
      lookup.current?.abort();
      panel.close?.();
    };
  }, []);

  useEffect(() => {
    const target = duplicateWarning ? '#duplicate-review-title' : '#book-title, #batch-text';
    dialog.current.querySelector(target)?.focus();
  }, [mode, duplicateWarning]);

  useEffect(() => {
    if (!dirty.current || saving) return;
    const fields = { title, author, year, country, region, continent, startedOn, finishedOn,
      read, originalLanguage, pages, category, description, tags };
    const stored = storeDraft({
      base: (needsReview || !book) ? (draft?.base ?? null) : book,
      fields, mode, batchText, batchCategory, tagInput
    });
    const panel = dialog.current;
    panel.querySelector('[data-storage-warning]').hidden = stored;
    const reload = panel.querySelector('[data-recover]');
    if (reload) reload.hidden = !stored;
  }, [draft, book, saving, saveError, needsReview, mode, batchText, batchCategory, tagInput, title, author,
    year, country, region, continent, startedOn, finishedOn, read, originalLanguage, pages, category,
    description, tags]);

  const cancelLookup = () => {
    lookup.current?.abort();
    lookup.current = null;
    setIsLoadingMetadata(false);
  };

  const handleSetMode = (m) => {
    cancelLookup();
    setMode(m);
    setReviewDuplicates(false);
    setError('');
  };

  const close = () => {
    if (saving) return;
    if (!dirty.current || window.confirm('Discard unsaved changes?')) {
      dialog.current.close?.();
      onClose();
    }
  };

  const authorFieldSources = useRef({});
  const metadataFields = {
    title: [title, setTitle], author: [author, setAuthor], year: [year, setYear],
    pages: [pages, setPages], language: [originalLanguage, setOriginalLanguage],
    description: [description, setDescription], country: [country, setCountry],
    region: [region, setRegion], continent: [continent, setContinent]
  };
  const hasMetadataEdits = Object.keys(metadataEdits).length > 0;
  const metadataDescription = field => Object.hasOwn(metadataEdits, field) ? `metadata-${field}` : undefined;

  const forgetMetadataEdit = field => {
    setMetadataEdits(edits => {
      if (!Object.hasOwn(edits, field)) return edits;
      const remaining = { ...edits };
      delete remaining[field];
      return remaining;
    });
  };

  const updateManualField = (field, setter, value) => {
    forgetMetadataEdit(field);
    authorFieldSources.current[field] = 'manual';
    setter(value);
  };

  const handleAuthorChange = (val, apply = (field, value) => {
    forgetMetadataEdit(field);
    metadataFields[field][1](value);
  }) => {
    apply('author', val);
    const key = catalogKey(val);
    const matches = key ? books.filter(b => catalogKey(b.author) === key) : [];
    const countries = new Set(matches.map(b => b.country).filter(Boolean));
    const languages = new Set(matches.map(b => b.originalLanguage).filter(Boolean));
    const match = countries.size === 1 ? matches.find(b => b.country) : null;
    const geo = getGeoInfo(match?.country || '');

    const updateSuggestion = (field, current, suggested) => {
      const source = authorFieldSources.current[field];
      if (source === 'manual' || (current.trim() && source !== 'author')) return;
      apply(field, suggested || '');
      authorFieldSources.current[field] = suggested ? 'author' : undefined;
    };

    updateSuggestion('country', country, match?.country);
    const suggestedCountry = authorFieldSources.current.country === 'author';
    updateSuggestion('region', region, suggestedCountry && match && (match.region || geo.region));
    updateSuggestion('continent', continent, suggestedCountry && match && (match.continent || geo.continent));
    updateSuggestion('language', originalLanguage, languages.size === 1 && [...languages][0]);
  };

  const handleFetchMetadata = async () => {
    if (!title.trim() && !author.trim()) return;
    const controller = new AbortController();
    lookup.current = controller;
    setError('');
    setSuggestion('');
    setIsLoadingMetadata(true);
    try {
      const match = await workMetadata(title.trim(), author.trim(), !description.trim(), controller.signal);
      if (controller.signal.aborted) return;
      const applied = {};
      const apply = (field, value) => {
        const [previous, setter] = metadataFields[field];
        if (previous === value) return;
        applied[field] ??= metadataEdits[field] ?? { previous, source: authorFieldSources.current[field] };
        setter(value);
      };

      if (!title.trim() && match.title) apply('title', match.title);
      if (!author.trim() && match.author) handleAuthorChange(match.author, apply);
      if (!String(year).trim() && match.year) apply('year', String(match.year));
      if (!pages && match.pages) apply('pages', String(match.pages));
      if (!originalLanguage && !applied.language && match.language) {
        apply('language', match.language);
        authorFieldSources.current.language = 'metadata';
      }
      if (!description.trim() && match.description) apply('description', match.description);

      if (Object.keys(applied).length) {
        dirty.current = true;
        setMetadataEdits(edits => ({ ...edits, ...applied }));
      }
      const matchedWork = [match.title, match.author].filter(Boolean).join(' — ') || 'Catalog match';
      setSuggestion(Object.keys(applied).length ? 'Review suggestions for ' + matchedWork :
        'Match found with no new values for ' + matchedWork);
    } catch (err) {
      if (!controller.signal.aborted) setError(err.message);
    } finally {
      if (lookup.current === controller) cancelLookup();
    }
  };

  const undoMetadata = () => {
    cancelLookup();
    for (const [field, { previous, source }] of Object.entries(metadataEdits)) {
      metadataFields[field][1](previous);
      authorFieldSources.current[field] = source;
    }
    setMetadataEdits({});
    setError('');
    setSuggestion('Metadata suggestions undone.');
    dialog.current?.querySelector('#book-title')?.focus();
  };

  const geo = getGeoInfo(country);
  const isKnownCountry = !!(geo.continent && geo.region);

  const handleCountryChange = (val) => {
    const geo = getGeoInfo(val);
    updateManualField('country', setCountry, val);
    updateManualField('region', setRegion, geo.region);
    updateManualField('continent', setContinent, geo.continent);
  };

  const handleAddTag = () => {
    const trimmed = tagInput.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (trimmed && !tags.includes(trimmed)) {
      setTags([...tags, trimmed]);
    }
    setTagInput('');
  };

  const handleTagKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag();
    }
  };

  const handleRemoveTag = (tagToRemove) => {
    setTags(tags.filter(t => t !== tagToRemove));
  };

  const tagsSuggestions = (tagsList || []).filter(t => !tags.includes(t));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (saving || saveError || needsReview || duplicateWarning || isLoadingMetadata) return;

    if (mode === 'batch') {
      if (batch.invalid.length || !batch.entries.length) return;
      if (batch.duplicates.length) setReviewDuplicates(true);
      else onSave(batch.entries);
      return;
    }

    const candidate = {
      startedOn,
      finishedOn,
      id: book?.id || null,
      title: title.trim(),
      author: author.trim(),
      year: cleanYear(year),
      country: country.trim(),
      region: region.trim(),
      continent,
      read,
      originalLanguage: originalLanguage.trim(),
      pages: pages ? Number(pages) : '',
      category: category.trim(),
      description: description.trim(),
      tags
    };
    const validationError = bookError(candidate);
    if (validationError || !candidate.year || !candidate.country || !continent.trim()) {
      setError(validationError || 'Please fill required fields.');
      return;
    }
    if (confirmDuplicates(matches)) onSave(candidate);
  };

  return (
    <dialog ref={dialog} className="work-editor" inert={saving} aria-labelledby="editor-title"
      onCancel={e => { e.preventDefault(); close(); }}>
      <header className="editor-head">
        <h2 id="editor-title">{book ? 'Edit work' : 'Add work'}</h2>
        {!book && (
          <div className="editor-modes" role="group" aria-label="Entry mode">
            <button type="button" aria-pressed={mode === 'single'} onClick={() => handleSetMode('single')}>Single work</button>
            <button type="button" aria-pressed={mode === 'batch'} onClick={() => handleSetMode('batch')}>Batch add</button>
          </div>
        )}
        <button type="button" className="btn-close" aria-label="Close" onClick={close} />
      </header>
      <form onSubmit={handleSubmit} onChange={event => {
        dirty.current = true;
        cancelLookup();
        setError('');
        const field = event.target.id.slice('book-'.length);
        if (event.target.id.startsWith('book-')) forgetMetadataEdit(field);
      }}>
        <div className="editor-body" key={mode}>
          <p hidden data-storage-warning className="alert alert-warning">Draft storage unavailable. Copy your changes before reloading.</p>
          {draft && <p className="small text-body-secondary">
            {draft.base && !book ? 'This work was deleted. Saving will create a new work.' : 'Draft recovered from this tab.'}
          </p>}
          {conflicts.length > 0 && (
            <section className="alert alert-warning small" aria-label="Conflicting edits">
              <strong>These fields changed in both tabs.</strong>
              {conflicts.map(field => (
                <div className="my-2 text-break" key={field}>
                  <b>{field}</b> · Saved: {String(book[field] ?? '') || '—'} · Draft: {String(initial[field] ?? '') || '—'}
                </div>
              ))}
              <label><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} />
                {' '}I reviewed the differences and want to save the form values.</label>
            </section>
          )}
            {mode === 'batch' ? (
              duplicateWarning ? (
                <div className="animate-fade">
                  <div className="alert alert-warning border border-warning border-opacity-50 bg-warning bg-opacity-10 d-flex flex-column gap-2 mb-3 p-3 rounded text-start animate-fade">
                    <h6 id="duplicate-review-title" tabIndex={-1} className="fw-bold mb-1 d-flex align-items-center gap-2 text-warning-emphasis">
                      <span>⚠️ Duplicate Books Detected</span>
                    </h6>
                    <p className="small mb-2 text-muted">
                      We found {batch.duplicates.length} possible duplicate book(s) (either already in the collection or duplicated within the batch):
                    </p>
                    <div className="table-responsive bg-body border rounded mb-2" style={{ maxHeight: '180px' }}>
                      <table className="table table-sm table-hover mb-0 align-middle" style={{ fontSize: '0.85rem' }}>
                        <thead className="table-light">
                          <tr>
                            <th scope="col">Line</th>
                            <th scope="col">Title</th>
                            <th className="py-1.5">Author</th>
                            <th>Possible match</th>
                          </tr>
                        </thead>
                        <tbody>
                          {batch.duplicates.map(({ book: b, other }, idx) => (
                            <tr key={idx}>
                              <td>{batch.lineNumbers.get(b)}</td>
                              <td className="fw-medium text-wrap">{b.title}</td>
                              <td className="py-1.5 text-muted text-wrap">{b.author}</td>
                              <td>{other.title} — {other.author} {other.year}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="small mb-0 text-muted">
                      Please choose whether to add all books anyway (including duplicates) or add only the non-duplicate entries.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="animate-fade">
                  <label className="form-label" htmlFor="batch-text">Works</label>
                  <p className="small text-body-secondary mb-2" id="batch-example">
                    Paste one work per line. Pages, language and category are optional. If you include a category without a language, leave the language field empty.<br/>
                    <code>The Crying of Lot 49 by Thomas Pynchon (USA, 1966), 152 p., English, Novel</code>
                  </p>
                  <textarea id="batch-text" aria-describedby="batch-example batch-summary" aria-invalid={batch.invalid.length > 0} className="form-control font-monospace"
                    rows="8" placeholder="Paste your books here..." value={batchText} onChange={e => setBatchText(e.target.value)} />
                  <div className="d-flex align-items-center flex-wrap gap-2 mt-3">
                    <label htmlFor="batch-category" className="form-label mb-0">Category for all</label>
                    <select id="batch-category" className="form-select w-auto" value={batchCategory} onChange={e => setBatchCategory(e.target.value)}>
                      <option value="">Leave blank</option>
                      <CategoryOptions />
                    </select>
                  </div>
                  <div id="batch-summary" className="small mt-3" role="status">
                    {batch.entries.length} {batch.entries.length === 1 ? 'valid entry' : 'valid entries'}
                    {batch.duplicates.length > 0 && (
                      <p className="mb-0">
                        Possible duplicates on {batch.duplicates.length === 1 ? 'line ' : 'lines '}
                        {batch.duplicates.map(({ book }) => batch.lineNumbers.get(book)).join(', ')}.
                      </p>
                    )}
                  </div>
                  {batch.invalid.length > 0 && (
                    <p className="alert alert-danger mt-2 mb-0" role="alert">
                      Check the format and page count on {batch.invalid.length === 1 ? 'line ' : 'lines '}
                      {batch.invalid.join(', ')}.
                    </p>
                  )}
                </div>
              )
            ) : (
              <div className="row g-3">
                <div className="col-12 col-md-7">
                  <label htmlFor="book-title" className="form-label">Title</label>
                  <MetadataMarker field="title" edits={metadataEdits} />
                  <input id="book-title" aria-describedby={metadataDescription('title')} type="text" className="form-control" value={title} onChange={e => setTitle(e.target.value)} required />
                </div>
                <div className="col-12 col-md-5">
                  <label htmlFor="book-author" className="form-label">Author</label>
                  <MetadataMarker field="author" edits={metadataEdits} />
                  <input id="book-author" aria-describedby={metadataDescription('author')} type="text" className="form-control" value={author} onChange={e => handleAuthorChange(e.target.value)} list="author-options" required />
                  <datalist id="author-options">
                    {authors.map(a => <option key={a} value={a} />)}
                  </datalist>
                </div>
                {matches.length > 0 && (
                  <div className="col-12" role="status">
                    <div className="alert alert-warning py-2 mb-0 small">
                      Possible duplicate · {matches[0].other.title} — {matches[0].other.author} {matches[0].other.year}
                    </div>
                  </div>
                )}
                <div className="col-12 editor-lookup">
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={handleFetchMetadata}
                    disabled={isLoadingMetadata || (!title.trim() && !author.trim())}>
                    <Download size={14} /> {isLoadingMetadata ? 'Fetching…' : 'Fetch Metadata'}
                  </button>
                  {hasMetadataEdits && (
                    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={undoMetadata}>
                      Undo suggestions
                    </button>
                  )}
                  <span role="status">{suggestion ||
                    'Fill empty fields from Open Library or Google Books. Verify edition details.'}</span>
                </div>
                <div className="col-6 col-md-3">
                  <label htmlFor="book-year" className="form-label">Publication year</label>
                  <MetadataMarker field="year" edits={metadataEdits} />
                  <input id="book-year" aria-describedby={metadataDescription('year')} type="text" className="form-control" value={year} onChange={e => setYear(e.target.value)} required />
                </div>
                <div className="col-6 col-md-3">
                  <label htmlFor="book-pages" className="form-label">Pages</label>
                  <MetadataMarker field="pages" edits={metadataEdits} />
                  <input id="book-pages" aria-describedby={metadataDescription('pages')} type="number" min="1" step="1" className="form-control" value={pages} onChange={e => setPages(e.target.value)} />
                </div>
                <div className="col-6 col-md-3">
                  <label htmlFor="book-category" className="form-label">Category</label>
                  <select id="book-category" className="form-select" value={category} onChange={e => setCategory(e.target.value)}>
                    <option value="">Select Category</option>
                    <CategoryOptions current={category} />
                  </select>
                </div>
                <div className="col-6 col-md-3">
                  <label htmlFor="book-language" className="form-label">Original language</label>
                  <MetadataMarker field="language" edits={metadataEdits} />
                  <input id="book-language" aria-describedby={metadataDescription('language')} type="text" className="form-control" value={originalLanguage} onChange={e => updateManualField('language', setOriginalLanguage, e.target.value)} list="language-options" />
                  <datalist id="language-options">
                    {languages.map(l => <option key={l} value={l} />)}
                  </datalist>
                </div>
                <div className={isKnownCountry || !country.trim() ? "col-12" : "col-12 col-md-4"}>
                  <label htmlFor="book-country" className="form-label">Country</label>
                  <MetadataMarker field="country" edits={metadataEdits} />
                  <input id="book-country" aria-describedby={metadataDescription('country')} type="text" className="form-control" value={country} onChange={e => handleCountryChange(e.target.value)} list="country-options" required />
                  <datalist id="country-options">
                    {allCountries.map(c => <option key={c} value={c} />)}
                  </datalist>
                  {isKnownCountry && (
                    <div className="form-text text-success d-flex align-items-center gap-1 mt-1 small">
                      <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-20 py-1.5 px-2.5 rounded-pill text-wrap text-start">
                        ✓ Auto-detected: {continent} • {region}
                      </span>
                    </div>
                  )}
                </div>
                {country.trim() !== '' && !isKnownCountry && (
                  <>
                    <div className="col-12 col-md-4 animate-fade">
                      <label htmlFor="book-continent" className="form-label">Continent</label>
                          <MetadataMarker field="continent" edits={metadataEdits} />
                      <input id="book-continent" aria-describedby={metadataDescription('continent')} type="text" className="form-control" value={continent} onChange={e => updateManualField('continent', setContinent, e.target.value)} list="continent-options" required />
                      <datalist id="continent-options">
                        {allContinents.map(c => <option key={c} value={c} />)}
                      </datalist>
                    </div>
                    <div className="col-12 col-md-4 animate-fade">
                      <label htmlFor="book-region" className="form-label">Region</label>
                          <MetadataMarker field="region" edits={metadataEdits} />
                      <input id="book-region" aria-describedby={metadataDescription('region')} type="text" className="form-control" value={region} onChange={e => updateManualField('region', setRegion, e.target.value)} list="region-options" />
                      <datalist id="region-options">
                        {allRegions.map(r => <option key={r} value={r} />)}
                      </datalist>
                    </div>
                  </>
                )}
                <div className="col-12">
                  <label htmlFor="book-description" className="form-label">Description</label>
                  <MetadataMarker field="description" edits={metadataEdits} />
                  <textarea id="book-description" aria-describedby={metadataDescription('description')} className="form-control" rows="3" value={description} onChange={e => setDescription(e.target.value)}></textarea>
                </div>
                <div className="col-12">
                  <label htmlFor="book-tags" className="form-label">Tags</label>
                  <div className="input-group input-group-sm mb-2">
                    <input
                      type="text"
                      className="form-control"
                      id="book-tags" placeholder="Add tag (e.g. classic, biography)..."
                      value={tagInput}
                      onChange={e => setTagInput(e.target.value)}
                      onKeyDown={handleTagKeyDown}
                      list="tag-options"
                    />
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={handleAddTag}
                    >
                      Add
                    </button>
                    <datalist id="tag-options">
                      {tagsSuggestions.map(t => <option key={t} value={t} />)}
                    </datalist>
                  </div>
                  <div className="d-flex flex-wrap gap-2 mt-1">
                    {tags.map(t => (
                      <span
                        key={t}
                        className="badge bg-secondary text-white d-flex align-items-center gap-2 py-1.5 px-2.5 rounded-pill"
                        style={{ fontSize: '0.75rem', fontWeight: 500 }}
                      >
                        <span>#{t}</span>
                        <button
                          type="button"
                          className="btn-close btn-close-white p-0"
                          style={{ width: '8px', height: '8px', fontSize: '0.55rem' }}
                          aria-label={`Remove tag ${t}`} onClick={() => { dirty.current = true; handleRemoveTag(t); }}
                        ></button>
                      </span>
                    ))}
                  </div>
                </div>
                <div className="col-12">
                  <details className="editor-reading">
                    <summary>Personal reading <span>{finishedOn || (read ? 'Read' : startedOn ? 'In progress' : '')}</span></summary>
                    <div className="row g-2 pt-2">
                      <div className="col-sm-6">
                        <label className="form-label fw-bold" htmlFor="startedOn">Started on</label>
                        <input className="form-control" id="startedOn" type="date" value={startedOn}
                          max={finishedOn || undefined} onChange={e => setStartedOn(e.target.value)} />
                      </div>
                      <div className="col-sm-6">
                        <label className="form-label fw-bold" htmlFor="finishedOn">Finished on</label>
                        <input className="form-control" id="finishedOn" type="date" value={finishedOn}
                          min={startedOn || undefined} onChange={e => {
                            setFinishedOn(e.target.value);
                            if (e.target.value) setRead(true);
                          }} />
                      </div>
                      <div className="col-12">
                        <small className="text-muted">Dates are optional. A finish date marks the book as read.</small>
                        <div className="form-check form-switch mt-2">
                          <input className="form-check-input" type="checkbox" checked={read} onChange={e => {
                            if (!e.target.checked && finishedOn) {
                              if (!window.confirm('Mark as unread and clear the finish date?')) return;
                              setFinishedOn('');
                            }
                            setRead(e.target.checked);
                          }} id="readSwitch" />
                          <label className="form-check-label fw-bold" htmlFor="readSwitch">Mark as Read</label>
                        </div>
                      </div>
                    </div>
                  </details>
                </div>
              </div>
            )}
        </div>
        {(saveError || error) && <div className="editor-error" role="alert">{saveError || error}
          {saveError && <button data-recover type="button" className="btn btn-sm btn-outline-secondary ms-2"
            onClick={() => window.location.reload()}>Reload and recover draft</button>}
        </div>}
        <footer className="editor-footer">
          {mode === 'single' && <small>Fields marked * are required</small>}
              {duplicateWarning ? (
                <>
                  <button type="button" className="btn btn-outline-secondary px-4" onClick={() => setReviewDuplicates(false)}>
                    Go Back & Edit
                  </button>
                  {batch.unique.length > 0 && (
                    <button
                      type="button"
                      disabled={!!saveError} className="btn btn-outline-primary px-4"
                      onClick={() => {
                        onSave(batch.unique);
                        setReviewDuplicates(false);
                      }}
                    >
                      Add Non-Duplicates Only ({batch.unique.length})
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!!saveError} className="btn canon-add px-4"
                    onClick={() => {
                      onSave(batch.entries);
                      setReviewDuplicates(false);
                    }}
                  >
                    Add All Anyway ({batch.entries.length})
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="btn btn-outline-secondary px-4" onClick={close}>Cancel</button>
                  <button type="submit" disabled={!!saveError || needsReview || isLoadingMetadata || (mode === 'batch' && (batch.invalid.length > 0 || !batch.entries.length))}
                    className="btn canon-add px-4">
                    {mode === 'batch' ? (batch.duplicates.length ? 'Review Batch' : 'Add Batch') : (book ? 'Save Changes' : 'Save work')}
                  </button>
                </>
              )}
        </footer>
      </form>
    </dialog>
  );
}
