<script setup>
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { clearDraft, readDraft } from '../utils/workDraft.js'
import { exportCatalog, previewUpdates } from '../utils/catalogCsv.js'
import { downloadCsv } from '../utils/downloadText.js'
import { BookOpen, Download, Map, Moon, Plus, Settings, Sun, Upload } from '@lucide/vue'
import CsvReview from './CsvReview.vue'
import WorkEditor from './WorkEditor.vue'
import CollectionView from './CollectionView.vue'
import MappingsEditor from './MappingsEditor.vue'
import { useLibraryStore } from './libraryStore.js'

const OverviewView = defineAsyncComponent(() => import('./OverviewView.vue'))
const AtlasView = defineAsyncComponent(() => import('./AtlasView.vue'))
const tabs = ['Collection', 'Overview', 'Atlas']
const activeTab = ref('Collection')
const visited = ref(new Set(['Collection']))
const selection = ref(null)
const selectionOrigin = ref(null)
const selectedCategory = ref('all')
const overviewPane = ref(null)
const collectionView = ref(null)
const categoryOptions = computed(() => [...new Set(library.books.map(book => book.category).filter(Boolean))].sort())

async function activate(tab) {
  const origin = selectionOrigin.value
  if (origin?.tab === tab) {
    selectionOrigin.value = null
    selection.value = null
    selectedCategory.value = origin.category
    activeTab.value = tab
    await nextTick()
    origin.trigger?.focus({ preventScroll: true })
    if (origin.tab === 'Overview') overviewPane.value.scrollTop = origin.scroll
    else if (window.scrollY !== origin.scroll) window.scrollTo({ top: origin.scroll, behavior: 'instant' })
    return
  }
  if (tab === 'Collection') collectionView.value?.collapseDetails()
  visited.value.add(tab)
  activeTab.value = tab
}

function openSelection(scope) {
  selectionOrigin.value = {
    tab: activeTab.value,
    category: selectedCategory.value,
    trigger: document.activeElement,
    scroll: activeTab.value === 'Overview' ? overviewPane.value?.scrollTop ?? 0 : window.scrollY,
  }
  if (scope.category) selectedCategory.value = scope.category
  selection.value = scope
  activate('Collection')
}

function returnToOrigin() {
  if (selectionOrigin.value) activate(selectionOrigin.value.tab)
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
const notificationType = ref('primary')
let notificationTimeout
const lastDeletedWork = ref(null)
const restoreFocusId = ref(null)
const undoButton = ref(null)
const mappingReviewRequired = ref(false)
const mappingReviewVersion = ref(0)

function showNotification(message, type = 'primary') {
  clearTimeout(notificationTimeout)
  notification.value = message
  notificationType.value = type
  notificationTimeout = setTimeout(() => {
    notification.value = ''
    notificationTimeout = null
  }, 4500)
}

function openMappings() {
  closeSettings()
  activeTab.value = 'Mappings'
}

function mappingSaved(success) {
  if (success) mappingReviewRequired.value = false
  showNotification(success
    ? 'Region mappings saved and synced successfully!'
    : 'Could not save region mappings. Your pending changes are still here.')
}

async function deleteWork(book) {
  if (!await library.save('delete', [{ id: book.id }])) return
  lastDeletedWork.value = book
  showNotification(`Deleted "${book.title}".`, 'danger')
  await nextTick()
  undoButton.value?.focus({ preventScroll: true })
}

async function undoDelete() {
  const book = lastDeletedWork.value
  if (!book || !await library.save('restore', [book])) return
  lastDeletedWork.value = null
  restoreFocusId.value = book.id
  showNotification(`Restored "${book.title}".`)
}

function restoreFocusComplete() {
  restoreFocusId.value = null
}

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
    const csvText = await file.text()
    const result = previewUpdates(csvText, library.books)
    if (preview.value === current) preview.value = { name: file.name, csvText, ...result }
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : 'Could not read this CSV.'
    if (preview.value === current) preview.value = { ...pending, loading: false, errors: [message] }
  }
}

function closePreview() {
  preview.value = null
  settingsSummary.value?.focus()
}

async function applyCsv(works) {
  if (await library.save('csvEdit', works)) {
    showNotification('Updated ' + works.length + ' works.')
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
const isReloading = ref(false)

async function load() {
  controller?.abort()
  controller = new AbortController()
  const signal = controller.signal
  const reviewMappingsAfterReload = library.loaded && ['error', 'conflict'].includes(library.syncStatus) && activeTab.value === 'Mappings'
  isReloading.value = true
  try {
    await library.load(signal)
  } finally {
    if (!signal.aborted) isReloading.value = false
  }
  if (signal.aborted) return
  if (library.syncStatus === 'synced') {
    csvError.value = false
    if (preview.value?.csvText) {
      const { name, csvText } = preview.value
      preview.value = { name, csvText, ...previewUpdates(csvText, library.books) }
    }
    if (reviewMappingsAfterReload) {
      mappingReviewRequired.value = true
      mappingReviewVersion.value += 1
    }
  }
  if (checkedDraft || library.syncStatus !== 'synced') return
  checkedDraft = true
  draft.value = readDraft()
  if (draft.value) {
    editing.value = library.books.find(book => book.id === draft.value.base?.id) ?? null
    editorOpen.value = true
  }
}

onMounted(load)
onBeforeUnmount(() => {
  controller?.abort()
  clearTimeout(notificationTimeout)
})
</script>

<template>
  <div class="app-container container-fluid px-md-4 py-2 py-md-3 vue-biblios"
       data-testid="vue-application"
       :class="{ 'atlas-page': activeTab === 'Atlas', 'browse-page': !['Atlas', 'Mappings'].includes(activeTab) }"
       :aria-busy="library.syncStatus === 'saving'" :inert="library.syncStatus === 'saving'">
    <p v-if="!library.loaded && library.syncStatus === 'loading'" role="status">Loading collection…</p>
    <div v-else-if="!library.loaded && ['error', 'conflict'].includes(library.syncStatus)" role="alert" class="alert alert-danger">
      {{ library.syncStatus === 'conflict' ? 'The collection changed in another tab.' : 'Could not load the collection.' }}
      <button type="button" class="btn btn-outline-danger ms-2" :disabled="isReloading" @click="load">
        {{ isReloading ? 'Retrying…' : 'Retry' }}
      </button>
    </div>
    <template v-else>
      <header class="canon-header">
        <div class="canon-brand">
          <BookOpen :size="32" :stroke-width="1.4" aria-hidden="true" />
          <div><h1>Biblios</h1><p>World Literary Canon</p></div>
        </div>
        <dl class="canon-metrics" aria-label="Full collection">
          <div v-if="selectedCategory !== 'all'" class="metric-scope">
            <dt>Full canon</dt><dd class="visually-hidden">All categories</dd>
          </div>
          <div v-for="(value, label) in library.summary" :key="label">
            <dt>{{ label }}</dt>
            <dd>{{ value.toLocaleString('en-US') }}</dd>
          </div>
        </dl>
        <div class="d-flex align-items-center gap-2">
          <button type="button" class="btn canon-add text-nowrap" @click="openEditor()"><Plus :size="16" aria-hidden="true" />Add work</button>
          <details ref="settings" class="catalog-tools" @keydown.esc.prevent="closeSettings"
                   @blur="event => { if (!event.currentTarget.contains(event.relatedTarget)) settings.open = false }">
            <summary ref="settingsSummary" aria-label="Settings" title="Settings"><Settings :size="19" aria-hidden="true" /></summary>
            <div class="tools-panel shadow">
              <div class="tools-heading">Collection tools</div>
              <button type="button" @click="openMappings"><Map :size="16" aria-hidden="true" />Atlas Editor</button>
              <button type="button" aria-describedby="vue-catalog-csv-scope" @click="exportFullCatalog">
                <Download :size="16" aria-hidden="true" />Export full catalog CSV
              </button>
              <div id="vue-catalog-csv-scope" class="small text-body-secondary px-2 pb-2">
                Includes IDs. Keep ID and the fields to update.
              </div>
              <button type="button" @click="chooseCsv"><Upload :size="16" aria-hidden="true" />Update works from CSV</button>
              <div class="small text-body-secondary px-2 pb-2">Blank cells are skipped. Use [CLEAR] to clear optional fields.</div>
              <button type="button" @click="toggleTheme">
                <Sun v-if="theme === 'dark'" :size="16" aria-hidden="true" />
                <Moon v-else :size="16" aria-hidden="true" />
                Use {{ theme === 'dark' ? 'light' : 'dark' }} theme
              </button>
              <div class="tools-heading border-top mt-2">Local maintenance</div>
              <div class="px-2 pb-2 small text-body-secondary">
                Run in the project folder
                <div class="mt-2">SQLite backup with Atlas settings <code>npm run db:backup</code></div>
                <div>Integrity check <code>npm run db:audit</code></div>
              </div>
            </div>
          </details>
        </div>
      </header>
      <nav class="canon-nav" aria-label="Main">
        <div class="canon-tabs">
          <button v-for="tab in tabs" :key="tab" type="button" :aria-current="activeTab === tab ? 'page' : undefined"
                  @click="activate(tab)">{{ tab }}</button>
        </div>
        <strong v-if="activeTab === 'Mappings'">Settings · Atlas Editor</strong>
        <div v-else-if="activeTab !== 'Overview'" class="vue-global-category">
          <select v-model="selectedCategory" class="form-select form-select-sm" aria-label="Category">
            <option value="all">All Categories</option>
            <option v-for="name in categoryOptions" :key="name">{{ name }}</option>
          </select>
        </div>
      </nav>
      <div v-if="library.loaded && ['error', 'conflict'].includes(library.syncStatus) && !editorOpen && !preview"
           role="alert" class="alert alert-danger d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3">
        <span>{{ library.syncStatus === 'conflict'
          ? 'The collection changed in another tab. Your edits are still available; reload before saving again.'
          : 'Could not confirm the database operation. Your current view is still available; reload to verify the saved data.' }}</span>
        <button type="button" class="btn btn-outline-danger btn-sm" :disabled="isReloading" @click="load">
          {{ isReloading ? 'Reloading…' : 'Reload collection' }}
        </button>
      </div>
      <input ref="csvFile" type="file" hidden accept=".csv" aria-label="Choose CSV updates" @change="reviewCsv">
      <div v-if="notification" data-testid="toast-notification" class="toast-notification alert shadow border-0 d-flex align-items-center justify-content-between p-3 rounded-3"
           :class="'alert-' + notificationType">
        <span role="status" class="small fw-bold text-uppercase">{{ notification }}</span>
        <button v-if="notificationType === 'danger' && lastDeletedWork" ref="undoButton" type="button"
                class="btn btn-sm btn-link text-decoration-none fw-bold p-0 ms-3 text-uppercase"
                :disabled="library.syncStatus !== 'synced'" @click="undoDelete">Undo</button>
      </div>
      <main>
        <div v-if="!library.books.length && activeTab !== 'Mappings'" class="card shadow-sm p-5 text-center border-0">
          <div class="mb-3 text-muted opacity-25"><BookOpen :size="64" aria-hidden="true" /></div>
          <h2 class="h4 fw-bold">Collection is empty</h2>
          <p class="text-muted mx-auto mb-4" style="max-width: 400px">
            Use Add work to enter a single work or a batch.
          </p>
        </div>
        <template v-else>
          <div class="tab-panes">
            <section v-show="activeTab === 'Collection'" class="collection-pane" aria-labelledby="vue-collection-heading">
              <h2 id="vue-collection-heading" class="visually-hidden">Collection</h2>
            <CollectionView ref="collectionView" :selection="selection" :category="selectedCategory" :focus-book-id="restoreFocusId"
                              :origin-name="selectionOrigin?.tab" @category-change="selectedCategory = $event"
                            @return-origin="returnToOrigin" @edit="openEditor" @delete="deleteWork"
                            @focus-restored="restoreFocusComplete" />
            </section>
            <div v-if="visited.has('Overview')" v-show="activeTab === 'Overview'" ref="overviewPane"
                 class="overview-pane" data-testid="overview-scroll">
              <OverviewView :category="selectedCategory" @update:category="selectedCategory = $event" @select="openSelection" />
            </div>
            <AtlasView v-if="visited.has('Atlas')" v-show="activeTab === 'Atlas'"
                       :category="selectedCategory" @select="openSelection" />
            <MappingsEditor v-if="activeTab === 'Mappings'" :requires-review="mappingReviewRequired"
                            :review-version="mappingReviewVersion" :saved-mappings="library.mappings"
                            @sync-success="mappingSaved(true)"
                            @sync-error="mappingSaved(false)" />
          </div>
        </template>
      </main>
    </template>
    <CsvReview v-if="preview" :preview="preview" :busy="library.syncStatus === 'saving' || isReloading"
               :save-error="csvError" :conflict="library.syncStatus === 'conflict'" @close="closePreview" @apply="applyCsv" @reload="load" />
    <WorkEditor v-if="editorOpen" :book="editing" :draft="draft" @close="closeEditor" />
  </div>
</template>
