import { it, expect } from 'vitest'
import { findDuplicates } from '../duplicates'

it.each([
  ['Death and Spring', 'Death in Spring', 'Merce Rodoreda', 'Mercè Rodoreda'],
  ['Hadriana in All My Dreams', 'Hadriana in All My Dreams', 'René Depestre', 'Renee Depestre'],
  ['Young Torless', 'The Confusions of Young Törless', 'Robert Musil', 'Robert Musil'],
  ['The Hostage', 'The Hostage', 'Zayd Mutee’ Dammaj', 'Zayd Mutee Dammaj']
])('flags %s in either order and keeps the first occurrence', (title, variant, author, alternate) => {
  const book = { title, author }
  const other = { title: variant, author: alternate }
  expect(findDuplicates([other, book])).toEqual([{ book, other }])
  expect(findDuplicates([other], [book])).toEqual([{ book: other, other: book }])
})

it('keeps different plays, authors and unrelated works separate', () => {
  expect(findDuplicates([
    { title: 'Richard II', author: 'Shakespeare' },
    { title: 'Richard III', author: 'Shakespeare' },
    { title: 'Don Juan', author: 'Lord Byron' },
    { title: 'Don Juan', author: 'Moliere' },
    { title: 'The Hive', author: 'Wolfgang Koeppen' },
    { title: 'The Hothouse', author: 'Wolfgang Koeppen' }
  ])).toEqual([])
})
