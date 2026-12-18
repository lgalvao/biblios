import { collectionCountry, collectionSummary } from '../utils/collection';
import { useState } from 'react';
import WorldMap from './WorldMap';
import { Search, Download } from 'lucide-react';
import { codeToCountries } from './worldMapData';
import { normalizeForSearch } from '../utils/dataUtils';
import CountryFlag from './CountryFlag';

export default function MapView({ books, onToggleRead, onExportFilteredCSV }) {
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [search, setSearch] = useState('');

  const [continent, setContinent] = useState('');
  const [region, setRegion] = useState('');
  const options = (items, key) => [...new Set(items.map(b => b[key]).filter(Boolean))].sort();
  const inContinent = books.filter(b => !continent || b.continent === continent);
  const visible = inContinent.filter(b => !region || b.region === region);
  const countryStats = Map.groupBy(visible, b => collectionCountry(b.country));
  const names = [...countryStats.keys()].filter(Boolean).sort();
  const selectCountry = name => {
    setSelectedCountry(name || null);
    setSearch('');
  };

  const handleCountryClick = (id) => {
    // Resolve ID (could be a code like 'br' or a name)
    let countryName = id;
    if (id && id.length === 2) {
      const names = codeToCountries[id.toLowerCase()];
      if (names) {
        // Try to find a name that matches our dataset exactly first
        const match = names.find(n => countryStats.has(collectionCountry(n)));
        countryName = match || names[0];
      }
    }
    
    if (id === 'gl' || countryName === 'Greenland') {
      countryName = 'Denmark';
    }
    
    countryName = collectionCountry(countryName);
    selectCountry(selectedCountry === countryName ? null : countryName);
  };

  const stats = countryStats.get(selectedCountry);
  const summary = collectionSummary(stats || []);

  const s = normalizeForSearch(search);
  const currentBooks = (stats || []).filter(b =>
    !s || normalizeForSearch(b.title).includes(s) || normalizeForSearch(b.author).includes(s)
  );


  return (
    <div className="animate-fade">
      
      <div className="card shadow-sm border-0 mb-4 p-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="fw-bold mb-0">Atlas</h5>
          <span className="small text-muted">
            {names.length} {names.length === 1 ? 'country' : 'countries'} represented
          </span>
        </div>
        <div className="row g-2 mb-3">
          <div className="col-md-4">
            <select className="form-select form-select-sm" aria-label="Atlas continent" value={continent}
              onChange={e => { setContinent(e.target.value); setRegion(''); selectCountry(''); }}>
              <option value="">All continents</option>
              {options(books, 'continent').map(name => <option key={name}>{name}</option>)}
            </select>
          </div>
          <div className="col-md-4">
            <select className="form-select form-select-sm" aria-label="Atlas region" value={region}
              onChange={e => { setRegion(e.target.value); selectCountry(''); }}>
              <option value="">All regions</option>
              {options(inContinent, 'region').map(name => <option key={name}>{name}</option>)}
            </select>
          </div>
          <div className="col-md-4">
            <select className="form-select form-select-sm" aria-label="Atlas country" value={selectedCountry || ''}
              onChange={e => selectCountry(e.target.value)}>
              <option value="">Choose a country</option>
              {names.map(name => <option key={name}>{name}</option>)}
            </select>
          </div>
        </div>
        <WorldMap
          books={visible}
          selectedCountry={selectedCountry} 
          onCountryClick={handleCountryClick} 
        />
      </div>

      {selectedCountry && (
        <div className="card shadow-sm border-0 animate-fade">
          <div className="card-header bg-white p-3 d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <h5 className="fw-bold mb-0"><CountryFlag countryName={selectedCountry} /> {selectedCountry}</h5>
              {stats ? (
                <p className="small text-muted mb-0">{summary.Works} {summary.Works === 1 ? 'work' : 'works'} · {summary.Authors} {summary.Authors === 1 ? 'author' : 'authors'} · {summary.Languages} {summary.Languages === 1 ? 'language' : 'languages'}</p>
              ) : (
                <p className="small text-muted mb-0">No works for this country in the current selection.</p>
              )}
            </div>
            {stats && (
              <div className="d-flex gap-2 align-items-center">
                <div className="input-group input-group-sm">
                  <span className="input-group-text bg-light border-end-0"><Search size={14}/></span>
                  <input type="text" className="form-control bg-light border-start-0" aria-label="Filter works in country" placeholder="Title or author" value={search} onChange={e => setSearch(e.target.value)} />
                </div>
                <button className="btn btn-sm btn-outline-primary" aria-label="Export matching works" disabled={!currentBooks.length} onClick={() => onExportFilteredCSV(currentBooks, `${selectedCountry}_books.csv`)}>
                  <Download size={14} />
                </button>
              </div>
            )}
          </div>
          {stats && (
            <div className="card-body p-0">
              <div className="list-group list-group-flush">
                {currentBooks.map(b => (
                  <div key={b.id} className="list-group-item d-flex align-items-center gap-3 py-3">
                    <input type="checkbox" className="form-check-input m-0" aria-label={`Mark ${b.title} as read`} checked={b.read} onChange={() => onToggleRead(b.id)} />
                    <div className="flex-grow-1 min-w-0">
                      <div className="text-truncate">{b.title}</div>
                      <div className="small text-muted">{[b.author, b.originalLanguage, b.category].filter(Boolean).join(' · ')}</div>
                    </div>
                    <span className="small text-muted fw-bold">{b.year}</span>
                  </div>
                ))}
                {currentBooks.length === 0 && <div className="p-4 text-center text-muted">No matching titles.</div>}
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  );
}
