import { overviewGroups } from '../utils/overview';
import { collectionSummary } from '../utils/collection';
import { readingHistory } from '../utils/reading';
import { useMemo, useState } from 'react';
import { ResponsiveContainer, Rectangle, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { Book, Users, Layers, Compass, Globe, Languages, FileText, Search, Download } from 'lucide-react';
import { normalizeForSearch } from '../utils/dataUtils';
import CountryFlag from './CountryFlag';

function GroupBar({ payload, onOpen, ...props }) {
  if (!payload.count) return null;
  return (
    <g role="button" tabIndex={0} className="overview-bar"
      aria-label={`View ${payload.label} in Collection (${payload.count})`}
      onClick={() => onOpen(payload)}
      onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen(payload);
        }
      }}>
      <Rectangle {...props} />
    </g>
  );
}

export default function Dashboard({ books, visible = true, onOpenGroup, onOpenStatsReport, category = 'all', onCategoryChange }) {
  const [searchTerm, setSearchQuery] = useState('');


  const history = useMemo(() => readingHistory(books), [books]);

  const highestCount = Math.max(1, ...history.years.map(([, count]) => count));

  // 1. Basic Stats & KPI Data
  const stats = useMemo(() => {
    const total = books.length;
    if (total === 0) return null;
    const read = books.filter(b => b.read).length;
    const totalPages = books.reduce((sum, b) => sum + Number(b.pages || 0), 0);
    const readPages = books.reduce((sum, b) => sum + (b.read ? Number(b.pages || 0) : 0), 0);
    return {
      ...collectionSummary(books), read, totalPages, readPages,
      percent: Math.round(read / total * 100),
      regionCount: new Set(books.map(b => b.region).filter(Boolean)).size,
      categoryCount: new Set(books.map(b => b.category).filter(Boolean)).size
    };
  }, [books]);


  // 2. Charts Data
  const detailedStats = useMemo(() => overviewGroups(books), [books]);
  const chartData = [...detailedStats.continent].sort((a, b) => b.count - a.count);

  const handleExportCountryStats = (e) => {
    if (e) e.stopPropagation();
    const sortedCountries = [...detailedStats.country].sort((a, b) => b.count - a.count);
    const headers = ['Country', 'Book Count'];
    const csvRows = [headers.join(',')];
    sortedCountries.forEach(item => {
      const escapedCountry = item.label.includes(',') ? `"${item.label}"` : item.label;
      csvRows.push(`${escapedCountry},${item.count}`);
    });
    const csvString = csvRows.join('\r\n');
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvString], { type: 'text/csv;charset=utf-8;' });
    if (typeof window !== 'undefined' && window.URL && window.URL.createObjectURL) {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'country_statistics.csv');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  };

  if (!stats) return null;

  const COLORS = ['#42887d', '#bc9150', '#8197aa', '#b76d58', '#958aba', '#778758'];

  const renderTable = (title, items) => {
    const s = normalizeForSearch(searchTerm);
    const filtered = items.filter(i => normalizeForSearch(i.label).includes(s));
    const sorted = [...filtered].sort((a, b) => b.count - a.count); // sort desc

    return (
      <div className="card shadow-sm border-0 h-100">
        <div className="card-header bg-white py-2 d-flex justify-content-between align-items-center" style={{ minHeight: '51px' }}>
          <h6 className="fw-bold mb-0 text-uppercase small text-muted">{title}</h6>
          {title === 'Countries' && (
            <button 
              className="btn btn-xs btn-outline-primary d-flex align-items-center gap-1 px-2 py-0.5"
              onClick={handleExportCountryStats}
              title="Export country stats CSV"
              style={{ fontSize: '0.65rem', fontWeight: 600 }}
            >
              <Download size={11} />
              <span>CSV</span>
            </button>
          )}
        </div>
        <div className="table-responsive" style={{ maxHeight: '350px' }}>
          <table className="table table-hover table-sm mb-0 align-middle">
            <tbody>
              {sorted.map(item => (
                <tr key={item.label}>
                  <td className="p-0">
                    <button type="button" className="overview-row px-3 py-2"
                      aria-label={`View ${item.field} ${item.label} in Collection (${item.count})`}
                      onClick={() => onOpenGroup(item)}>
                      <span>{title === 'Countries' && <CountryFlag countryName={item.label} />} {item.label}</span>
                      <span className="badge bg-primary bg-opacity-10 text-primary">{item.count}</span>
                    </button>
                  </td>
                </tr>
              ))}
              {sorted.length === 0 && (
                <tr>
                  <td className="text-center py-3 text-muted small">No matches found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="animate-fade">
      
      {category === 'all' && onCategoryChange && detailedStats.category.length ? (
        <div className="category-breakdown" role="group" aria-label="Works by category">
          {detailedStats.category.slice().sort((a, b) => b.count - a.count).map(({ label, count }) => (
            <button key={label} onClick={() => onCategoryChange(label)}>
              <span>{label}</span><strong>{count.toLocaleString('en-US')}</strong>
              <span className="category-bar" style={{ width: (100 * count / stats.Works) + '%' }} />
            </button>
          ))}
        </div>
      ) : (
        <>
          {category !== 'all' && <h2 className="h5 mb-3">{category} in the collection</h2>}
      <div className="row g-2 mb-4">
        {[
          { label: 'Works', value: stats.Works, icon: <Book size={20}/>, color: 'primary' },
          { label: 'Authors', value: stats.Authors, icon: <Users size={20}/>, color: 'primary' },
          { label: 'Categories', value: stats.categoryCount, icon: <Layers size={20}/>, color: 'primary' },
          { 
            label: 'Countries', 
            value: stats.Countries,
            icon: <Globe size={20}/>, 
            color: 'warning',
            action: (
              <button 
                className="btn btn-sm btn-outline-warning d-flex align-items-center gap-1 px-2 py-1"
                onClick={handleExportCountryStats}
                title="Export country stats CSV"
                style={{ fontSize: '0.7rem', fontWeight: 600 }}
              >
                <Download size={12} />
                <span>CSV</span>
              </button>
            )
          },
          { label: 'Regions', value: stats.regionCount, icon: <Compass size={20}/>, color: 'danger' },
          { label: 'Languages', value: stats.Languages, icon: <Languages size={20}/>, color: 'secondary' },
        ].map((kpi, i) => (
          <div key={i} className="col-6 col-md-4 col-xl-2">
            <div className="card shadow-sm border-0 h-100 p-2">
              <div className="d-flex align-items-center justify-content-between w-100 gap-3">
                <div className="d-flex align-items-center gap-3">
                  <div className={`bg-${kpi.color} bg-opacity-10 text-${kpi.color} p-2 rounded d-none d-xxl-block`}>
                    {kpi.icon}
                  </div>
                  <div>
                    <p className="text-muted small mb-0 fw-bold text-uppercase">{kpi.label}</p>
                    <h4 className="fw-bold mb-0">{kpi.value}</h4>
                  </div>
                </div>
                {kpi.action && (
                  <div>
                    {kpi.action}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

        </>
      )}

      {/* Charts */}
      <div className="row g-4 mb-5">
        <div className="col-12 col-xl-6">
          <div className="card shadow-sm border-0 p-4 h-100 d-flex flex-column" style={{ minHeight: '420px' }}>
            <h5 className="fw-bold mb-4 text-uppercase small text-muted">Works by continent</h5>
            <div style={{ width: '100%', height: '320px', position: 'relative' }}>
              {visible && <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart 
                  layout="vertical" 
                  data={chartData}
                  margin={{ top: 10, right: 30, left: 30, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} strokeOpacity={0.1} />
                  <XAxis type="number" axisLine={false} tickLine={false} fontSize={11} />
                  <YAxis 
                    dataKey="label"
                    type="category" 
                    axisLine={false} 
                    tickLine={false} 
                    fontSize={11.5} 
                    width={90}
                  />
                  <Tooltip cursor={{ fill: 'rgba(0,0,0,0.02)' }} />
                  <Bar shape={<GroupBar onOpen={onOpenGroup} />} dataKey="count" name="Works" radius={[0, 4, 4, 0]} animationDuration={800}>
                    {chartData.map((entry, idx) => (
                      <Cell key={`cell-${idx}`} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>}
            </div>
          </div>
        </div>
        <div className="col-12 col-xl-6">
          <div className="card shadow-sm border-0 p-4 h-100 d-flex flex-column" style={{ minHeight: '420px' }}>
            <h5 className="fw-bold mb-4 text-uppercase small text-muted">Chronology of Works</h5>
            <div style={{ width: '100%', height: '320px', position: 'relative' }}>
              {visible && <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={detailedStats.period} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} strokeOpacity={0.1} />
                  <XAxis 
                    dataKey="label"
                    axisLine={false} 
                    tickLine={false} 
                    fontSize={9.5} 
                    interval={0}
                    angle={-45}
                    textAnchor="end"
                    height={45}
                  />
                  <YAxis axisLine={false} tickLine={false} fontSize={11} />
                  <Tooltip cursor={{fill: 'rgba(0,0,0,0.05)'}} />
                  <Bar shape={<GroupBar onOpen={onOpenGroup} />} dataKey="count" name="Works" fill="var(--canon-accent)" radius={[4, 4, 0, 0]} animationDuration={1000} />
                </BarChart>
              </ResponsiveContainer>}
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Analysis Section */}
      <div className="border-top pt-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h5 className="fw-bold mb-1">Collection Analytics</h5>
            <p className="small text-muted mb-0">Explore authors, languages, places and periods</p>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <button 
              className="btn btn-sm btn-outline-primary fw-semibold d-flex align-items-center gap-2"
              onClick={() => onOpenStatsReport && onOpenStatsReport(books)}
            >
              <FileText size={14} />
              <span>Generate Statistics Report</span>
            </button>
            <div className="input-group input-group-sm" style={{ maxWidth: '250px' }}>
              <span className="input-group-text bg-white border-end-0 text-muted"><Search size={14}/></span>
              <input 
                type="text" 
                className="form-control border-start-0" 
                placeholder="Search breakdowns..." 
                value={searchTerm} 
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="row g-4">
          <div className="col-12 col-md-6 col-xl-4">{renderTable('Countries', detailedStats.country)}</div>
          <div className="col-12 col-md-6 col-xl-4">{renderTable('Regions', detailedStats.region)}</div>
          <div className="col-12 col-md-6 col-xl-4">{renderTable('Continents', detailedStats.continent)}</div>
          <div className="col-12 col-md-6 col-xl-4">{renderTable('Original Languages', detailedStats.language)}</div>
          <div className="col-12 col-md-6 col-xl-4">{renderTable('Chronology (Centuries)', detailedStats.century)}</div>
          <div className="col-12 col-md-6 col-xl-4">{renderTable('Authors', detailedStats.author)}</div>
          <div className="col-12 col-md-6 col-xl-4">{renderTable('Categories', detailedStats.category)}</div>
          <div className="col-12 col-md-6 col-xl-4">{renderTable('Tags', detailedStats.tag)}</div>
        </div>
      </div>

      <details className="card shadow-sm border-0 p-3 my-4">
        <summary className="fw-semibold">My reading history</summary>
        <p className="mt-3 mb-1">{stats.read} {stats.read === 1 ? 'work' : 'works'} read ({stats.percent}%) · {stats.readPages.toLocaleString()} / {stats.totalPages.toLocaleString()} pages</p>
        <div className="small text-muted">
          {history.inProgress} in progress · {history.undated} completed without a finish date
        </div>
        {history.years.length > 0 && (
          <div className="mt-3">
            <div className="small fw-bold mb-2">Books completed by year</div>
            {history.years.map(([year, count]) => (
              <div key={year} className="d-flex align-items-center gap-3 mb-1 small">
                <span>{year}</span>
                <div className="progress flex-grow-1" style={{ height: 8 }}>
                  <div className="progress-bar bg-success" style={{ width: `${100 * count / highestCount}%` }} />
                </div>
                <strong>{count}</strong>
              </div>
            ))}
          </div>
        )}
      </details>

    </div>
  );
}
