<script setup>
import { defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { clearDraft, readDraft } from '../utils/workDraft.js'
import { exportCatalog, previewUpdates } from '../utils/catalogCsv.js'
import { downloadCsv } from '../utils/downloadText.js'
import CsvReview from './CsvReview.vue'
import WorkEditor from './WorkEditor.vue'
import CollectionView from './CollectionView.vue'
import { useLibraryStore } from './libraryStore.js'

const OverviewView = defineAsyncComponent(() => import('./OverviewView.vue'))
const AtlasView = defineAsyncComponent(() => import('./AtlasView.vue'))
const tabs = ['Collection', 'Overview', 'Atlas']
const activeTab = ref('Collection')
const visited = ref(new Set(['Collection']))
const selection = ref(null)

function activate(tab) {
  visited.value.add(tab)
  activeTab.value = tab
}

function openSelection(scope) {
  selection.value = scope
  activate('Collection')
}

const library = useLibraryStore()
const theme = ref(localStorage.getItem('books_library_theme') || 'dark')
document.documentElement.dataset.bsTheme = theme.value

const settings = ref(null)
const settingsSummary = ref(null)
const csvFile = ref(null)
const preview = ref(null)
const csvError = ref(false)
const notification = ref('')

function closeSettings() {
  settings.value.open = false
  settingsSummary.value.focus()
}

function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'light' : 'dark'
  localStorage.setItem('books_library_theme', theme.value)
  document.documentElement.dataset.bsTheme = theme.value
}

function exportFullCatalog() {
  closeSettings()
  downloadCsv(exportCatalog(library.books), 'biblios_catalog.csv')
}

function chooseCsv() {
  closeSettings()
  csvFile.value.click()
}

async function reviewCsv(event) {
  const file = event.target.files[0]
  event.target.value = ''
  if (!file) return
  csvError.value = false
  const pending = { name: file.name, updates: [], errors: [], loading: true }
  preview.value = pending
  const current = preview.value
  try {
    const result = previewUpdates(await file.text(), library.books)
    if (preview.value === current) preview.value = { name: file.name, ...result }
  } catch {
    if (preview.value === current) preview.value = { ...pending, loading: false, errors: ['Could not read this CSV.'] }
  }
}

function closePreview() {
  preview.value = null
  settingsSummary.value?.focus()
}

async function applyCsv(works) {
  if (await library.save('csvEdit', works)) {
    notification.value = 'Updated ' + works.length + ' works.'
    closePreview()
  } else csvError.value = true
}

const editorOpen = ref(false)
const editing = ref(null)
const draft = ref(null)
let checkedDraft = false
let editorTrigger

function openEditor(book = null) {
  editorTrigger = document.activeElement
  editing.value = book
  editorOpen.value = true
}

async function closeEditor() {
  clearDraft()
  draft.value = null
  editorOpen.value = false
  await nextTick()
  editorTrigger?.focus()
}

let controller

async function load() {
  controller?.abort()
  controller = new AbortController()
  const signal = controller.signal
  await library.load(signal)
  if (signal.aborted || checkedDraft || library.syncStatus !== 'synced') return
  checkedDraft = true
  draft.value = readDraft()
  if (draft.value) {
    editing.value = library.books.find(book => book.id === draft.value.base?.id) ?? null
    editorOpen.value = true
  }
}

onMounted(load)
onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <div class="app-container container-fluid px-md-4 py-2 py-md-3 vue-biblios">
    <p v-if="library.syncStatus === 'loading'" role="status">Loading collection…</p>
    <div v-else-if="['error', 'conflict'].includes(library.syncStatus)" role="alert" class="alert alert-danger">
      {{ library.syncStatus === 'conflict' ? 'The collection changed in another tab.' : 'Could not load the collection.' }}
      <button type="button" class="btn btn-outline-danger ms-2" @click="load">Retry</button>
    </div>
    <template v-else>
      <header class="canon-header">
        <div class="canon-brand"><div><h1>Biblios</h1><p>World Literary Canon</p></div></div>
        <dl class="canon-metrics" aria-label="Full collection">
          <div v-for="(value, label) in library.summary" :key="label">
            <dt>{{ label }}</dt>
            <dd>{{ value.toLocaleString('en-US') }}</dd>
          </div>
        </dl>
        <div class="d-flex align-items-center gap-2">
          <button type="button" class="btn canon-add text-nowrap" @click="openEditor()">Add work</button>
          <details ref="settings" class="catalog-tools" @keydown.esc.prevent="closeSettings">
            <summary ref="settingsSummary">Settings</summary>
            <div class="tools-panel shadow">
              <button type="button" @click="exportFullCatalog">Export full catalog CSV</button>
              <button type="button" @click="chooseCsv">Update works from CSV</button>
              <p class="small px-2">Keep ID and the fields to update. Use [CLEAR] to clear optional fields.</p>
              <button type="button" @click="toggleTheme">Use {{ theme === 'dark' ? 'light' : 'dark' }} theme</button>
            </div>
          </details>
        </div>
      </header>
      <nav class="canon-nav" aria-label="Main">
        <div class="canon-tabs">
          <button v-for="tab in tabs" :key="tab" type="button" :aria-current="activeTab === tab ? 'page' : undefined"
                  @click="activate(tab)">{{ tab }}</button>
        </div>
      </nav>
      <input ref="csvFile" type="file" hidden accept=".csv" aria-label="Choose CSV updates" @change="reviewCsv">
      <p v-if="notification" role="status">{{ notification }}</p>
      <main>
        <section v-show="activeTab === 'Collection'" aria-labelledby="vue-collection-heading">
          <h2 id="vue-collection-heading" class="visually-hidden">Collection</h2>
          <CollectionView :selection="selection" @edit="openEditor" />
        </section>
        <OverviewView v-if="visited.has('Overview')" v-show="activeTab === 'Overview'" @select="openSelection" />
        <AtlasView v-if="visited.has('Atlas')" v-show="activeTab === 'Atlas'" @select="openSelection" />
      </main>
    </template>
    <CsvReview v-if="preview" :preview="preview" :busy="library.syncStatus === 'saving'"
               :save-error="csvError" @close="closePreview" @apply="applyCsv" />
    <WorkEditor v-if="editorOpen" :book="editing" :draft="draft" @close="closeEditor" />
  </div>
</template>
