import { expect, it } from 'vitest'
import { exportCatalog, importCatalog, mapCsvToBooks, parseCSVText } from '../catalogCsv'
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
