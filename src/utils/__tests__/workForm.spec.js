// @vitest-environment node
import { expect, it } from 'vitest'
import { findWorkMatches, prepareWork } from '../workForm'

const fields = {
  title: ' River Story ', author: ' Ana Silva ', year: 'c. 400 B.C.',
  country: ' Greece ', region: ' Southern Europe ', continent: 'Europe',
  originalLanguage: ' Greek ', pages: '123', description: ' Note ', category: ' Novel ',
  startedOn: '', finishedOn: '', read: false, tags: ['water'],
}

it('prepares the complete normalized record for an edit or a new work', () => {
  expect(prepareWork(fields, 37)).toEqual({
    error: '',
    work: {
      id: 37, title: 'River Story', author: 'Ana Silva', year: '400 BC',
      country: 'Greece', region: 'Southern Europe', continent: 'Europe',
      originalLanguage: 'Greek', pages: 123, description: 'Note', category: 'Novel',
      startedOn: '', finishedOn: '', read: false, tags: ['water'],
    },
  })
  expect(prepareWork({ ...fields, pages: '' })).toMatchObject({ error: '', work: { id: null, pages: '' } })
})

it.each(['year', 'country', 'continent'])('requires the %s field', field => {
  expect(prepareWork({ ...fields, [field]: ' ' }).error).toBe('Please fill required fields.')
})

it('preserves the specific page and reading validation messages', () => {
  expect(prepareWork({ ...fields, pages: '1.5' }).error).toContain('positive whole number')
  expect(prepareWork({ ...fields, finishedOn: '2025-12-01' }).error).toContain('marked as read')
})

it('reviews new or renamed works without warning for unchanged identity or matching against itself', () => {
  const original = { id: 1, title: 'River Story', author: 'Ana Silva' }
  const other = { id: 2, title: 'Another Story', author: 'Ana Silva' }
  const books = [original, other]
  expect(findWorkMatches('', fields.author, books)).toEqual([])
  expect(findWorkMatches(fields.title, fields.author, books)[0].other).toBe(original)
  expect(findWorkMatches(fields.title, fields.author, books, original)).toEqual([])
  expect(findWorkMatches('River Stori', fields.author, books, original)).toEqual([])
  expect(findWorkMatches('Another Story', fields.author, books, original)[0].other).toBe(other)
})
