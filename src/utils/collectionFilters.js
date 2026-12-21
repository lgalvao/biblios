import { matchesOverview } from './overview.js'
import { matchesAtlasQuery } from './collectionSearch.js'

export function filterCollection(searchResults, {
  atlasQuery, group, selectedCategory = 'all', filterCentury = 'all', filterRead = 'all',
  filterContinent = 'all', filterRegion = 'all', filterTag = 'all',
  selectedCountry, selectedLanguage, selectedAuthor, filterPagesDir, filterPagesVal, filterPagesValMax,
} = {}) {
  return searchResults.filter(({ book: b, century }) => {
    if (atlasQuery && !matchesAtlasQuery(b, atlasQuery)) return false
    if (group && !matchesOverview(b, group)) return false
    if (selectedCategory !== 'all' && b.category !== selectedCategory) return false
    if (filterCentury !== 'all' && century !== Number(filterCentury)) return false
    const matchesRead = filterRead === 'all' || (filterRead === 'read' && b.read) ||
      (filterRead === 'unread' && !b.read) ||
      (filterRead === 'progress' && !b.read && b.startedOn)
    const matchesContinent = filterContinent === 'all' || b.continent === filterContinent
    const matchesRegion = filterRegion === 'all' || b.region === filterRegion
    const matchesTag = filterTag === 'all' || (b.tags && b.tags.includes(filterTag))
    const matchesFilterCountry = !selectedCountry || b.country.toLowerCase() === selectedCountry.toLowerCase()
    const matchesFilterLang = !selectedLanguage || (b.originalLanguage && b.originalLanguage.toLowerCase() === selectedLanguage.toLowerCase())
    const matchesFilterAuthor = !selectedAuthor || (b.author && b.author.toLowerCase() === selectedAuthor.toLowerCase())

    let matchesPages = true
    if (filterPagesDir === 'under' && filterPagesVal) {
      const threshold = parseInt(filterPagesVal, 10)
      matchesPages = b.pages !== '' && b.pages !== null && b.pages !== undefined && b.pages < threshold
    } else if (filterPagesDir === 'over' && filterPagesVal) {
      const threshold = parseInt(filterPagesVal, 10)
      matchesPages = b.pages !== '' && b.pages !== null && b.pages !== undefined && b.pages > threshold
    } else if (filterPagesDir === 'between') {
      const minVal = filterPagesVal ? parseInt(filterPagesVal, 10) : null
      const maxVal = filterPagesValMax ? parseInt(filterPagesValMax, 10) : null
      const pages = (b.pages !== '' && b.pages !== null && b.pages !== undefined) ? parseInt(b.pages, 10) : null

      if (pages === null) {
        matchesPages = false
      } else {
        if (minVal !== null && pages < minVal) matchesPages = false
        if (maxVal !== null && pages > maxVal) matchesPages = false
      }
    }

    return matchesRead && matchesContinent && matchesRegion && matchesTag && matchesFilterCountry && matchesFilterLang && matchesFilterAuthor && matchesPages
  }).map(item => item.book)
}
