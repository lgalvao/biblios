import { findDuplicates, confirmDuplicates } from './utils/duplicates';
import { importCatalog, exportCatalog } from './utils/catalogCsv';
import { useState, useEffect, useLayoutEffect, useRef, useMemo, lazy, Suspense } from 'react';
import { useLibrary } from './useLibrary';
const Dashboard = lazy(() => import('./components/Dashboard'));
const BookTable = lazy(() => import('./components/BookTable'));
const BookModal = lazy(() => import('./components/BookModal'));
const MapView = lazy(() => import('./components/MapView'));
const MappingsEditor = lazy(() => import('./components/MappingsEditor'));
const StatsReportModal = lazy(() => import('./components/StatsReportModal'));
import './App.css';

import { Plus, BookOpen } from 'lucide-react';
import CatalogTools from './components/CatalogTools';
import { collectionSummary } from './utils/collection';

function App() {
  const { books, syncStatus, save, saveMappings } = useLibrary();

  const summary = useMemo(() => collectionSummary(books), [books]);
  const uniqueAuthors = useMemo(() => {
    return [...new Set(books.map(b => b.author))]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }, [books]);

  const uniqueLanguages = useMemo(() => {
    return [...new Set(books.map(b => b.originalLanguage))]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }, [books]);

  const uniqueTags = useMemo(() => {
    return [...new Set(books.flatMap(b => b.tags || []))]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }, [books]);

  const collectionRef = useRef(null);
  const [activeTab, setActiveTab] = useState('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('');
  const [selectedAuthor, setSelectedAuthor] = useState('');
  const [category, setSelectedCategory] = useState('all');

  const uniqueCategories = useMemo(() => {
    return [...new Set(books.map(b => b.category).filter(Boolean))].sort();
  }, [books]);

  const selectedCategory = uniqueCategories.includes(category) ? category : 'all';
  const filteredBooks = useMemo(() => {
    if (selectedCategory === 'all') return books;
    return books.filter(b => b.category === selectedCategory);
  }, [books, selectedCategory]);

  const [origin, setOrigin] = useState(null);
  const atlasCategory = origin?.tab === 'map' ? origin.category : selectedCategory;
  const atlasBooks = useMemo(() => atlasCategory === 'all' ? books :
    books.filter(book => book.category === atlasCategory), [books, atlasCategory]);
  const returnPosition = useRef(null);

  function openSelection(selection) {
    setOrigin({ tab: activeTab, category: selectedCategory, top: window.scrollY, trigger: document.activeElement });
    collectionRef.current.openSelection(selection);
    setActiveTab('list');
  }

  function backToOrigin() {
    returnPosition.current = origin;
    setSelectedCategory(origin.category);
    setOrigin(null);
    setActiveTab(origin.tab);
  }

  useLayoutEffect(() => {
    const position = returnPosition.current;
    if (position) {
      position.trigger?.focus({ preventScroll: true });
      document.documentElement.scrollTop = position.top;
      returnPosition.current = null;
    }
  }, [activeTab]);

  const [isStatsModalOpen, setIsStatsModalOpen] = useState(false);
  const [statsBooksList, setStatsBooksList] = useState([]);

  const handleOpenStatsModal = (booksToReport) => {
    setStatsBooksList(booksToReport || filteredBooks);
    setIsStatsModalOpen(true);
  };


  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('books_library_theme') || 'dark';
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimeoutRef = useRef(null);
  const [lastDeletedBook, setLastDeletedBook] = useState(null);

  // Custom Toast helper
  const showToast = (message, type = 'success') => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToast({ message, type });
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  // Sync theme to root element using Bootstrap 5.3+ standard attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme);
    localStorage.setItem('books_library_theme', theme);
  }, [theme]);

  const handleToggleRead = async (id) => {
    const book = books.find(b => b.id === id);
    if (!book) return;
    if (book.finishedOn && !window.confirm('Mark as unread and clear the finish date?')) return;
    const updated = { ...book, read: !book.read };
    delete updated.finishedOn;
    if (await save('edit', [updated])) {
      showToast(`"${book.title}" marked as ${book.read ? 'unread' : 'read'}.`);
    }
  };

  const handleSaveBook = async (data) => {
    if (data.id) {
      if (!await save('edit', [data])) return;
      showToast(`Updated "${data.title}".`);
    } else {
      const maxId = books.reduce((max, b) => Math.max(max, b.id), lastDeletedBook?.id ?? 0);
      const added = (Array.isArray(data) ? data : [data]).map((b, i) => ({ ...b, id: maxId + i + 1 }));
      if (!await save('add', added)) return;
      showToast(added.length === 1 ? `Added "${added[0].title}".` : `Added ${added.length} books.`);
    }
    setIsModalOpen(false);
    setEditingBook(null);
  };

  const handleDeleteBook = async (id) => {
    const book = books.find(b => b.id === id);
    if (book && await save('delete', [{ id }])) {
      setLastDeletedBook(book);
      showToast(`Deleted "${book.title}".`, 'danger');
    }
  };

  const handleUndoDelete = async () => {
    if (lastDeletedBook && await save('add', [lastDeletedBook])) {
      setLastDeletedBook(null);
      showToast(`Restored "${lastDeletedBook.title}".`);
    }
  };

  // 4. Export CSV Utility
  const handleExportCSV = (bookList = books, filename = 'data.csv') => {
    const csvString = exportCatalog(bookList);
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvString], { type: 'text/csv;charset=utf-8;' });
    
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // 5. Import CSV Utility
  const handleImportCSV = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target.result;
      try {
        const parsedBooks = importCatalog(text);
        if (!confirmDuplicates(findDuplicates(parsedBooks))) return;
        if (!window.confirm(`Replace all ${books.length} books with ${parsedBooks.length} imported books? A backup will be created first.`)) return;
        if (!await save('replace', parsedBooks)) return;
        setLastDeletedBook(null);
        showToast(`Loaded ${parsedBooks.length} books.`, 'success');

      } catch (error) {
        showToast(error.message, 'danger');
      }
    };
    e.target.value = null;
    reader.onerror = () => showToast('Could not read CSV file.', 'danger');
    reader.readAsText(file);
  };

  if (syncStatus === 'loading') return <p role="status" className="p-4">Loading collection…</p>;
  const saveError = syncStatus === 'conflict'
    ? 'Another tab changed the collection. Your change was not saved.'
    : syncStatus === 'error' ? 'Could not confirm the database operation. Reload to verify the collection.' : '';
  if (saveError && !isModalOpen) {
    return <div role="alert" className="alert alert-danger m-4">
      {saveError}
      <button className="btn btn-outline-danger ms-3" onClick={() => window.location.reload()}>Reload</button>
    </div>;
  }

  return (
    <div aria-busy={syncStatus === 'saving'} className={`app-container container-fluid px-md-4 py-2 py-md-3 ${activeTab === 'map' ? 'atlas-page' : ''}`} inert={syncStatus === 'saving'}>
      {syncStatus === 'saving' && <span role="status" className="position-fixed bottom-0 end-0 p-2 bg-body">Saving…</span>}
      <header className="canon-header">
        <div className="canon-brand">
          <BookOpen size={32} strokeWidth={1.4} />
          <div><h1>Biblios</h1><p>World Literary Canon</p></div>
        </div>
        <dl className="canon-metrics" aria-label="Full collection">
          {Object.entries(summary).map(([label, count]) => (
            <div key={label}><dt>{label}</dt><dd>{count.toLocaleString('en-US')}</dd></div>
          ))}
        </dl>
        <div className="d-flex align-items-center gap-2">
          <button className="btn canon-add" onClick={() => { setEditingBook(null); setIsModalOpen(true); }}>
            <Plus size={16}/> Add work
          </button>
          <CatalogTools theme={theme} toggleTheme={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
            onImport={handleImportCSV} onExport={() => handleExportCSV(books, 'biblios_catalog.csv')}
            onMappings={() => setActiveTab('mappings')}/>
        </div>
      </header>
      <nav className="canon-nav" aria-label="Main">
        <div className="canon-tabs">
          {Object.entries({list: 'Collection', dashboard: 'Overview', map: 'Atlas'}).map(([tab, label]) => (
            <button key={tab} aria-current={activeTab === tab ? 'page' : undefined}
              onClick={() => {
                if (tab === origin?.tab) return backToOrigin();
                if (tab === 'list') collectionRef.current?.collapseDetails();
                setActiveTab(tab);
              }}>{label}</button>
          ))}
        </div>
        {activeTab === 'mappings' ? <strong>Settings · Atlas Editor</strong> : (
        <div className="d-flex align-items-center gap-2 px-2">
          <label htmlFor="global-category-filter" className="small fw-bold text-muted text-uppercase mb-0 text-nowrap" style={{ fontSize: '0.75rem', letterSpacing: '0.05em' }}>
            Category:
          </label>
          <select 
            id="global-category-filter"
            className="form-select form-select-sm bg-body border-0 shadow-sm" 
            style={{ minWidth: '160px', fontWeight: '500', height: '36px' }}
            value={selectedCategory} 
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            <option value="all">All Categories</option>
            {uniqueCategories.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>
        )}
      </nav>

      {/* Main Content Area */}
      <main className="animate-fade">
        <Suspense fallback={
          <div className="card shadow-sm p-5 text-center border-0 bg-glass text-muted animate-fade">
            <div className="spinner-border text-primary mx-auto mb-3" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
            <p className="mb-0 small fw-medium text-uppercase tracking-wider">Loading Panel...</p>
          </div>
        }>
          {books.length === 0 && activeTab !== 'mappings' ? (
            <div className="card shadow-sm p-5 text-center border-0">
              <div className="mb-3 text-muted opacity-25">
                <BookOpen size={64} />
              </div>
              <h2 className="h4 fw-bold">Collection is empty</h2>
              <p className="text-muted mx-auto mb-4" style={{ maxWidth: '400px' }}>
                Add a work or import a catalog from Settings.
              </p>
            </div>
          ) : (
            <div>
              {(activeTab === 'dashboard' || origin?.tab === 'dashboard') && (
                <div hidden={activeTab !== 'dashboard'}>
                  <Dashboard visible={activeTab === 'dashboard'} category={selectedCategory} onCategoryChange={setSelectedCategory}
                    books={filteredBooks} onOpenGroup={group => openSelection({ group })} onOpenStatsReport={handleOpenStatsModal} />
                </div>
              )}
              <div hidden={activeTab !== 'list'}>
                <BookTable ref={collectionRef}
                  onBack={origin ? backToOrigin : null}
                  originName={origin?.tab === 'map' ? 'Atlas' : 'Overview'}
                  books={books}
                  onToggleRead={handleToggleRead}
                  onEditBook={(book) => { setEditingBook(book); setIsModalOpen(true); }}
                  onDeleteBook={handleDeleteBook}
                  onAddClick={() => { setEditingBook(null); setIsModalOpen(true); }}
                  search={searchQuery}
                  onSearchChange={setSearchQuery}
                  selectedCountry={selectedCountry}
                  onCountryFilterChange={setSelectedCountry}
                  selectedLanguage={selectedLanguage}
                  onLanguageFilterChange={setSelectedLanguage}
                  selectedAuthor={selectedAuthor}
                  onAuthorFilterChange={setSelectedAuthor}
                  selectedCategory={selectedCategory}
                  onCategoryFilterChange={setSelectedCategory}
                  onShowToast={showToast}
                  onOpenStatsReport={handleOpenStatsModal}
                />
              </div>
              {(activeTab === 'map' || origin?.tab === 'map') && (
                <div hidden={activeTab !== 'map'}>
                  <MapView key={atlasCategory} books={atlasBooks} allBooks={books}
                    onOpenSelection={openSelection} onExportFilteredCSV={handleExportCSV} />
                </div>
              )}
              {activeTab === 'mappings' && (
                <MappingsEditor 
                  onSyncSuccess={() => showToast("Region mappings saved and synced successfully!", "success")}
                  onSyncError={() => showToast("Failed to save region mappings to disk.", "danger")}
                  onUpdateBooks={saveMappings}
                />
              )}
            </div>
          )}
        </Suspense>
      </main>

      {/* Modal Overlay */}
      {isModalOpen && (
        <Suspense fallback={
          <div className="modal-backdrop fade show d-flex align-items-center justify-content-center" style={{ zIndex: 1050 }}>
            <div className="spinner-border text-light" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        }>
          <BookModal 
            key={editingBook ? editingBook.id : 'new'}
            saveError={saveError && saveError + ' Copy your draft before closing.'}
            saving={syncStatus === 'saving'}
            book={editingBook}
            books={books}
            authors={uniqueAuthors}
            languages={uniqueLanguages}
            tags={uniqueTags}
            onSave={handleSaveBook} 
            onClose={() => { setIsModalOpen(false); setEditingBook(null); }} 
          />
        </Suspense>
      )}

      {/* Stats Report Modal */}
      {isStatsModalOpen && (
        <Suspense fallback={
          <div className="modal-backdrop fade show d-flex align-items-center justify-content-center" style={{ zIndex: 1050 }}>
            <div className="spinner-border text-light" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        }>
          <StatsReportModal 
            books={statsBooksList}
            onClose={() => setIsStatsModalOpen(false)}
            onShowToast={showToast}
          />
        </Suspense>
      )}

      {/* Toast Notifications */}
      {toast && (
        <div 
          className={`toast-notification alert alert-${toast.type === 'danger' ? 'danger' : 'primary'} shadow border-0 d-flex align-items-center justify-content-between p-3 rounded-3`}
        >
          <div className="d-flex align-items-center gap-2">
            <span className="small fw-bold text-uppercase">{toast.message}</span>
          </div>
          {toast.type === 'danger' && lastDeletedBook && (
            <button onClick={handleUndoDelete} className="btn btn-sm btn-link text-decoration-none fw-bold p-0 ms-3 text-uppercase" style={{ fontSize: '0.7rem' }}>Undo</button>
          )}
        </div>
      )}

    </div>
  );
}

export default App;