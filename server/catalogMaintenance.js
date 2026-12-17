import { additionalAliases } from '../src/utils/atlasDefaults.js'

// Keep the curated country label. The Atlas indexes this country under Cabo Verde.
export function completeCapeVerde(books, mappings) {
  const region = mappings.geoscheme.AF?.find(group => group['Western Africa']?.includes('Cabo Verde'))
  if (!region || (mappings.aliases['cape verde'] && mappings.aliases['cape verde'] !== 'Cabo Verde')) return []
  mappings.aliases['cape verde'] = 'Cabo Verde'
  const changed = books.filter(book => book.country === 'Cape Verde' && !book.region && !book.continent)
  for (const book of changed) {
    book.region = 'Western Africa'
    book.continent = 'Africa'
  }
  return changed
}

// Apply only to the original seed before initialization. Never run at startup.
// Check both title and original values so unrelated edits cannot be overwritten.
export function prepareSeed(books, mappings) {
  completeCapeVerde(books, mappings)
  const countries = new Set(Object.values(mappings.geoscheme)
    .flatMap(regions => regions.flatMap(group => Object.values(group).flat())))
  for (const [key, target] of Object.entries(additionalAliases)) {
    const current = mappings.aliases[key]
    if (countries.has(target) && (!current || (key === 'ivory coast' && current === "Côte d'Ivoire"))) {
      mappings.aliases[key] = target
    }
  }
  for (const book of books) {
    if (book.author === "Ngugi wa Thiong'o") book.author = 'Ngugi wa Thiong’o'
    if (book.author === "Flann O'Brien") book.author = 'Flann O’Brien'
    if (book.title === 'The Hostage' && book.author === 'Zayd Mutee Dammaj' && book.year === '1984') {
      book.author = 'Zayd Mutee’ Dammaj'
      if (book.originalLanguage === 'English') book.originalLanguage = 'Arabic'
    }
    if (book.title === 'Daphnis and Chloe' && book.author === 'Longus' && book.originalLanguage === 'und') {
      book.originalLanguage = 'Ancient Greek'
    }
    if (book.title === 'Father and Son' && book.author === 'Edmund Gosse' &&
        book.year === '1907' && book.category === 'Novel') book.category = 'Nonfiction'
  }
}
