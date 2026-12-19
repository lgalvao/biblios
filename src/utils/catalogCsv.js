import { getGeoInfo } from './dataUtils.js'
import { readingError } from './reading.js'

/**
 * Escapa um campo para o formato CSV.
 */
export const escapeCSVField = (val) => {
  if (val === null || val === undefined) return '';
  let str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    str = str.replace(/"/g, '""');
    return `"${str}"`;
  }
  return str;
};

/**
 * Parser de CSV robusto que lida com aspas e quebras de linha.
 */
export const parseCSVText = (text) => {
  text = text.replace(/^\uFEFF/, '');
  const lines = [];
  let row = [""];
  let inQuotes = false;
  let closed = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (closed && ![',', '\r', '\n'].includes(char)) throw new Error('Unexpected text after quoted field.');
    closed = false;
    if (char === '"') {
      if (!inQuotes && row.at(-1)) throw new Error('Unexpected quote in CSV field.');
      if (inQuotes && nextChar === '"') {
        row[row.length - 1] += '"';
        i++; // skip next quote
      } else {
        closed = inQuotes;
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push("");
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++; // skip \n
      }
      if (row.length > 1 || row[0] !== "") {
        lines.push(row);
      }
      row = [""];
    } else {
      row[row.length - 1] += char;
    }
  }
  if (row.length > 1 || row[0] !== "") {
    lines.push(row);
  }
  if (inQuotes) throw new Error("Unclosed CSV field");
  return lines;
};

const columns = ['title', 'author', 'year', 'country', 'region', 'continent', 'read',
  'originalLanguage', 'pages', 'description', 'tags', 'category', 'startedOn', 'finishedOn']

export function exportCatalog(books) {
  const header = [...columns.map(key => key[0].toUpperCase() + key.slice(1)), 'ID'].join(',')
  const rows = books.map(book => {
    const record = { ...book, read: book.read ? '1' : '', tags: book.tags?.join(';') }
    return [...columns, 'id'].map(key => escapeCSVField(record[key])).join(',')
  })
  return [header, ...rows].join('\r\n')
}

export function mapCsvToBooks(rows) {
  if (rows.length < 2) return []
  const headers = rows[0].map(value => value.trim().toLowerCase())
  if (new Set(headers).size !== headers.length) throw new Error('Duplicate CSV column.')
  const indexes = columns.map(key => headers.indexOf(key.toLowerCase()))
  const idIndex = headers.indexOf('id')
  const seen = new Set()
  const books = []
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i]
    const book = Object.fromEntries(columns.map((key, j) => [key, row[indexes[j]] ?? '']))
    if (!book.title.trim() || !book.author.trim()) continue
    const fail = message => { throw new Error(`CSV record ${i + 1}: ${message}`) }
    const pages = book.pages.trim()
    if (pages && (!/^\d+$/.test(pages) || !Number.isSafeInteger(Number(pages)) || Number(pages) < 1)) {
      fail('Invalid page count.')
    }
    book.pages = pages ? Number(pages) : ''
    book.startedOn = book.startedOn.trim()
    book.finishedOn = book.finishedOn.trim()
    const read = book.read.trim().toLowerCase()
    if (!['', '0', '1', 'true', 'false'].includes(read)) fail('Invalid read status.')
    book.read = headers.includes('read') ? ['1', 'true'].includes(read) : Boolean(book.finishedOn)
    const error = readingError(book)
    if (error) fail(error)
    book.tags = book.tags.split(';').map(t => t.trim()).filter(Boolean)
    const geo = getGeoInfo(book.country)
    if (!headers.includes('region')) book.region = geo.region
    if (!headers.includes('continent')) book.continent = geo.continent
    const id = row[idIndex]?.trim()
    if (id) {
      if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) fail('Invalid ID.')
      book.id = Number(id)
      if (seen.has(book.id)) fail('Duplicate ID.')
      seen.add(book.id)
    }
    books.push(book)
  }
  return books
}

export function importCatalog(text) {
  const rows = parseCSVText(text)
  if (rows.length < 2) throw new Error('No books found.')
  // Replacing the entire catalog requires a complete Biblios export.
  const header = rows[0].map(key => key.trim().toLowerCase())
  const required = columns.filter(key => !['startedOn', 'finishedOn'].includes(key))
  if (!required.every(key => header.includes(key.toLowerCase()))) {
    throw new Error('Use a full Biblios CSV export to replace the library.')
  }
  if (rows.some(row => row.length !== rows[0].length)) throw new Error('Inconsistent CSV column count.')
  const books = mapCsvToBooks(rows)
  if (books.length !== rows.length - 1) throw new Error('Every book requires a title and author.')
  return books
}
