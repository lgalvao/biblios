<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { recoverFields, storeDraft } from '../utils/workDraft.js'
import { workMetadata } from '../utils/workMetadata.js'
import { catalogKey } from '../utils/catalogKeys.js'
import { prepareBatch } from '../utils/batchReview.js'
import { findWorkMatches, prepareWork } from '../utils/workForm.js'
import { confirmDuplicates } from '../utils/duplicates.js'
import { allCountries, allContinents, allRegions, getGeoInfo } from '../utils/geography.js'
import { useLibraryStore } from './libraryStore.js'

const { book, draft } = defineProps({
  book: { type: Object, default: null },
  draft: { type: Object, default: null },
})
const emit = defineEmits(['close'])
const library = useLibraryStore()
const dialog = ref(null)
const error = ref('')
const metadataStatus = ref('')
const loadingMetadata = ref(false)
const suggested = reactive({})
const authorSources = new Set()
const manualFields = new Set()
let lookup
const mode = ref(draft?.mode ?? 'single')
const text = ref(draft?.batchText ?? '')
const batchCategory = ref(draft?.batchCategory ?? '')
const { fields: initial, conflicts } = recoverFields(draft, book)
const reviewed = ref(false)
const needsReview = computed(() => conflicts.length > 0 && !reviewed.value)
const dirty = ref(!!draft)
const stored = ref(!!draft)
const saving = computed(() => library.syncStatus === 'saving')
const blocked = computed(() => library.syncStatus !== 'synced' || needsReview.value || loadingMetadata.value)
const reviewing = ref(false)
const batchInput = ref(null)
const reviewHeading = ref(null)
const batch = computed(() => prepareBatch(text.value, batchCategory.value, library.books))
const batchBlocked = computed(() => ['invalid', 'empty'].includes(batch.value.status))

const fields = reactive({
  title: '', author: '', year: '', country: '', region: '', continent: '',
  originalLanguage: '', pages: '', category: '', description: '', read: false,
  startedOn: '', finishedOn: '', ...book, ...initial,
})
const tags = ref([...(initial.tags ?? [])])
const tagInput = ref(draft?.tagInput ?? '')
const tagValues = computed(() => tags.value)
const authors = computed(() => [...new Set(library.books.map(work => work.author).filter(Boolean))]
  .sort((a, b) => a.localeCompare(b)))
const languages = computed(() => [...new Set(library.books.map(work => work.originalLanguage).filter(Boolean))]
  .sort((a, b) => a.localeCompare(b)))
const tagOptions = computed(() => [...new Set(library.books.flatMap(work => work.tags || []))]
  .filter(tag => tag && !tags.value.includes(tag)).sort((a, b) => a.localeCompare(b)))

function persistDraft() {
  if (!dirty.value) return
  stored.value = storeDraft({
    mode: mode.value,
    batchText: text.value,
    batchCategory: batchCategory.value,
    base: needsReview.value ? draft.base : (book ?? draft?.base ?? null),
    fields: { ...fields, tags: [...tagValues.value] },
    tagInput: tagInput.value,
  })
}

function addTag() {
  const tag = tagInput.value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '')
  if (tag && !tags.value.includes(tag)) tags.value = [...tags.value, tag]
  tagInput.value = ''
}

function removeTag(tag) {
  tags.value = tags.value.filter(value => value !== tag)
}

watch([fields, tags, tagInput, text, batchCategory], () => {
  dirty.value = true
  persistDraft()
}, { flush: 'sync' })
watch([mode, reviewed], persistDraft, { flush: 'sync' })
const categories = computed(() => [...new Set([
  'Novel', 'Novella', 'Nonfiction', 'Stories', 'Essays', 'Drama', 'Long verse', book?.category,
].filter(Boolean))])
const matches = computed(() => findWorkMatches(fields.title, fields.author, library.books, book))

onMounted(() => {
  if (dialog.value.showModal) dialog.value.showModal()
  else dialog.value.open = true
  if (mode.value === 'batch') batchInput.value?.focus()
})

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

function updateCountry() {
  for (const field of ['country', 'region', 'continent']) manualEdit(field)
  const geo = getGeoInfo(fields.country.trim())
  fields.region = geo.region
  fields.continent = geo.continent
}

function updateRead(event) {
  if (!event.target.checked && fields.finishedOn) {
    if (!window.confirm('Mark as unread and clear the finish date?')) {
      event.target.checked = true
      return
    }
    fields.finishedOn = ''
  }
  fields.read = event.target.checked
}

function updateFinish(event) {
  fields.finishedOn = event.target.value
  if (fields.finishedOn) fields.read = true
}

function close() {
  if (!saving.value && (!dirty.value || window.confirm('Discard unsaved changes?'))) emit('close')
}

async function setMode(nextMode) {
  cancelLookup()
  mode.value = nextMode
  reviewing.value = false
  error.value = ''
  await nextTick()
  if (nextMode === 'batch') batchInput.value?.focus()
  else dialog.value.querySelector('[autofocus]')?.focus()
}

async function save(action, works) {
  persistDraft()
  if (await library.save(action, works)) emit('close')
  else error.value = 'The work could not be saved. Your entries are still here.'
}

async function saveBatch(works) {
  if (blocked.value || batchBlocked.value || !works.length) return
  await save('add', works)
}

function reloadDraft() { window.location.reload() }

async function submit() {
  if (blocked.value) return
  if (mode.value === 'batch') {
    if (batchBlocked.value || reviewing.value) return
    if (batch.value.status === 'review') {
      reviewing.value = true
      await nextTick()
      reviewHeading.value?.focus()
    } else await saveBatch(batch.value.entries)
    return
  }
  const { work, error: validationError } = prepareWork({
    ...fields, tags: tagValues.value,
  }, book?.id)
  error.value = validationError
  if (validationError || !confirmDuplicates(matches.value)) return
  await save(book ? 'edit' : 'add', [work])
}
</script>

<template>
  <dialog ref="dialog" class="work-editor" aria-labelledby="vue-editor-title" @cancel.prevent="close">
    <form @submit.prevent="submit">
      <header class="editor-head">
        <h2 id="vue-editor-title">{{ book ? 'Edit work' : 'Add work' }}</h2>
        <div v-if="!book" class="editor-modes" role="group" aria-label="Entry mode">
          <button type="button" :aria-pressed="mode === 'single'" :disabled="library.syncStatus === 'saving'" @click="setMode('single')">Single work</button>
          <button type="button" :aria-pressed="mode === 'batch'" :disabled="library.syncStatus === 'saving'" @click="setMode('batch')">Batch add</button>
        </div>
      </header>
      <div class="editor-body">
      <p v-if="draft" class="small">{{ draft.base && !book ? 'This work was deleted. Saving will create a new work.' : 'Draft recovered from this tab.' }}</p>
      <p v-if="dirty && !stored" role="status">Draft storage unavailable. Copy your changes before reloading.</p>
      <section v-if="conflicts.length" class="alert alert-warning" aria-label="Conflicting edits">
        <p>These fields changed in both tabs.</p>
        <ul>
          <li v-for="field in conflicts" :key="field">
            {{ field }} · Saved: {{ book[field] }} · Draft: {{ fields[field] }}
          </li>
        </ul>
        <label><input v-model="reviewed" type="checkbox"> I reviewed the differences and want to save the form values.</label>
      </section>
      <fieldset v-if="mode === 'single'" :disabled="library.syncStatus === 'saving'" class="row g-2" @input="cancelLookup">
        <label v-for="[field, label] in [['title', 'Title'], ['author', 'Author'], ['year', 'Publication year']]"
               :key="field" class="col-md-6">{{ label }}
          <input :value="fields[field]" :aria-label="label" class="form-control" required :autofocus="field === 'title'"
                 :aria-describedby="suggested[field] ? 'vue-suggestion-' + field : undefined"
                 :list="field === 'author' ? 'vue-authors' : undefined"
                 @input="updateIdentity(field, $event.target.value)">
          <small v-if="suggested[field]" :id="'vue-suggestion-' + field">Suggested</small>
        </label>
        <datalist id="vue-authors" data-testid="author-suggestions">
          <option v-for="author in authors" :key="author" :value="author" />
        </datalist>
        <label class="col-md-6">Country
          <input v-model="fields.country" class="form-control" list="vue-countries" required @input="updateCountry">
          <datalist id="vue-countries" data-testid="country-suggestions"><option v-for="country in allCountries" :key="country" :value="country" /></datalist>
        </label>
        <label class="col-md-6">Region <input v-model="fields.region" class="form-control" list="vue-regions" @input="manualEdit('region')">
          <datalist id="vue-regions" data-testid="region-suggestions"><option v-for="region in allRegions" :key="region" :value="region" /></datalist>
        </label>
        <label class="col-md-6">Continent <input v-model="fields.continent" class="form-control" list="vue-continents" @input="manualEdit('continent')" required>
          <datalist id="vue-continents" data-testid="continent-suggestions"><option v-for="continent in allContinents" :key="continent" :value="continent" /></datalist>
        </label>
        <label class="col-md-6">Original language <input v-model="fields.originalLanguage" class="form-control" list="vue-languages" @input="manualEdit('originalLanguage')">
          <datalist id="vue-languages" data-testid="language-suggestions"><option v-for="language in languages" :key="language" :value="language" /></datalist>
        </label>
        <label class="col-md-6">Pages <input v-model="fields.pages" @input="manualEdit('pages')" type="number" min="1" class="form-control"></label>
        <label class="col-md-6">Category
          <select v-model="fields.category" class="form-select">
            <option value="">Select Category</option>
            <option v-for="category in categories" :key="category">{{ category }}</option>
          </select>
        </label>
        <div class="col-md-6">
          <label for="vue-tag-input" class="form-label">Tags</label>
          <div class="input-group input-group-sm">
            <input id="vue-tag-input" v-model="tagInput" class="form-control"
                   list="vue-tags" placeholder="Add tag (e.g. classic, biography)..." @keydown.enter.prevent="addTag">
            <datalist id="vue-tags" data-testid="tag-suggestions"><option v-for="tag in tagOptions" :key="tag" :value="tag" /></datalist>
            <button type="button" class="btn btn-outline-secondary" @click="addTag">Add</button>
          </div>
          <div class="d-flex flex-wrap gap-2 mt-2">
            <span v-for="tag in tags" :key="tag" class="badge bg-secondary text-white d-flex align-items-center gap-2 py-1 px-2 rounded-pill">
              <span>#{{ tag }}</span>
              <button type="button" class="btn-close btn-close-white p-0" :aria-label="'Remove tag ' + tag"
                      @click="removeTag(tag)">×</button>
            </span>
          </div>
        </div>
        <label class="col-12">Description <textarea v-model="fields.description" @input="manualEdit('description')" class="form-control" /></label>
        <label class="col-md-6">Started on <input v-model="fields.startedOn" :max="fields.finishedOn || undefined" type="date" class="form-control"></label>
        <label class="col-md-6">Finished on <input :value="fields.finishedOn" :min="fields.startedOn || undefined" type="date" @input="updateFinish" class="form-control"></label>
        <label class="col-12"><input :checked="fields.read" type="checkbox" @change="updateRead"> Mark as read</label>
      </fieldset>
      <div v-if="mode === 'single'" class="editor-lookup mt-2">
        <button type="button" class="btn btn-outline-secondary"
                :disabled="loadingMetadata || saving || (!fields.title.trim() && !fields.author.trim())" @click="fetchMetadata">
          {{ loadingMetadata ? 'Fetching…' : 'Fetch Metadata' }}
        </button>
        <button v-if="Object.keys(suggested).length" type="button" class="btn btn-outline-secondary" @click="undoMetadata">Undo suggestions</button>
        <p v-if="metadataStatus" role="status">{{ metadataStatus }}</p>
        <p v-for="field in ['country', 'region', 'continent', 'originalLanguage', 'pages', 'description'].filter(name => suggested[name])"
           :key="field" class="small">{{ field }} · Suggested</p>
      </div>
      <p v-if="mode === 'single' && matches.length" role="status">Possible duplicate · {{ matches[0].other.title }}</p>
      <template v-if="mode === 'batch'">
        <section v-if="reviewing" aria-labelledby="vue-batch-review">
          <h3 id="vue-batch-review" ref="reviewHeading" tabindex="-1">Duplicate Books Detected</h3>
          <table class="table">
            <thead><tr><th scope="col">Line</th><th scope="col">Title</th><th scope="col">Author</th><th scope="col">Possible match</th></tr></thead>
            <tbody>
              <tr v-for="match in batch.duplicates" :key="match.lineNumber">
                <td>{{ match.lineNumber }}</td><td>{{ match.book.title }}</td>
                <td>{{ match.book.author }}</td><td>{{ match.other.title }} — {{ match.other.author }}</td>
              </tr>
            </tbody>
          </table>
        </section>
        <fieldset v-else :disabled="library.syncStatus === 'saving'">
          <label for="vue-batch-input">Works</label>
          <p id="vue-batch-help">Paste one work per line. Pages, language and category are optional.</p>
          <textarea id="vue-batch-input" ref="batchInput" v-model="text" rows="8" class="form-control"
                    :aria-invalid="batch.status === 'invalid'" aria-describedby="vue-batch-help vue-batch-summary" />
          <label>Category for all
            <select v-model="batchCategory" class="form-select">
              <option value="">Leave blank</option>
              <option v-for="category in categories" :key="category">{{ category }}</option>
            </select>
          </label>
          <p id="vue-batch-summary" role="status">
            {{ batch.entries.length }} {{ batch.entries.length === 1 ? 'valid entry' : 'valid entries' }}
            <template v-if="batch.duplicates.length">
              · Possible duplicates on {{ batch.duplicates.length === 1 ? 'line' : 'lines' }} {{ batch.duplicates.map(match => match.lineNumber).join(', ') }}.
            </template>
          </p>
          <p v-if="batch.invalid.length" role="alert">Check the format and page count on {{ batch.invalid.length === 1 ? 'line' : 'lines' }} {{ batch.invalid.join(', ') }}.</p>
        </fieldset>
      </template>
      <p v-if="error" role="alert">{{ error }}</p>
      <button v-if="stored && ['conflict', 'error'].includes(library.syncStatus)" type="button"
              class="btn btn-outline-secondary" @click="reloadDraft">Reload and recover draft</button>
      </div>
      <footer class="editor-footer">
        <button type="button" class="btn btn-outline-secondary" :disabled="library.syncStatus === 'saving'" @click="close">Cancel</button>
        <template v-if="mode === 'batch' && reviewing">
          <button type="button" class="btn btn-outline-secondary" :disabled="library.syncStatus === 'saving'" @click="setMode('batch')">Go Back &amp; Edit</button>
          <button v-if="batch.unique.length" type="button" class="btn btn-outline-primary" :disabled="blocked" @click="saveBatch(batch.unique)">
            Add Non-Duplicates Only ({{ batch.unique.length }})
          </button>
          <button type="button" class="btn canon-add" :disabled="blocked" @click="saveBatch(batch.entries)">
            Add All Anyway ({{ batch.entries.length }})
          </button>
        </template>
        <button v-else type="submit" class="btn canon-add" :disabled="blocked || (mode === 'batch' && batchBlocked)">
          {{ mode === 'batch' ? (batch.duplicates.length && !batchBlocked ? 'Review Batch' : 'Add Batch') : (book ? 'Save Changes' : 'Save work') }}
        </button>
      </footer>
    </form>
  </dialog>
</template>
