// Comparison only. Never write these keys back to a title or author field.
export function catalogKey(value) {
  return (value ?? '').normalize('NFC').toLowerCase()
    .replace(/['’‘ʼ]/gu, '').trim().replace(/\s+/gu, ' ')
}

export function workKey(book) {
  return JSON.stringify([catalogKey(book.title), catalogKey(book.author)])
}
