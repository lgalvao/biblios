import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { calculateStats, generateStatsMarkdown, exportStatsPDF } from '../statsGenerator';

// Mock jsPDF library
vi.mock('jspdf', () => {
  const mockDoc = {
    internal: {
      pageSize: {
        getWidth: vi.fn(() => 210),
        getHeight: vi.fn(() => 297)
      }
    },
    addFileToVFS: vi.fn(),
    addFont: vi.fn(),
    setProperties: vi.fn(),
    getNumberOfPages: vi.fn(() => 1),
    splitTextToSize: vi.fn(text => [text]),
    setFillColor: vi.fn(),
    roundedRect: vi.fn(),
    getTextWidth: vi.fn(() => 5),
    setFont: vi.fn(),
    setFontSize: vi.fn(),
    setTextColor: vi.fn(),
    setDrawColor: vi.fn(),
    setLineWidth: vi.fn(),
    text: vi.fn(),
    line: vi.fn(),
    addPage: vi.fn(),
    save: vi.fn()
  };
  return {
    jsPDF: vi.fn(function() {
      return mockDoc;
    })
  };
});

describe('statsGenerator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const testBooks = [
    {
      title: 'Dom Casmurro',
      author: 'Machado de Assis',
      year: '1899',
      pages: 256,
      originalLanguage: 'Portuguese',
      read: true,
      country: 'Brazil',
      continent: 'South America'
    },
    {
      title: 'Memórias Póstumas de Brás Cubas',
      author: 'Machado de Assis',
      year: '1881',
      pages: 224,
      originalLanguage: 'Portuguese',
      read: true,
      country: 'Brazil',
      continent: 'South America'
    },
    {
      title: 'The Great Gatsby',
      author: 'F. Scott Fitzgerald',
      year: '1925',
      pages: 180,
      originalLanguage: 'English',
      read: false,
      country: 'USA',
      continent: 'North America'
    },
    {
      title: 'Don Quixote',
      author: 'Miguel de Cervantes',
      year: '1605',
      pages: 863,
      originalLanguage: 'Spanish',
      read: true,
      country: 'Spain',
      continent: 'Europe'
    },
    {
      title: 'Hamlet',
      author: 'William Shakespeare',
      year: 'c. 1603',
      pages: 150,
      originalLanguage: 'English',
      read: false,
      country: 'UK',
      continent: 'Europe'
    },
    {
      title: 'Book without year',
      author: 'Unknown Author',
      year: '',
      pages: 100,
      originalLanguage: 'English',
      country: 'UK',
      continent: 'Europe'
    },
    {
      title: 'Snow',
      author: 'Orhan Pamuk',
      year: '2002',
      pages: 463,
      originalLanguage: 'Turkish',
      read: false,
      country: 'Turkey',
      continent: 'Asia'
    },
    {
      title: 'The Tree of Man',
      author: 'Patrick White',
      year: '1955',
      pages: 480,
      originalLanguage: 'English',
      read: false,
      country: 'Australia',
      continent: 'Oceania'
    }
  ];

  describe('calculateStats', () => {
    it('should calculate total books correctly', () => {
      const stats = calculateStats(testBooks);
      expect(stats.totalBooks).toBe(8);
    });

    it('should group and sort by continent correctly', () => {
      const stats = calculateStats(testBooks);
      expect(stats.byContinent).toEqual([
        { label: 'Americas', count: 3 },
        { label: 'Europe', count: 3 },
        { label: 'Asia and Oceania', count: 2 }
      ]);
    });

    it('should group and sort by country correctly', () => {
      const stats = calculateStats(testBooks);
      expect(stats.byCountry).toEqual([
        { label: 'Brazil', count: 2 },
        { label: 'UK', count: 2 },
        { label: 'Australia', count: 1 },
        { label: 'Spain', count: 1 },
        { label: 'Turkey', count: 1 },
        { label: 'USA', count: 1 }
      ]);
    });

    it('should group and sort by original language correctly', () => {
      const stats = calculateStats(testBooks);
      expect(stats.byLanguage).toEqual([
        { label: 'English', count: 4 },
        { label: 'Portuguese', count: 2 },
        { label: 'Spanish', count: 1 },
        { label: 'Turkish', count: 1 }
      ]);
    });

    it('uses the same century labels as the Overview, with chronological ties', () => {
      expect(calculateStats(testBooks).byCentury).toEqual([
        { label: '17th Century', count: 2 },
        { label: '19th Century', count: 2 },
        { label: '20th Century', count: 2 },
        { label: '21st Century', count: 1 },
        { label: 'Unknown', count: 1 }
      ])
    })

    it('orders BC centuries from oldest to most recent', () => {
      const stats = calculateStats(['370 BC', '300 BC', '45 BC'].map(year => ({ year })))
      expect(stats.byCentury.map(item => item.label)).toEqual(['4th Century BC', '3rd Century BC', '1st Century BC'])
    })

    it('should group by author and only include authors with more than one book', () => {
      const stats = calculateStats(testBooks);
      // Machado de Assis has 2 books. Other authors have 1 book, so they should be excluded.
      expect(stats.byAuthor).toEqual([
        { label: 'Machado de Assis', count: 2 }
      ]);
    });

    it('should handle empty or null inputs gracefully', () => {
      expect(calculateStats(null)).toBeNull();
      expect(calculateStats([])).toEqual({
        totalBooks: 0,
        byContinent: [],
        byRegion: [],
        byCountry: [],
        byLanguage: [],
        byCentury: [],
        byCategory: [],
        byAuthor: []
      });
    });
  });

  describe('generateStatsMarkdown', () => {
    it('should format stats into correct markdown format', () => {
      const markdown = generateStatsMarkdown(testBooks);
      
      expect(markdown).toContain('# World Literary Canon · Collection Statistics');
      expect(markdown).toContain('**Total Works**: 8');
      expect(markdown).toContain('## Works by Continent');
      expect(markdown).toContain('- Europe: 3');
      expect(markdown).toContain('- Asia and Oceania: 2');
      expect(markdown).toContain('- Machado de Assis: 2');
    });

    it('should show empty messages when no data is present', () => {
      const markdown = generateStatsMarkdown([]);
      expect(markdown).toContain('- No data available');
      expect(markdown).toContain('## Authors with two or more works');
    });
  });

  describe('exportStatsPDF', () => {
    beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
    })))
    afterEach(() => vi.unstubAllGlobals())

    it('retries loading the font after a failure and saves the report', async () => {
      fetch.mockResolvedValueOnce({ ok: false })
      await expect(exportStatsPDF(testBooks)).rejects.toThrow('Could not load the report font')
      await exportStatsPDF(testBooks)
      expect(fetch).toHaveBeenCalledTimes(2)

      const { jsPDF } = await import('jspdf');
      expect(jsPDF).toHaveBeenCalled();

      const mockDoc = jsPDF.mock.results[0].value;
      expect(mockDoc.save).toHaveBeenCalledWith('collection_statistics_report.pdf');
      expect(mockDoc.text).toHaveBeenCalledWith('Collection statistics', 16, 25);
    });

    it('names the selected scope and shares the grouped totals across exports', async () => {
      const { jsPDF } = await import('jspdf')
      const books = testBooks.map(book => ({ ...book, category: 'Drama' }))
      const md = generateStatsMarkdown(books, null, 'Drama')
      expect(md).toContain('Drama')
      expect(md).toContain('- Americas: 3')
      expect(md).not.toContain('Works by Category')
      await exportStatsPDF(books, null, 'Drama', ['Search: peça'])
      const doc = jsPDF.mock.results[0].value
      expect(doc.text).toHaveBeenCalledWith(expect.stringContaining('Drama'), 16, 34)
      expect(doc.text).toHaveBeenCalledWith('Americas', 18, expect.any(Number))
    })

    it('should early return if books list is empty', async () => {
      const { jsPDF } = await import('jspdf');
      await exportStatsPDF([]);
      expect(jsPDF).not.toHaveBeenCalled();
    });
  });
});
