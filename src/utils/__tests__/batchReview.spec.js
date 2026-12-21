// @vitest-environment node
import { expect, it } from 'vitest'
import { prepareBatch } from '../batchReview'

const first = 'First volume by Example Author (Brazil, 1900), 120 p., Portuguese, Novel'
const second = 'Second volume by Example Author (Brazil, 1901), , Stories'

it('distinguishes empty, invalid, and ready batches', () => {
  expect(prepareBatch(' \r\n\t', '', [])).toMatchObject({ status: 'empty', entries: [], invalid: [] })
  const invalid = prepareBatch([first, '', 'Unparseable', 'Bad by A Writer (Brazil, 1900), 0 p.', first].join('\r\n'), '', [])
  expect(invalid.status).toBe('invalid')
  expect(invalid.invalid).toEqual([3, 4])
  expect(invalid.duplicates.map(({ lineNumber }) => lineNumber)).toEqual([5])
  expect(prepareBatch(first, '', []).status).toBe('ready')
})

it('preserves per-work metadata and supports a category for the entire batch', () => {
  expect(prepareBatch(`${first}\n${second}`, '', []).entries).toMatchObject([
    { title: 'First volume', pages: 120, originalLanguage: 'Portuguese', category: 'Novel' },
    { title: 'Second volume', pages: '', originalLanguage: '', category: 'Stories' },
  ])
  const override = prepareBatch(`${first}\n${second}`, 'Drama', [])
  expect(override.entries.map(book => book.category)).toEqual(['Drama', 'Drama'])
})

it('reports matches against the catalog and against earlier lines while preserving entry order', () => {
  const existing = { id: 4, title: 'First volume', author: 'Example Author' }
  const batch = prepareBatch([first, '', second, second].join('\n'), '', [existing])
  expect(batch.status).toBe('review')
  expect(batch.entries.map(book => book.title)).toEqual(['First volume', 'Second volume', 'Second volume'])
  expect(batch.duplicates).toEqual([
    { book: batch.entries[0], other: existing, lineNumber: 1 },
    { book: batch.entries[2], other: batch.entries[1], lineNumber: 4 },
  ])
  expect(batch.unique).toEqual([batch.entries[1]])
  expect(prepareBatch(first, '', [existing]).unique).toEqual([])
})
