import { getGeoInfo } from './dataUtils.js'
import { bookError, validPages } from './bookValidation.js'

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

export const workCsvColumns = ['title', 'author', 'year', 'country', 'originalLanguage', 'pages', 'category']

function serializeBooks(columns, books) {
  const header = columns.map(key => key === 'id' ? 'ID' : key[0].toUpperCase() + key.slice(1)).join(',')
  const rows = books.map(book => columns.map(key => escapeCSVField(book[key])).join(','))
  return [header, ...rows].join('\r\n')
}

export function exportWorks(books) {
  return serializeBooks(workCsvColumns, books)
}

const columns = ['title', 'author', 'year', 'country', 'region', 'continent', 'read',
  'originalLanguage', 'pages', 'description', 'tags', 'category', 'startedOn', 'finishedOn']

export function exportCatalog(books) {
  const records = books.map(book => ({ ...book, read: book.read ? '1' : '', tags: book.tags?.join(';') }))
  return serializeBooks([...columns, 'id'], records)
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
    book.pages = pages ? Number(pages) : ''
    if ((pages && !/^\d+$/.test(pages)) || !validPages(book.pages)) fail('Invalid page count.')
    book.startedOn = book.startedOn.trim()
    book.finishedOn = book.finishedOn.trim()
    const read = book.read.trim().toLowerCase()
    if (!['', '0', '1', 'true', 'false'].includes(read)) fail('Invalid read status.')
    book.read = headers.includes('read') ? ['1', 'true'].includes(read) : Boolean(book.finishedOn)
    book.tags = book.tags.split(';').map(t => t.trim()).filter(Boolean)
    const error = bookError(book)
    if (error) fail(error)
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

function updateValue(key, raw) {
  const value = raw.trim()
  if (value === '[CLEAR]') {
    if (['title', 'author', 'country', 'continent', 'year', 'read'].includes(key)) {
      throw new Error(`Cannot clear ${key}.`)
    }
    return key === 'tags' ? [] : ''
  }
  if (key === 'pages') {
    if (!/^\d+$/.test(value) || !validPages(Number(value))) throw new Error('Invalid page count.')
    return Number(value)
  }
  if (key === 'read') {
    if (!/^(0|1|true|false)$/i.test(value)) throw new Error('Use 1 or 0 for Read.')
    return /^(1|true)$/i.test(value)
  }
  if (key === 'tags') {
    const tags = value.split(';').map(tag => tag.trim()).filter(Boolean)
    if (!tags.length) throw new Error('Use [CLEAR] to remove tags.')
    return tags
  }
  return key === 'description' ? raw : value
}

export function previewUpdates(text, books) {
  const [header = [], ...rows] = parseCSVText(text)
  const fields = ['id', ...columns]
  const keys = header.map(name => fields.find(key => key.toLowerCase() === name.trim().toLowerCase()))
  const index = keys.indexOf('id')
  if (index < 0) throw new Error('Missing ID. Export the full catalog CSV from Settings to obtain IDs.')
  if (keys.includes(undefined) || new Set(keys).size !== keys.length) throw new Error('Unknown or repeated column.')
  if (keys.length < 2 || !rows.length) throw new Error('Include at least one field and one data row.')
  const catalog = new Map(books.map(book => [book.id, book]))
  const seen = new Set()
  const updates = []
  const errors = []
  rows.forEach((row, i) => {
    try {
      if (row.length !== keys.length) throw new Error('Incorrect column count.')
      const id = row[index].trim()
      const current = catalog.get(Number(id))
      if (!/^[1-9]\d*$/.test(id) || !current) throw new Error(`Unknown ID “${id}”.`)
      if (seen.has(id)) throw new Error(`Repeated ID ${id}.`)
      seen.add(id)
      const book = { ...current }
      const changes = []
      keys.forEach((key, j) => {
        if (key === 'id' || !row[j].trim()) return
        const next = updateValue(key, row[j])
        if (JSON.stringify(next) === JSON.stringify(current[key] ?? '')) return
        book[key] = next
        changes.push({ field: header[j], before: current[key], after: next })
      })
      const error = bookError(book)
      if (error) throw new Error(error)
      if (changes.length) updates.push({ book, title: current.title, changes })
    } catch (error) {
      errors.push(`Record ${i + 2}: ${error.message}`)
    }
  })
  return { updates, errors }
}
