import SortHeader from './SortHeader';
import { parseYear } from '../utils/dataUtils';
import { collectionCountry, collectionSummary } from '../utils/collection';
import { useRef, useState } from 'react';
import WorldMap from './WorldMap';
import { Search, Download, X } from 'lucide-react';
import { mapCode, mapCountry } from './worldMapData';
import { matchesAtlasQuery } from '../utils/collectionSearch';
import CountryFlag from './CountryFlag';

const alphabet = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

function compareWorks(a, b, { column, direction }) {
  const left = column === 'year' ? parseYear(a.year) : a[column]?.trim();
  const right = column === 'year' ? parseYear(b.year) : b[column]?.trim();
  const missingLeft = left == null || left === '';
  const missingRight = right == null || right === '';
  if (missingLeft !== missingRight) return missingLeft ? 1 : -1;
  const order = missingLeft ? 0 : column === 'year' ? left - right : alphabet.compare(left, right);
  return (direction === 'asc' ? order : -order) ||
    alphabet.compare(a.title, b.title) || alphabet.compare(a.author, b.author);
}

export default function MapView({ books, allBooks = books, onOpenSelection, onExportFilteredCSV }) {
  const [sort, setSort] = useState({ column: 'title', direction: 'asc' });
  const results = useRef(null);
  function changeSort(column) {
    setSort(prev => ({
      column, direction: prev.column === column && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
    results.current.scrollTop = 0;
  }

  const countrySelect = useRef(null);
  const stage = useRef(null);
  const [side, setSide] = useState('right');
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [search, setSearch] = useState('');

  const [continent, setContinent] = useState('');
  const [region, setRegion] = useState('');
  const options = (items, key) => [...new Set(items.map(b => b[key]).filter(Boolean))].sort();
  const inContinent = books.filter(b => !continent || b.continent === continent);
  const visible = inContinent.filter(b => !region || b.region === region);
  const countryStats = Map.groupBy(visible, b => collectionCountry(b.country));
  const catalog = Map.groupBy(allBooks, b => collectionCountry(b.country));
  const names = [...countryStats.keys()].filter(Boolean).sort();
  const selectCountry = (name, clickX) => {
    if (name) {
      const area = stage.current.getBoundingClientRect();
      const shape = stage.current.querySelector(`[data-code="${mapCode(name)}"]`)?.getBoundingClientRect();
      const x = clickX ?? (shape ? shape.left + shape.width / 2 : area.left);
      setSide(x > area.left + area.width / 2 ? 'left' : 'right');
    }
    setSelectedCountry(name || null);
    setSearch('');
  };

  const closePanel = () => {
    selectCountry(null);
    countrySelect.current.focus({ preventScroll: true });
  };

  const handleCountryClick = (code, clickX) => {
    const name = mapCountry(code, countryStats, catalog);
    selectCountry(selectedCountry === name ? null : name, clickX);
  };

  const selectedCode = mapCode(selectedCountry);
  const relatedNames = selectedCode ? names.filter(name =>
    name !== selectedCountry && mapCode(name) === selectedCode) : [];
  const stats = countryStats.get(selectedCountry);
  const summary = collectionSummary(stats || []);

  const countryTotal = catalog.get(selectedCountry)?.length || 0;
  const currentBooks = selectedCountry
    ? (stats || []).filter(book => matchesAtlasQuery(book, search)).sort((a, b) => compareWorks(a, b, sort))
    : visible;
  const countryGroup = selectedCountry ? { field: 'country', label: selectedCountry } : null;
  const viewSelection = (
    <button className="btn btn-sm canon-add text-nowrap" disabled={!currentBooks.length}
      onClick={() => onOpenSelection({ continent, region, group: countryGroup, query: search.trim() })}>
      View in Collection ({currentBooks.length})
    </button>
  );

  return (
    <div className="animate-fade">
      
      <div className="atlas-panel card shadow-sm border-0 mb-2 p-2"
        onKeyDown={event => { if (selectedCountry && event.key === 'Escape') closePanel(); }}>
        <div className="atlas-toolbar mb-2">
          <select className="form-select form-select-sm" aria-label="Atlas continent" value={continent}
              onChange={e => { setContinent(e.target.value); setRegion(''); selectCountry(''); }}>
              <option value="">All continents</option>
              {options(books, 'continent').map(name => <option key={name}>{name}</option>)}
          </select>
          <select className="form-select form-select-sm" aria-label="Atlas region" value={region}
              onChange={e => { setRegion(e.target.value); selectCountry(''); }}>
              <option value="">All regions</option>
              {options(inContinent, 'region').map(name => <option key={name}>{name}</option>)}
          </select>
          <select className="form-select form-select-sm" ref={countrySelect} aria-label="Atlas country" value={selectedCountry || ''}
              onChange={e => selectCountry(e.target.value)}>
              <option value="">Choose a country</option>
              {selectedCountry && !stats && <option>{selectedCountry}</option>}
              {names.map(name => <option key={name}>{name}</option>)}
          </select>
          <div className="atlas-summary">
            <span className="small text-muted" aria-live="polite">
              {names.length} {names.length === 1 ? 'country' : 'countries'} represented
            </span>
            {(continent || region) && (selectedCountry
              ? <span aria-hidden="true" className="btn btn-sm canon-add invisible text-nowrap">View in Collection ({visible.length})</span>
              : viewSelection)}
          </div>
        </div>
        <div className="atlas-stage" ref={stage}>
          <WorldMap books={visible} selectedCountry={selectedCountry}
            onCountryClick={handleCountryClick} onBackgroundClick={() => selectCountry(null)} />
          {selectedCountry && (
            <section className={`country-panel dock-${side}`} role="dialog"
              aria-labelledby="atlas-country-heading" key={selectedCountry}>
              <div className="country-heading">
                <div>
                  <h2 id="atlas-country-heading"><CountryFlag countryName={selectedCountry} /> {selectedCountry}</h2>
                  {stats ? (
                    <div className="small text-muted">{summary.Works} {summary.Works === 1 ? 'work' : 'works'} · {summary.Authors} {summary.Authors === 1 ? 'author' : 'authors'} · {summary.Languages} {summary.Languages === 1 ? 'language' : 'languages'}</div>
                  ) : (
                    <div className="small text-muted">
                      {countryTotal ? 'No works match the current filters.' : 'No works from this country in the canon.'}
                    </div>
                  )}
                </div>
                <button className="country-close" aria-label="Close country panel" autoFocus onClick={closePanel}>
                  <X size={18} />
                </button>
              </div>
              {relatedNames.length > 0 && (
                <div className="px-3 small text-muted">
                  Also mapped here
                  {relatedNames.map(name => (
                    <button key={name} className="btn btn-sm btn-link" onClick={() => selectCountry(name)}>
                      {name} ({countryStats.get(name).length})
                    </button>
                  ))}
                </div>
              )}
              {stats && (
                <>
                  <label className="country-search">
                    <Search size={15} aria-hidden="true" />
                    <input type="search" aria-label="Filter works in country" placeholder="Title or author"
                      value={search} onChange={event => setSearch(event.target.value)} />
                  </label>
                  <div className="country-works" key={search} ref={results} tabIndex={0}>
                    <table aria-label={`Works from ${selectedCountry}`}>
                      <thead>
                        <tr>
                          {['title', 'author', 'year'].map(column => (
                            <SortHeader key={column} column={column} label={column[0].toUpperCase() + column.slice(1)}
                              activeColumn={sort.column} direction={sort.direction} onSort={changeSort} />
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {currentBooks.map(book => (
                          <tr key={book.id}>
                            <td>{book.title}</td>
                            <td>{book.author}</td>
                            <td>{book.year}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!currentBooks.length && (
                      <div className="py-2">No matching titles or authors.
                        <button className="btn btn-sm btn-link" onClick={() => setSearch('')}>Clear search</button>
                      </div>
                    )}
                  </div>
                </>
              )}
              {countryTotal > 0 && (
                <div className="country-actions">
                  {stats ? (
                    <>
                      {viewSelection}
                      <button className="btn btn-sm btn-outline-secondary" aria-label="Export matching works" title="Download matching works as CSV in table order"
                        disabled={!currentBooks.length} onClick={() => onExportFilteredCSV(currentBooks, `${selectedCountry}_books.csv`)}>
                        <Download size={15} /> CSV
                      </button>
                    </>
                  ) : (
                    <button className="btn btn-sm canon-add" onClick={() => onOpenSelection({ group: countryGroup, category: 'all' })}>
                      View all in Collection ({countryTotal})
                    </button>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
