<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { findWorkMatches, prepareWork } from '../utils/workForm.js'
import { confirmDuplicates } from '../utils/duplicates.js'
import { allCountries, getGeoInfo } from '../utils/geography.js'
import { useLibraryStore } from './libraryStore.js'

const { book } = defineProps({ book: { type: Object, default: null } })
const emit = defineEmits(['close'])
const library = useLibraryStore()
const dialog = ref(null)
const error = ref('')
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

async function submit() {
  if (library.syncStatus !== 'synced') return
  const { work, error: validationError } = prepareWork({
    ...fields, tags: [...new Set(tags.value.split(';').map(tag => tag.trim()).filter(Boolean))],
  }, book?.id)
  error.value = validationError
  if (validationError || !confirmDuplicates(matches.value)) return
  if (await library.save(book ? 'edit' : 'add', [work])) emit('close')
  else error.value = 'The work could not be saved. Your entries are still here.'
}
</script>

<template>
  <dialog ref="dialog" class="work-editor" aria-labelledby="vue-editor-title" @cancel.prevent="close">
    <form @submit.prevent="submit">
      <header class="editor-head">
        <h2 id="vue-editor-title">{{ book ? 'Edit work' : 'Add work' }}</h2>
      </header>
      <div class="editor-body">
      <fieldset :disabled="library.syncStatus === 'saving'" class="row g-2">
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
      <p v-if="matches.length" role="status">Possible duplicate · {{ matches[0].other.title }}</p>
      <p v-if="error" role="alert">{{ error }}</p>
      </div>
      <footer class="editor-footer">
        <button type="button" class="btn btn-outline-secondary" :disabled="library.syncStatus === 'saving'" @click="close">Cancel</button>
        <button type="submit" class="btn canon-add" :disabled="library.syncStatus !== 'synced'">{{ book ? 'Save Changes' : 'Save work' }}</button>
      </footer>
    </form>
  </dialog>
</template>
