export async function copyMarkdown(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text)

  const previous = document.activeElement
  const input = document.createElement('textarea')
  input.value = text
  document.body.append(input)
  try {
    input.select()
    if (!document.execCommand('copy')) throw new Error('Copy failed')
  } finally {
    input.remove()
    previous?.focus()
  }
}
