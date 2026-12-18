const olLangMap = {
  eng: 'English',
  spa: 'Spanish',
  por: 'Portuguese',
  fra: 'French',
  fre: 'French',
  deu: 'German',
  ger: 'German',
  ita: 'Italian',
  rus: 'Russian',
  zho: 'Chinese',
  chi: 'Chinese',
  jpn: 'Japanese',
  ara: 'Arabic',
  lat: 'Latin',
  grc: 'Ancient Greek',
  ell: 'Greek',
  gre: 'Greek',
  nld: 'Dutch',
  dut: 'Dutch',
  swe: 'Swedish',
  nor: 'Norwegian',
  dan: 'Danish',
  pol: 'Polish',
  ces: 'Czech',
  cze: 'Czech',
  hun: 'Hungarian',
  fin: 'Finnish',
  tur: 'Turkish',
  heb: 'Hebrew',
  hin: 'Hindi',
  san: 'Sanskrit'
};

async function lookup(url, signal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('The catalog could not be reached.')
  return response.json()
}

export async function workMetadata(title, author, includeDescription, signal) {
  const query = new URLSearchParams()
  if (title) query.set('title', title)
  if (author) query.set('author', author)
  query.set('fields', 'key,title,author_name,first_publish_year,number_of_pages_median,language')
  query.set('limit', '1')
  const result = await lookup('https://openlibrary.org/search.json?' + query, signal)
  const match = result.docs?.[0]
  if (!match) throw new Error('No match found. Try another title or author.')
  // Edition languages and places of publication do not establish the work’s origin.
  const language = match.language?.length === 1 ? match.language[0] : ''
  const suggestion = {
    title: match.title, author: match.author_name?.[0], year: match.first_publish_year,
    pages: match.number_of_pages_median, language: olLangMap[language] || language
  }
  if (!includeDescription) return suggestion
  if (match.key?.startsWith('/works/')) {
    const work = await lookup('https://openlibrary.org' + match.key + '.json', signal).catch(() => null)
    const text = work?.description?.value ?? work?.description
    if (typeof text === 'string') suggestion.description = text.trim()
  }
  if (!suggestion.description && !signal.aborted) {
    const terms = [title || suggestion.title, author || suggestion.author]
      .map((value, index) => value && (index ? 'inauthor:' : 'intitle:') + encodeURIComponent(value))
      .filter(Boolean).join('+')
    if (!terms) return suggestion
    const fallback = await lookup('https://www.googleapis.com/books/v1/volumes?q=' + terms + '&maxResults=1', signal)
      .catch(() => null)
    const volume = fallback?.items?.[0]?.volumeInfo
    if (typeof volume?.description === 'string') {
      suggestion.description = volume.description.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').trim()
    }
    suggestion.pages ||= volume?.pageCount
  }
  return suggestion
}
