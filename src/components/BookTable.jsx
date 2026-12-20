import ReportActions from './ReportActions';
import SortHeader from './SortHeader';
import { matchesOverview } from '../utils/overview';
import { matchesAtlasQuery, indexCollection, searchCollection, collectionOptions, centuryLabel } from '../utils/collectionSearch';
import WorkDetails from './WorkDetails';
import React, { useState, useMemo, useEffect, useLayoutEffect, useImperativeHandle, useRef } from 'react';
import { Search, Edit2, Trash2, ChevronUp, ChevronDown, X, Download, FileText, Copy, CircleHelp } from 'lucide-react';
import { escapeCSVField } from '../utils/catalogCsv';
import { formatMDExport, normalizeForSearch, sortBooks } from '../utils/dataUtils';
import { exportPDFReport } from '../utils/pdfGenerator';
import CountryFlag from './CountryFlag';

function RowFilter({ field, value, onFilter, testId }) {
  if (!value) return '–';
  const label = `Filter current results by ${field}: ${value}`;
  return (
    <button type="button" className={`${field}-link row-filter`} data-testid={testId}
      title={label} aria-label={label}
      onClick={event => {
        event.stopPropagation();
        onFilter(value);
      }}>
      {field === 'country' && <CountryFlag countryName={value} />}
      <span>{value}</span>
    </button>
  );
}

export default function BookTable({
  ref,
  onBack, originName,
  books, 
  onToggleRead, 
  onEditBook, 
  onDeleteBook, 
  search, 
  onSearchChange,
  selectedCountry,
  onCountryFilterChange,
  selectedLanguage,
  onLanguageFilterChange,
  selectedAuthor,
  onAuthorFilterChange,
  selectedCategory = 'all',
  onCategoryFilterChange = () => {},
  onShowToast
}) {
  const [explorationHistory, setExplorationHistory] = useState([]);
  const previousResults = useRef(null);
  const searchInput = useRef(null);
  const workDetails = useRef(null);
  const collection = useRef(null);
  const scrollArea = useRef(null);
  const restorePosition = useRef(null);
  const [filterCentury, setFilterCentury] = useState('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterRead, setFilterRead] = useState('all');
  const [filterContinent, setFilterContinent] = useState('all');
  const [filterRegion, setFilterRegion] = useState('all');
  const [filterTag, setFilterTag] = useState('all');
  const [filterPagesDir, setFilterPagesDir] = useState('all');
  const [filterPagesVal, setFilterPagesVal] = useState('');
  const [filterPagesValMax, setFilterPagesValMax] = useState('');

  const [sortColumn, setSortColumn] = useState('title');
  const [sortDirection, setSortDirection] = useState('asc');
  const [expandedBookId, setExpandedBookId] = useState(null);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [atlasQuery, setAtlasQuery] = useState('');
  const [group, setGroup] = useState(null);
  const selectionReturn = useRef(null);
  const focusSelection = useRef(false);
  const [showExportDropdown, setShowExportDropdown] = useState(false);
  const [searchAllFields, setSearchAllFields] = useState(false);
  const [visibleCount, setVisibleCount] = useState(50);
  const [deletingId, setDeletingId] = useState(null);
  const sentinelRef = useRef(null);
  const dropdownRef = useRef(null);
  const deleteTimeoutRef = useRef(null);

  useEffect(() => {
    return () => {
      if (deleteTimeoutRef.current) clearTimeout(deleteTimeoutRef.current);
    };
  }, []);

  const cancelDelete = () => {
    clearTimeout(deleteTimeoutRef.current);
    setDeletingId(null);
  };

  const handleDeleteClick = (bookId) => {
    if (deletingId === bookId) {
      cancelDelete();
      onDeleteBook(bookId);
    } else {
      clearTimeout(deleteTimeoutRef.current);
      setDeletingId(bookId);
      deleteTimeoutRef.current = setTimeout(() => setDeletingId(null), 3000);
    }
  };

  const handleDeleteKeyDown = (event, bookId) => {
    if (event.repeat && event.key === 'Enter') event.preventDefault();
    if (event.key === 'Escape' && deletingId === bookId) cancelDelete();
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowExportDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSort = (col) => {
    if (sortColumn === col) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(col);
      setSortDirection('asc');
    }
  };

  const index = useMemo(() => indexCollection(books, searchAllFields), [books, searchAllFields]);
  const searchResults = useMemo(() => searchCollection(index, search), [index, search]);
  const filteredBooks = useMemo(() => {
    return searchResults.filter(({ book: b, century }) => {
      if (atlasQuery && !matchesAtlasQuery(b, atlasQuery)) return false;
      if (group && !matchesOverview(b, group)) return false;
      if (selectedCategory !== 'all' && b.category !== selectedCategory) return false;
      if (filterCentury !== 'all' && century !== Number(filterCentury)) return false;
      const matchesRead = filterRead === 'all' || (filterRead === 'read' && b.read) ||
        (filterRead === 'unread' && !b.read) ||
        (filterRead === 'progress' && !b.read && b.startedOn);
      const matchesContinent = filterContinent === 'all' || b.continent === filterContinent;
      const matchesRegion = filterRegion === 'all' || b.region === filterRegion;
      const matchesTag = filterTag === 'all' || (b.tags && b.tags.includes(filterTag));
      const matchesFilterCountry = !selectedCountry || b.country.toLowerCase() === selectedCountry.toLowerCase();
      const matchesFilterLang = !selectedLanguage || (b.originalLanguage && b.originalLanguage.toLowerCase() === selectedLanguage.toLowerCase());
      const matchesFilterAuthor = !selectedAuthor || (b.author && b.author.toLowerCase() === selectedAuthor.toLowerCase());

      let matchesPages = true;
      if (filterPagesDir === 'under' && filterPagesVal) {
        const threshold = parseInt(filterPagesVal, 10);
        matchesPages = b.pages !== '' && b.pages !== null && b.pages !== undefined && b.pages < threshold;
      } else if (filterPagesDir === 'over' && filterPagesVal) {
        const threshold = parseInt(filterPagesVal, 10);
        matchesPages = b.pages !== '' && b.pages !== null && b.pages !== undefined && b.pages > threshold;
      } else if (filterPagesDir === 'between') {
        const minVal = filterPagesVal ? parseInt(filterPagesVal, 10) : null;
        const maxVal = filterPagesValMax ? parseInt(filterPagesValMax, 10) : null;
        const pages = (b.pages !== '' && b.pages !== null && b.pages !== undefined) ? parseInt(b.pages, 10) : null;
        
        if (pages === null) {
          matchesPages = false;
        } else {
          if (minVal !== null && pages < minVal) matchesPages = false;
          if (maxVal !== null && pages > maxVal) matchesPages = false;
        }
      }

      return matchesRead && matchesContinent && matchesRegion && matchesTag && matchesFilterCountry && matchesFilterLang && matchesFilterAuthor && matchesPages;
    }).map(item => item.book);
  }, [searchResults, atlasQuery, group, selectedCategory, filterCentury, filterRead, filterContinent, filterRegion, filterTag, selectedCountry, selectedLanguage, selectedAuthor, filterPagesDir, filterPagesVal, filterPagesValMax]);

  const exportCSV = () => {
    const headers = ['Title', 'Author', 'Pages', 'Country'];
    const csvRows = [headers.join(',')];
    
    filteredBooks.forEach(b => {
      const row = [
        escapeCSVField(b.title),
        escapeCSVField(b.author),
        escapeCSVField(b.pages),
        escapeCSVField(b.country)
      ];
      csvRows.push(row.join(','));
    });

    const csvString = csvRows.join('\r\n');
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'library_filtered.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setShowExportDropdown(false);
  };

  const exportMD = () => {
    const mdString = formatMDExport(filteredBooks);
    const blob = new Blob([mdString], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'library_filtered.md');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setShowExportDropdown(false);
  };

  const copyMDToClipboard = () => {
    const mdString = formatMDExport(filteredBooks);
    
    const showSuccess = () => {
      if (onShowToast) {
        onShowToast("Markdown copied to clipboard!", "success");
      }
    };
    
    const showFailure = (err) => {
      console.error('Failed to copy Markdown: ', err);
      if (onShowToast) {
        onShowToast("Failed to copy Markdown.", "danger");
      }
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(mdString)
        .then(showSuccess)
        .catch(showFailure);
    } else {
      // Fallback method for insecure contexts
      try {
        const textArea = document.createElement("textarea");
        textArea.value = mdString;
        textArea.style.top = "0";
        textArea.style.left = "0";
        textArea.style.position = "fixed";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        const successful = document.execCommand('copy');
        document.body.removeChild(textArea);
        if (successful) {
          showSuccess();
        } else {
          showFailure("execCommand returned false");
        }
      } catch (err) {
        showFailure(err);
      }
    }
    setShowExportDropdown(false);
  };

  const exportPDF = () => {
    exportPDFReport(filteredBooks);
    setShowExportDropdown(false);
  };

  const sortedBooks = useMemo(() => {
    return sortBooks(filteredBooks, sortColumn, sortDirection);
  }, [filteredBooks, sortColumn, sortDirection]);

  const visibleBooks = sortedBooks.slice(0, visibleCount);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && visibleCount < sortedBooks.length) {
        setVisibleCount(prev => prev + 50);
      }
    });
    if (sentinelRef.current) observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [sortedBooks.length, visibleCount]);

  const { authors, countries, continents, regions, languages, tags, centuries } = useMemo(() => collectionOptions(books), [books]);

  const [searchHelpOpen, setSearchHelpOpen] = useState(false);
  const [authorQuery, setAuthorQuery] = useState('');
  const filtersButton = useRef(null);
  const authorMatches = useMemo(() => {
    const query = normalizeForSearch(authorQuery.trim());
    return authors.filter(author => author === selectedAuthor || normalizeForSearch(author).includes(query));
  }, [authorQuery, authors, selectedAuthor]);

  const toggleFilters = () => {
    if (filtersOpen) setAuthorQuery('');
    setFiltersOpen(!filtersOpen);
  };

  const clearPages = () => {
    setFilterPagesDir('all');
    setFilterPagesVal('');
    setFilterPagesValMax('');
  };
  const clearFilters = () => {
    setGroup(null);
    setAtlasQuery('');
    onCountryFilterChange('');
    onLanguageFilterChange('');
    onAuthorFilterChange('');
    onCategoryFilterChange('all');
    setFilterRead('all');
    setFilterCentury('all');
    setFilterContinent('all');
    setFilterRegion('all');
    setFilterTag('all');
    clearPages();
  };
  useImperativeHandle(ref, () => ({
    collapseDetails: () => setExpandedBookId(null),
    openSelection({ group, continent, region, query, category = selectedCategory }) {
      clearFilters();
      onSearchChange('');
      onCategoryFilterChange(group?.field === 'category' ? group.label : category);
      if (group && group.field !== 'category') setGroup(group);
      if (continent) setFilterContinent(continent);
      if (region) setFilterRegion(region);
      if (query) setAtlasQuery(query);
      setExplorationHistory([]);
      setExpandedBookId(null);
      setFiltersOpen(false);
      setSearchAllFields(false);
      setShowExportDropdown(false);
      setDeletingId(null);
      setVisibleCount(50);
      focusSelection.current = true;
    }
  }));

  useLayoutEffect(() => {
    if (!focusSelection.current) return;
    focusSelection.current = false;
    scrollArea.current.scrollTop = 0;
    selectionReturn.current?.focus({ preventScroll: true });
    collection.current.scrollTop = 0;
  });

  const chips = [
    atlasQuery && ['Title or author', atlasQuery, () => setAtlasQuery('')],
    group && [group.field[0].toUpperCase() + group.field.slice(1), group.label, () => setGroup(null)],
    onBack && selectedCategory !== 'all' && ['Category', selectedCategory, () => onCategoryFilterChange('all')],
    selectedCountry && ['Country', selectedCountry, () => onCountryFilterChange('')],
    selectedAuthor && ['Author', selectedAuthor, () => onAuthorFilterChange('')],
    selectedLanguage && ['Language', selectedLanguage, () => onLanguageFilterChange('')],
    filterCentury !== 'all' && ['Period', centuryLabel(Number(filterCentury)), () => setFilterCentury('all')],
    filterRead !== 'all' && ['Reading', filterRead === 'progress' ? 'In progress' : filterRead, () => setFilterRead('all')],
    filterContinent !== 'all' && ['Continent', filterContinent, () => setFilterContinent('all')],
    filterRegion !== 'all' && ['Region', filterRegion, () => setFilterRegion('all')],
    filterTag !== 'all' && ['Tag', filterTag, () => setFilterTag('all')],
    filterPagesDir !== 'all' && ['Pages', filterPagesDir === 'between'
      ? (filterPagesVal || '0') + ' – ' + (filterPagesValMax || '∞')
      : (filterPagesDir === 'under' ? '< ' : '> ') + (filterPagesVal || '…'), clearPages]
  ].filter(Boolean);
  const hasFilters = chips.length > 0 || selectedCategory !== 'all';

  useLayoutEffect(() => {
    const position = restorePosition.current;
    if (!position) return;
    restorePosition.current = null;

    const trigger = position.action
      ? workDetails.current?.querySelector(`[data-explore="${position.action}"]`)
      : previousResults.current;
    (trigger ?? searchInput.current)?.focus({ preventScroll: true });
    collection.current.scrollTop = position.card;
    scrollArea.current.scrollTop = position.table;
    if (window.scrollY !== position.page) {
      window.scrollTo({ top: position.page, behavior: 'instant' });
    }
  }, [explorationHistory]);

  const returnToList = () => {
    const view = explorationHistory.at(-1);
    setAtlasQuery(view.atlasQuery);
    setGroup(view.group);
    onSearchChange(view.search);
    onCountryFilterChange(view.selectedCountry);
    onLanguageFilterChange(view.selectedLanguage);
    onAuthorFilterChange(view.selectedAuthor);
    onCategoryFilterChange(view.selectedCategory);
    setFilterRead(view.filterRead);
    setFilterCentury(view.filterCentury);
    setFilterContinent(view.filterContinent);
    setFilterRegion(view.filterRegion);
    setFilterTag(view.filterTag);
    setFilterPagesDir(view.filterPagesDir);
    setFilterPagesVal(view.filterPagesVal);
    setFilterPagesValMax(view.filterPagesValMax);
    setSearchAllFields(view.searchAllFields);
    setFiltersOpen(view.filtersOpen);
    setSortColumn(view.sortColumn);
    setSortDirection(view.sortDirection);
    setExpandedBookId(view.expandedBookId);
    setDescriptionExpanded(view.descriptionExpanded);
    setAuthorQuery(view.authorQuery);
    setVisibleCount(view.visibleCount);
    restorePosition.current = view.position;
    setExplorationHistory(history => history.slice(0, -1));
  };

  const explore = (action, setter, value) => {
    const view = {
      atlasQuery, group, search, selectedCountry, selectedLanguage, selectedAuthor, selectedCategory,
      filterRead, filterCentury, filterContinent, filterRegion, filterTag,
      filterPagesDir, filterPagesVal, filterPagesValMax, searchAllFields,
      sortColumn, sortDirection, filtersOpen, expandedBookId, descriptionExpanded, authorQuery, visibleCount,
      position: {
        action, card: collection.current.scrollTop, table: scrollArea.current.scrollTop,
        page: window.scrollY
      }
    };
    setExplorationHistory(history => [...history, view]);
    restorePosition.current = { card: 0, table: 0, page: 0 };
    clearFilters();
    onSearchChange('');
    setter(value);
    setExpandedBookId(null);
  };

  const sortHeader = (column, label, visibility) => (
    <SortHeader column={column} label={label} className={visibility}
      activeColumn={sortColumn} direction={sortDirection} onSort={handleSort} />
  );

  return (
    <div ref={collection} className="collection-card card shadow-sm border-0 rounded-3">
      
      {/* Controls */}
      <div className="card-header bg-white border-bottom p-3 library-controls">
        {/* Row 1: Search and Actions */}
        <div className="library-toolbar">
          {/* Search and switch group */}
          <div className="library-search">
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-light border-end-0 text-muted">
                <Search size={14} />
              </span>
              <input
                ref={searchInput}
                type="text" 
                className="form-control border-start-0 bg-light" 
                aria-label="Search collection" placeholder="Search collection..."
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
              />
              {search && (
                <button aria-label="Clear search" className="btn btn-outline-secondary border-start-0 bg-light" onClick={() => onSearchChange('')}>
                  <X size={14} />
                </button>
              )}
            </div>
            <div className="form-check form-switch m-0 d-flex align-items-center gap-1.5">
              <input 
                className="form-check-input cursor-pointer" 
                type="checkbox" 
                role="switch" 
                id="searchAllFieldsSwitch"
                checked={searchAllFields}
                onChange={(e) => setSearchAllFields(e.target.checked)}
                style={{ width: '1.6em', height: '0.8em', marginTop: 0 }}
              />
              <label 
                className="form-check-label small text-muted cursor-pointer user-select-none" 
                htmlFor="searchAllFieldsSwitch"
                style={{ fontSize: '0.75rem', fontWeight: 500 }}
              >
                Include more fields
              </label>
            </div>
            <button type="button" className="btn btn-sm btn-outline-secondary border-0 flex-shrink-0"
              aria-label="Search help" aria-expanded={searchHelpOpen} aria-controls="collection-search-help"
              onClick={() => setSearchHelpOpen(!searchHelpOpen)}>
              <CircleHelp size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="library-tools">
            <button className="btn btn-sm btn-outline-secondary" aria-expanded={filtersOpen}
              ref={filtersButton} aria-controls="library-filters" onClick={toggleFilters}>
              Filters {filtersOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            <div className="position-relative" ref={dropdownRef} onKeyDown={event => {
              if (event.key === 'Escape' && showExportDropdown) {
                setShowExportDropdown(false);
                dropdownRef.current.querySelector('button').focus();
              }
            }}>
              <button 
                className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5"
                onClick={() => setShowExportDropdown(!showExportDropdown)}
                disabled={!filteredBooks.length} aria-expanded={showExportDropdown} title="Export"
              >
                <Download size={14} />
                <span>Export</span>
              </button>
              {showExportDropdown && (
                <ul className="dropdown-menu show position-absolute library-export mt-1 shadow-sm" style={{ zIndex: 1000, minWidth: '120px' }}>
                  <li className="dropdown-header">List of works</li>
                  <li>
                    <button className="dropdown-item d-flex align-items-center gap-2" onClick={exportCSV}>
                      <FileText size={14} className="text-secondary" />
                      <span>CSV</span> <small className="text-muted">4 columns</small>
                    </button>
                  </li>
                  <li>
                    <button className="dropdown-item d-flex align-items-center gap-2" onClick={exportMD}>
                      <FileText size={14} className="text-secondary" />
                      <span>MD (Download)</span>
                    </button>
                  </li>
                  <li>
                    <button className="dropdown-item d-flex align-items-center gap-2" onClick={copyMDToClipboard}>
                      <Copy size={14} className="text-secondary" />
                      <span>Copy MD</span>
                    </button>
                  </li>
                  <li>
                    <button className="dropdown-item d-flex align-items-center gap-2" onClick={exportPDF}>
                      <FileText size={14} className="text-secondary" />
                      <span>PDF</span>
                    </button>
                  </li>
                  <li><hr className="dropdown-divider" /></li>
                  <ReportActions books={filteredBooks} onShowToast={onShowToast}
                    scope={selectedCategory === 'all' ? 'Current results' : selectedCategory + ' results'}
                    close={() => setShowExportDropdown(false)} />
                </ul>
              )}
            </div>
            <span role="status" className="text-muted text-nowrap" style={{ fontSize: '0.75rem', fontWeight: 600 }}>
              {filteredBooks.length} {filteredBooks.length === 1 ? 'work' : 'works'}
            </span>
          </div>
        </div>

        <div id="collection-search-help" className="small text-body-secondary mt-2" hidden={!searchHelpOpen}>
          <p className="mb-1">Search covers title, author, country, original language, category and tags.
            Turn on <strong>Include more fields</strong> to also search description, publication year, continent, region and pages.</p>
          <p className="mb-1">Combine words across fields or put a phrase in quotation marks.</p>
          <p className="mb-0">Select a value in a row to filter current results. Open a work to explore the full collection.</p>
        </div>

        <div id="library-filters" hidden={!filtersOpen}>
          <div className="row g-2 mt-2">
            <div className="col-12 col-md-6 col-lg-4">
              <div className="input-group input-group-sm">
              <input type="search" className="form-control" aria-label="Find an author"
                placeholder="Find an author" value={authorQuery} onChange={e => setAuthorQuery(e.target.value)} />
              <select className="form-select" aria-label="Author" value={selectedAuthor || ''}
                onChange={e => onAuthorFilterChange(e.target.value)}>
                <option value="">All authors</option>
                {filtersOpen && authorMatches.map(author => <option key={author}>{author}</option>)}
                {!authorMatches.length && <option disabled>No matching authors</option>}
              </select>
              </div>
            </div>
            <div className="col-6 col-md-3 col-lg-2">
              <select className="form-select form-select-sm" aria-label="Country" value={selectedCountry || ''}
                onChange={e => onCountryFilterChange(e.target.value)}>
                <option value="">All countries</option>
                {countries.map(country => <option key={country}>{country}</option>)}
              </select>
            </div>
            <div className="col-6 col-md-3 col-lg-2">
              <select className="form-select form-select-sm" aria-label="Century" value={filterCentury}
                onChange={e => setFilterCentury(e.target.value)}>
                <option value="all">All centuries</option>
                {centuries.map(n => <option key={n} value={n}>{centuryLabel(n)}</option>)}
              </select>
            </div>
            {/* Language Select */}
            <div className="col-6 col-md-3 col-lg-2">
              <select
                className="form-select form-select-sm bg-light"
                aria-label="Language" value={selectedLanguage || 'all'}
                onChange={(e) => onLanguageFilterChange(e.target.value === 'all' ? '' : e.target.value)}
              >
                <option value="all">All Languages</option>
                {languages.map(l => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>

          </div>
          <details className="mt-2">
            <summary className="small text-body-secondary">More filters</summary>
            <div className="row g-2 mt-0">
            {/* Continent Select */}
            <div className="col-6 col-md-3 col-lg-2">
              <select className="form-select form-select-sm bg-light" aria-label="Continent" value={filterContinent} onChange={(e) => setFilterContinent(e.target.value)}>
                <option value="all">All Continents</option>
                {continents.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            {/* Region Select */}
            <div className="col-6 col-md-3 col-lg-2">
              <select className="form-select form-select-sm bg-light" aria-label="Region" value={filterRegion} onChange={(e) => setFilterRegion(e.target.value)}>
                <option value="all">All Regions</option>
                {regions.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>

            <div className="col-6 col-md-3 col-lg-2">
              <select className="form-select form-select-sm bg-light" aria-label="Reading status"
                value={filterRead} onChange={e => setFilterRead(e.target.value)}>
                <option value="all">Reading status</option>
                <option value="unread">Unread</option>
                <option value="progress">In progress</option>
                <option value="read">Read</option>
              </select>
            </div>
            {tags.length > 0 && <div className="col-6 col-md-3 col-lg-2">
              <select className="form-select form-select-sm bg-light" aria-label="Tag" value={filterTag} onChange={(e) => setFilterTag(e.target.value)}>
                <option value="all">All Tags</option>
                {tags.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>}

            {/* Pages Range Filter */}
            <div className="col-12 col-md-6 col-lg-6">
              <div className="input-group input-group-sm">
                <select className="form-select form-select-sm bg-light border-end-0" aria-label="Page range" value={filterPagesDir} onChange={(e) => setFilterPagesDir(e.target.value)}>
                  <option value="all">Any Pages</option>
                  <option value="under">Shorter than</option>
                  <option value="over">Longer than</option>
                  <option value="between">Between</option>
                </select>
                {filterPagesDir === 'between' ? (
                  <>
                    <input
                      type="number"
                      className="form-control form-control-sm bg-light"
                      aria-label="Minimum pages" placeholder="Min"
                      style={{ maxWidth: '60px' }}
                      value={filterPagesVal}
                      onChange={(e) => setFilterPagesVal(e.target.value)}
                    />
                    <input
                      type="number"
                      className="form-control form-control-sm bg-light border-start-0"
                      aria-label="Maximum pages" placeholder="Max"
                      style={{ maxWidth: '60px' }}
                      value={filterPagesValMax}
                      onChange={(e) => setFilterPagesValMax(e.target.value)}
                    />
                  </>
                ) : (
                  filterPagesDir !== 'all' && (
                    <input
                      type="number"
                      className="form-control form-control-sm bg-light"
                      aria-label="Pages" placeholder="Pages"
                      style={{ maxWidth: '75px' }}
                      value={filterPagesVal}
                      onChange={(e) => setFilterPagesVal(e.target.value)}
                    />
                  )
                )}
              </div>
            </div>
            </div>
          </details>
          <button className="btn btn-sm btn-outline-secondary d-md-none mt-2" onClick={() => {
            toggleFilters();
            filtersButton.current?.focus();
          }}>Show {filteredBooks.length} {filteredBooks.length === 1 ? 'work' : 'works'}</button>
        </div>

        {/* Mobile-only Sort Bar */}
        <div className="d-flex d-md-none align-items-center gap-2 mt-3 pt-2 border-top">
          <span className="small text-muted fw-bold text-uppercase" style={{ fontSize: '0.65rem', letterSpacing: '0.05em' }}>Sort:</span>
          <select 
            className="form-select form-select-sm bg-light py-1" 
            style={{ fontSize: '0.75rem', width: 'auto', border: '1px solid var(--bs-border-color)' }}
            aria-label="Sort by" value={sortColumn}
            onChange={(e) => setSortColumn(e.target.value)}
          >
            <option value="title">Title</option>
            <option value="author">Author</option>
            <option value="year">Year</option>
            <option value="country">Country</option>
            <option value="originalLanguage">Language</option>
            <option value="category">Category</option>
            <option value="pages">Pages</option>
            <option value="region">Region</option>
          </select>
          <button 
            className="btn btn-sm btn-outline-secondary py-1 px-2 d-flex align-items-center gap-1"
            style={{ fontSize: '0.7rem' }}
            aria-label={sortDirection === 'asc' ? 'Sort descending' : 'Sort ascending'}
            onClick={() => setSortDirection(dir => dir === 'asc' ? 'desc' : 'asc')}
          >
            {sortDirection === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            <span className="text-uppercase" style={{ fontSize: '0.6rem', fontWeight: 600 }}>
              {sortDirection}
            </span>
          </button>
        </div>

        {(chips.length > 0 || explorationHistory.length > 0 || onBack) && (
          <div className="filter-chips">
            {onBack && <button ref={selectionReturn} className="return-selection" onClick={onBack}>← Back to {originName}</button>}
            {explorationHistory.length > 0 && <button ref={previousResults} className="return-selection" onClick={returnToList}>← Back to previous results</button>}
            {chips.map(([name, value, remove], index) => (
              <button key={name + index} onClick={remove} aria-label={`Remove ${name} filter: ${value}`}>
                {name}: {value} <X size={13} aria-hidden="true" />
              </button>
            ))}
            {hasFilters && <button onClick={clearFilters}>Clear filters</button>}
          </div>
        )}
      </div>

      {/* Table */}
      <div ref={scrollArea} className="table-responsive">
        <table className="collection-table table table-hover align-middle mb-0" style={{ fontSize: '0.85rem' }}>
          <thead className="table-light sticky-top" style={{ zIndex: 10 }}>
            <tr>
              <th scope="col" className="ps-3" aria-label="Read" />
              {sortHeader('title', 'Title')}
              {sortHeader('author', 'Author', 'd-none d-md-table-cell')}
              {sortHeader('year', 'Year', 'd-none d-md-table-cell')}
              {sortHeader('country', 'Country', 'd-none d-md-table-cell')}
              {sortHeader('originalLanguage', 'Language', 'd-none d-md-table-cell')}
              {sortHeader('category', 'Cat.', 'd-none d-md-table-cell')}
              {sortHeader('pages', 'Pages', 'd-none d-md-table-cell')}
              <th scope="col" className="text-end pe-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {!filteredBooks.length && (
              <tr>
                <td colSpan={9} className="empty-collection-search">
                  <h3>{search.trim() ? `No results for “${search.trim()}”` : 'No works match these filters'}</h3>
                  {hasFilters && searchResults.length ? (
                    <>
                      <p>{searchResults.length} {searchResults.length === 1 ? 'work matches' : 'works match'} outside the current filters.</p>
                      <button className="btn canon-add" onClick={clearFilters}>Show matches across the collection</button>
                    </>
                  ) : (
                    <>
                      <p>Try fewer words, a different spelling or another title.</p>
                      <button className="btn canon-add" onClick={() => onSearchChange('')}>Clear query</button>
                      {!searchAllFields && <button className="btn btn-sm btn-outline-secondary ms-2" onClick={() => setSearchAllFields(true)}>Include more fields</button>}
                    </>
                  )}
                </td>
              </tr>
            )}
            {visibleBooks.map(b => (
              <React.Fragment key={b.id}>
                <tr 
                  className={expandedBookId === b.id ? 'table-active' : ''}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setExpandedBookId(expandedBookId === b.id ? null : b.id);
                    setDescriptionExpanded(false);
                  }}
                >
                  <td className="ps-3" onClick={(e) => e.stopPropagation()} style={{ cursor: 'default' }}>
                    <input 
                      type="checkbox" 
                      className="form-check-input cursor-pointer" 
                      aria-label={`Mark ${b.title} as read`} checked={b.read}
                      onChange={() => onToggleRead(b.id)} 
                    />
                  </td>
                  <td>
                    <div className="d-block">
                      <button className="book-details-toggle" aria-expanded={expandedBookId === b.id}>
                        <span>{b.title}</span>{expandedBookId === b.id ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>
                      {b.startedOn && !b.read && <span className="badge text-bg-info ms-2">In progress</span>}
                    </div>
                    {b.tags && b.tags.length > 0 && (
                      <div className="d-flex flex-wrap align-items-center gap-1 mt-1" onClick={(e) => e.stopPropagation()}>
                        {b.tags.map(t => (
                          <span 
                            key={t} 
                            className="badge bg-secondary-subtle text-secondary-emphasis border py-0.5 px-2 rounded-pill cursor-pointer" 
                            style={{ fontSize: '0.65rem', fontWeight: 500 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSearchChange(t);
                            }}
                            title={`Search for ${t}`}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mobile-work-meta d-md-none" onClick={event => event.stopPropagation()}>
                      <div className="mobile-work-facts">
                        {b.author && <RowFilter field="author" value={b.author} onFilter={onAuthorFilterChange} />}
                        {b.year && <span>{b.year}</span>}
                        {b.pages > 0 && <span>{b.pages} pages</span>}
                        {b.category && <span>{b.category}</span>}
                      </div>
                      {b.country && <RowFilter field="country" value={b.country} onFilter={onCountryFilterChange} />}
                    </div>
                  </td>
                  <td className="d-none d-md-table-cell text-muted">
                    <RowFilter field="author" value={b.author} onFilter={onAuthorFilterChange} testId={`author-link-${b.id}`} />
                  </td>
                  <td className="d-none d-md-table-cell">{b.year}</td>
                  <td className="d-none d-md-table-cell">
                    <RowFilter field="country" value={b.country} onFilter={onCountryFilterChange} testId={`country-link-${b.id}`} />
                  </td>
                  <td className="d-none d-md-table-cell text-muted">
                    <RowFilter field="language" value={b.originalLanguage} onFilter={onLanguageFilterChange} testId={`language-link-${b.id}`} />
                  </td>
                  <td className="d-none d-md-table-cell text-muted">
                    <RowFilter field="category" value={b.category} onFilter={onCategoryFilterChange} />
                  </td>
                  <td className="d-none d-md-table-cell text-muted">{b.pages}</td>
                  <td className="text-end pe-3" onClick={(e) => e.stopPropagation()}>
                    <div className="work-row-actions">
                      <button type="button" className="work-row-action work-row-edit"
                        onClick={() => onEditBook(b)}
                        aria-label={`Edit ${b.title}`} title="Edit">
                        <Edit2 size={16} aria-hidden="true" />
                      </button>
                      <button type="button" className="work-row-action work-row-delete"
                        data-confirming={deletingId === b.id}
                        onClick={() => handleDeleteClick(b.id)}
                        onKeyDown={event => handleDeleteKeyDown(event, b.id)}
                        onBlur={deletingId === b.id ? cancelDelete : undefined}
                        aria-label={`${deletingId === b.id ? 'Confirm deletion of' : 'Delete'} ${b.title}`}
                        title={deletingId === b.id ? 'Confirm delete' : 'Delete'}>
                        {deletingId === b.id ? 'Sure?' : <Trash2 size={16} aria-hidden="true" />}
                      </button>
                    </div>
                  </td>
                </tr>
                 {expandedBookId === b.id && (
                  <tr key={`${b.id}-expanded`} className="animate-fade">
                    <td colSpan={9} className="p-0 border-0">
                      <WorkDetails ref={workDetails} book={b}
                        descriptionExpanded={descriptionExpanded}
                        onToggleDescription={() => setDescriptionExpanded(expanded => !expanded)}
                        onAuthor={value => explore('author', onAuthorFilterChange, value)}
                        onCountry={value => explore('country', onCountryFilterChange, value)}
                        onLanguage={value => explore('language', onLanguageFilterChange, value)}
                        onCentury={value => explore('century', setFilterCentury, String(value))} />
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
             <tr ref={sentinelRef}>
              <td colSpan={9} className="text-center p-2 text-muted small border-0">
                {visibleCount < sortedBooks.length ? 'Loading more...' : ''}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
