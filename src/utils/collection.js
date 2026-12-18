const ukNames = new Set(['england', 'scotland', 'wales', 'northern ireland', 'united kingdom',
  'uk', 'united kingdom of great britain and northern ireland'])

export function collectionCountry(country) {
  const name = country?.trim() || ''
  return ukNames.has(name.toLowerCase()) ? 'UK' : name
}

export function collectionSummary(books) {
  const count = select => new Set(books.map(select).filter(Boolean)).size
  return {
    Works: books.length,
    Authors: count(b => b.author?.trim()),
    Countries: count(b => collectionCountry(b.country)),
    Languages: count(b => b.originalLanguage?.trim().toLowerCase())
  }
}
