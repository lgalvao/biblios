import { it, expect } from 'vitest'
import { indexCollection, searchCollection, centuryLabel, centuryOf } from '../collectionSearch'

const works = [
  { id: 1, title: 'The Door', author: 'Magda Szabó', country: 'Hungary', year: '1987', description: 'An unlikely friendship.' },
  { id: 2, title: 'The Open Door', author: 'Latifa al-Zayyat', country: 'Egypt', year: '1960' }
]
const search = (q, all = false) => searchCollection(indexCollection(works, all), q).map(item => item.book.id)

it('combines normalized terms across fields and preserves quoted phrases within fields', () => {
  expect(search(' SZABO   hungary Door ')).toEqual([1])
  expect(search('the door')).toEqual([1, 2])
  expect(search('"the door"')).toEqual([1])
  expect(search('"door magda"')).toEqual([])
  expect(search('Door "Open Door" egypt')).toEqual([2])
  expect(search('friendship 1987')).toEqual([])
  expect(search('friendship 1987', true)).toEqual([1])
})

it.each([
  ['1 BC', '1st Century BC'], ['101 BCE', '2nd Century BC'], ['-1200', '12th Century BC'],
  ['1100', '11th Century'], ['1900', '19th Century'], ['1901', '20th Century'],
  ['2001', '21st Century'], ['', 'Unknown']
])('groups %s as %s', (year, expected) => {
  expect(centuryLabel(centuryOf(year))).toBe(expected)
})
