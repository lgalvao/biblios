import { expect, it } from 'vitest'
import { exportCatalog, importCatalog, mapCsvToBooks, parseCSVText, previewUpdates } from '../catalogCsv'
import { parseBatchText } from '../dataUtils'

const book = {
  id: 1, title: '“A”, "B"', author: 'Luís de Camões', year: '1572', country: 'Portugal',
  region: 'Southern Europe', continent: 'Europe', read: true, originalLanguage: 'Portuguese',
  pages: 212, description: 'First line\r\nSecond line', tags: ['poesia', 'épico'],
  category: 'Poetry', startedOn: '2024-02-29', finishedOn: '2024-03-12'
}

it('round trips a full export with BOM, accents, quotes, newlines and dates', () => {
  expect(importCatalog('\uFEFF' + exportCatalog([book]))).toEqual([book])
})

it('accepts pre-date exports but rejects incomplete catalogs', () => {
  const legacy = exportCatalog([book]).replace(',StartedOn,FinishedOn', '').replace(',2024-02-29,2024-03-12', '')
  expect(importCatalog(legacy)).toEqual([{ ...book, startedOn: '', finishedOn: '' }])
  expect(() => importCatalog('Title,Author,Pages,Country\nA,B,30,UK')).toThrow('full Biblios')
})

it.each(['Pages\nA,B,12x', 'Pages\nA,B,0', 'Read\nA,B,maybe', 'Read,Read\nA,B,1,0',
  'Description\nA,B,"unterminated', 'Description\nA,B,"bad"text'])('rejects invalid CSV %s', suffix => {
  expect(() => mapCsvToBooks(parseCSVText('Title,Author,' + suffix))).toThrow()
})

it('preserves author spelling in batch input without inventing a description', () => {
  const [parsed] = parseBatchText('Os Lusíadas by Luís de Camões (Portugal, 1572), 212 p., Portuguese')
  expect(parsed.author).toBe(book.author)
  expect(parsed.description).toBe('')
})

it('preserves arbitrary IDs on reorder and never invents one from a row number', () => {
  const books = [{ ...book, id: 501 }, { ...book, id: 11 }]
  expect(importCatalog(exportCatalog(books))).toEqual(books)
  expect(mapCsvToBooks([['Title', 'Author'], ['Novel', 'Writer']])[0]).not.toHaveProperty('id')
  expect(() => importCatalog(exportCatalog([book, book]))).toThrow('Duplicate ID')
  for (const id of ['-1', '1.2', '0', '9007199254740992']) {
    expect(() => importCatalog(exportCatalog([{ ...book, id }]))).toThrow('Invalid ID')
  }
})

it('previews only populated fields and preserves Unicode, quotes and line breaks', () => {
  const text = 'ID,Description,Pages,Tags\n1,"Épico ""novo""\n第二行",,'
  const result = previewUpdates(text, [book])
  expect(result.errors).toEqual([])
  expect(result.updates[0].book).toEqual({ ...book, description: 'Épico "novo"\n第二行' })
  expect(previewUpdates(exportCatalog([book]), [book])).toEqual({ errors: [], updates: [] })
})

it('rejects invalid cells and checks dates against preserved fields', () => {
  for (const [field, value] of [['Pages', '0'], ['Title', '[CLEAR]'], ['FinishedOn', '2024-02-31']]) {
    expect(previewUpdates(`ID,${field}\n1,${value}`, [book]).errors).toHaveLength(1)
  }
})
