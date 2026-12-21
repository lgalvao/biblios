<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { prepareBatch } from '../utils/batchReview.js'
import { findWorkMatches, prepareWork } from '../utils/workForm.js'
import { confirmDuplicates } from '../utils/duplicates.js'
import { allCountries, getGeoInfo } from '../utils/geography.js'
import { useLibraryStore } from './libraryStore.js'

const { book } = defineProps({ book: { type: Object, default: null } })
const emit = defineEmits(['close'])
const library = useLibraryStore()
const dialog = ref(null)
const error = ref('')
const mode = ref('single')
const text = ref('')
const batchCategory = ref('')
const reviewing = ref(false)
const batchInput = ref(null)
const reviewHeading = ref(null)
const batch = computed(() => prepareBatch(text.value, batchCategory.value, library.books))
const batchBlocked = computed(() => ['invalid', 'empty'].includes(batch.value.status))

const fields = reactive({
  title: '', author: '', year: '', country: '', region: '', continent: '',
  originalLanguage: '', pages: '', category: '', description: '', read: false,
  startedOn: '', finishedOn: '', ...book,
})
const tags = ref(book?.tags?.join('; ') ?? '')
const categories = computed(() => [...new Set([
  'Novel', 'Novella', 'Nonfiction', 'Stories', 'Essays', 'Drama', 'Long verse', book?.category,
].filter(Boolean))])
const matches = computed(() => findWorkMatches(fields.title, fields.author, library.books, book))

onMounted(() => {
  if (dialog.value.showModal) dialog.value.showModal()
  else dialog.value.open = true
})

function updateCountry() {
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
  if (library.syncStatus !== 'saving') emit('close')
}

async function setMode(nextMode) {
  mode.value = nextMode
  reviewing.value = false
  error.value = ''
  await nextTick()
  if (nextMode === 'batch') batchInput.value?.focus()
  else dialog.value.querySelector('[autofocus]')?.focus()
}

async function save(action, works) {
  if (await library.save(action, works)) emit('close')
  else error.value = 'The work could not be saved. Your entries are still here.'
}

async function saveBatch(works) {
  if (library.syncStatus !== 'synced' || batchBlocked.value || !works.length) return
  await save('add', works)
}

async function submit() {
  if (library.syncStatus !== 'synced') return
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
    ...fields, tags: [...new Set(tags.value.split(';').map(tag => tag.trim()).filter(Boolean))],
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
      <fieldset v-if="mode === 'single'" :disabled="library.syncStatus === 'saving'" class="row g-2">
        <label v-for="[field, label] in [['title', 'Title'], ['author', 'Author'], ['year', 'Publication year']]"
               :key="field" class="col-md-6">{{ label }}
          <input v-model="fields[field]" class="form-control" required :autofocus="field === 'title'">
        </label>
        <label class="col-md-6">Country
          <input v-model="fields.country" class="form-control" list="vue-countries" required @input="updateCountry">
          <datalist id="vue-countries"><option v-for="country in allCountries" :key="country" :value="country" /></datalist>
        </label>
        <label class="col-md-6">Region <input v-model="fields.region" class="form-control"></label>
        <label class="col-md-6">Continent <input v-model="fields.continent" class="form-control" required></label>
        <label class="col-md-6">Original language <input v-model="fields.originalLanguage" class="form-control"></label>
        <label class="col-md-6">Pages <input v-model="fields.pages" type="number" min="1" class="form-control"></label>
        <label class="col-md-6">Category
          <select v-model="fields.category" class="form-select">
            <option value="">Select Category</option>
            <option v-for="category in categories" :key="category">{{ category }}</option>
          </select>
        </label>
        <label class="col-md-6">Tags <input v-model="tags" class="form-control" placeholder="Separate tags with semicolons"></label>
        <label class="col-12">Description <textarea v-model="fields.description" class="form-control" /></label>
        <label class="col-md-6">Started on <input v-model="fields.startedOn" :max="fields.finishedOn || undefined" type="date" class="form-control"></label>
        <label class="col-md-6">Finished on <input :value="fields.finishedOn" :min="fields.startedOn || undefined" type="date" @input="updateFinish" class="form-control"></label>
        <label class="col-12"><input :checked="fields.read" type="checkbox" @change="updateRead"> Mark as read</label>
      </fieldset>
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
      </div>
      <footer class="editor-footer">
        <button type="button" class="btn btn-outline-secondary" :disabled="library.syncStatus === 'saving'" @click="close">Cancel</button>
        <template v-if="mode === 'batch' && reviewing">
          <button type="button" class="btn btn-outline-secondary" :disabled="library.syncStatus === 'saving'" @click="setMode('batch')">Go Back &amp; Edit</button>
          <button v-if="batch.unique.length" type="button" class="btn btn-outline-primary" :disabled="library.syncStatus !== 'synced'" @click="saveBatch(batch.unique)">
            Add Non-Duplicates Only ({{ batch.unique.length }})
          </button>
          <button type="button" class="btn canon-add" :disabled="library.syncStatus !== 'synced'" @click="saveBatch(batch.entries)">
            Add All Anyway ({{ batch.entries.length }})
          </button>
        </template>
        <button v-else type="submit" class="btn canon-add" :disabled="library.syncStatus !== 'synced' || (mode === 'batch' && batchBlocked)">
          {{ mode === 'batch' ? (batch.duplicates.length && !batchBlocked ? 'Review Batch' : 'Add Batch') : (book ? 'Save Changes' : 'Save work') }}
        </button>
      </footer>
    </form>
  </dialog>
</template>
