import { findDuplicates } from '../src/utils/duplicates.js'
import { workKey } from '../src/utils/catalogKeys.js'
import { getGeoInfo, getCountryCode, updateGeoschemeData } from '../src/utils/geography.js'
import { DatabaseSync } from 'node:sqlite'
import { deepStrictEqual } from 'node:assert'
import { isDeepStrictEqual } from 'node:util'
import { databasePath, snapshot } from './library.js'
import { importCatalog, exportCatalog } from '../src/utils/catalogCsv.js'
import { readingError } from '../src/utils/reading.js'

const db = new DatabaseSync(databasePath, { readOnly: true })
try {
  deepStrictEqual(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
  const { books, mappings } = snapshot(db)
  updateGeoschemeData(mappings.geoscheme, mappings.aliases)
  const atlasIssues = new Set()
  const groups = new Map()
  const invalid = []
  const missingGeo = []
  const damaged = []
  const longDescriptions = []
  let empty = 0
  let generic = 0
  for (const book of books) {
    if (readingError(book) || !book.title.trim() || !book.author.trim() ||
        (book.pages !== '' && (!Number.isSafeInteger(book.pages) || book.pages < 1))) invalid.push(book.id)
    if (!book.region || !book.continent) missingGeo.push(book.id)
    if (!book.description.trim()) empty++
    if (book.description.includes('\uFFFD')) damaged.push(book.id)
    if (book.description.length > 4000) longDescriptions.push(book.id)
    if (/^A book from .+\.$/i.test(book.description.trim())) generic++
    const geo = getGeoInfo(book.country)
    if (geo.region !== book.region || geo.continent !== book.continent || !getCountryCode(book.country)) {
      atlasIssues.add(book.country)
    }
    const key = workKey(book)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(book)
  }
  console.log(`${books.length} obras, ${books.filter(b => b.read).length} lidas. Integridade SQLite OK.`)
  console.log(`Descrições vazias: ${empty}. Genéricas: ${generic}.`)
  console.log('Descrições com caracteres corrompidos (IDs)', damaged)
  console.log('Descrições acima de 4.000 caracteres (IDs)', longDescriptions)
  console.log('Geografia incompleta (IDs)', missingGeo)
  console.log('Divergências com o Atlas', [...atlasIssues])
  console.log('Idioma ausente ou indeterminado (IDs)', books.filter(b => !b.originalLanguage.trim() ||
    b.originalLanguage.toLowerCase() === 'und').map(b => b.id))
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const first = group[0]
    const differences = Object.keys(first).filter(key => key !== 'id' &&
      group.some(book => !isDeepStrictEqual(book[key], first[key])))
    console.log(first.title, '—', first.author, group.map(book => book.id),
      differences.length ? 'Divergências: ' + differences.join(', ') : 'Dados idênticos')
  }
  for (const { book, other } of findDuplicates(books)) {
    if (workKey(book) !== workKey(other)) {
      console.log('Possível duplicação:', other.id, other.title, other.author, '↔', book.id, book.title, book.author)
    }
  }
  if (invalid.length) throw new Error('Registros inválidos: ' + invalid.join(', '))
  // CSV exports do not include database IDs. Empty date fields are optional.
  const imported = books.length ? importCatalog(exportCatalog(books)) : []
  deepStrictEqual(imported.length, books.length)
  books.forEach((book, i) => deepStrictEqual(imported[i],
    { startedOn: '', finishedOn: '', ...book, id: i + 1 }, 'CSV divergente para ID ' + book.id))
  if (books.length) console.log('Todos os campos exportáveis preservados no ciclo CSV.')
} finally {
  db.close()
}
