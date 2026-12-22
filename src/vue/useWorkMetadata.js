import { onBeforeUnmount, reactive, ref } from 'vue'
import { workMetadata } from '../utils/workMetadata.js'
import { catalogKey } from '../utils/catalogKeys.js'
import { getGeoInfo } from '../utils/geography.js'

export function useWorkMetadata(fields, library, error) {
  const metadataStatus = ref('')
  const loadingMetadata = ref(false)
  const suggested = reactive({})
  const authorSources = new Set()
  const manualFields = new Set()
  let lookup

  function cancelLookup() {
    lookup?.abort()
    lookup = null
    loadingMetadata.value = false
  }

  onBeforeUnmount(cancelLookup)

  function manualEdit(field) {
    cancelLookup()
    if (!field) return
    manualFields.add(field)
    authorSources.delete(field)
    delete suggested[field]
  }

  function suggestFromAuthor(author, apply) {
    const key = catalogKey(author)
    const books = key ? library.books.filter(work => catalogKey(work.author) === key) : []
    const countries = [...new Set(books.map(work => work.country).filter(Boolean))]
    const languages = [...new Set(books.map(work => work.originalLanguage).filter(Boolean))]
    const match = countries.length === 1 ? books.find(work => work.country === countries[0]) : null
    const geo = getGeoInfo(match?.country || '')
    function suggest(field, value) {
      if (manualFields.has(field) || (String(fields[field] ?? '').trim() && !authorSources.has(field))) return
      apply(field, value || '')
      if (value) authorSources.add(field)
      else authorSources.delete(field)
    }
    suggest('country', match?.country)
    const useGeography = authorSources.has('country') && match
    suggest('region', useGeography && (match.region || geo.region))
    suggest('continent', useGeography && (match.continent || geo.continent))
    suggest('originalLanguage', languages.length === 1 && languages[0])
  }

  function updateIdentity(field, value) {
    manualEdit(field)
    fields[field] = value
    if (field === 'author') suggestFromAuthor(value, (name, suggestion) => {
      delete suggested[name]
      fields[name] = suggestion
    })
  }

  async function fetchMetadata() {
    if (loadingMetadata.value || (!fields.title.trim() && !fields.author.trim())) return
    const controller = new AbortController()
    lookup = controller
    loadingMetadata.value = true
    metadataStatus.value = ''
    error.value = ''
    try {
      const match = await workMetadata(fields.title.trim(), fields.author.trim(), !fields.description.trim(), controller.signal)
      if (controller.signal.aborted) return
      let changed = false
      function apply(field, value) {
        if (fields[field] === value) return
        suggested[field] ??= { value: fields[field], fromAuthor: authorSources.has(field) }
        fields[field] = value
        changed = true
      }
      if (!fields.title.trim() && match.title) apply('title', match.title)
      if (!fields.author.trim() && match.author) {
        apply('author', match.author)
        suggestFromAuthor(match.author, apply)
      }
      for (const [field, value] of [
        ['year', match.year], ['pages', match.pages], ['originalLanguage', match.language], ['description', match.description],
      ]) {
        if (!String(fields[field] ?? '').trim() && value) apply(field, String(value))
      }
      metadataStatus.value = changed ? 'Review the suggested fields.' : 'Match found with no new values.'
    } catch (cause) {
      if (!controller.signal.aborted) error.value = cause.message
    } finally {
      if (lookup === controller) cancelLookup()
    }
  }

  function undoMetadata() {
    cancelLookup()
    for (const [field, { value, fromAuthor }] of Object.entries(suggested)) {
      fields[field] = value
      if (fromAuthor) authorSources.add(field)
      else authorSources.delete(field)
      delete suggested[field]
    }
    metadataStatus.value = 'Metadata suggestions undone.'
  }

  return { metadataStatus, loadingMetadata, suggested, cancelLookup, manualEdit, updateIdentity, fetchMetadata, undoMetadata }
}
