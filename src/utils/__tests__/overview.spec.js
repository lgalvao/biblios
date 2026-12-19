import { expect, it } from 'vitest'
import { matchesOverview, overviewGroups } from '../overview'

it('uses the same membership for chart bars, breakdowns and selection', () => {
  const books = ['North America', 'Central America', 'South America', 'Asia', 'Oceania'].map((continent, i) => ({
    continent, tags: ['tag', 'tag'], author: ' Writer ', originalLanguage: 'English',
    region: 'Region', category: 'Novel', year: ['1900', '1901', '', '2000', '320 BC'][i]
  }))
  const groups = overviewGroups(books)
  for (const group of Object.values(groups).flat()) {
    expect(books.filter(book => matchesOverview(book, group))).toHaveLength(group.count)
  }
  expect(groups.continent.map(g => g.count)).toEqual([3, 2])
  expect(groups.tag[0].count).toBe(5)
  expect(groups.period.filter(g => g.count).map(g => [g.label, g.count])).toEqual([
    ['Pre-1850', 1], ['1900-1924', 2], ['2000+', 1], ['Unknown', 1]
  ])
})
