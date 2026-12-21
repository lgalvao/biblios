<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { clearDraft, readDraft } from '../utils/workDraft.js'
import WorkEditor from './WorkEditor.vue'
import CollectionView from './CollectionView.vue'
import { useLibraryStore } from './libraryStore.js'

const library = useLibraryStore()
const theme = localStorage.getItem('books_library_theme') || 'dark'
document.documentElement.dataset.bsTheme = theme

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
  <main class="container py-3">
    <h1>Biblios</h1>
    <p v-if="library.syncStatus === 'loading'" role="status">Loading collection…</p>
    <div v-else-if="['error', 'conflict'].includes(library.syncStatus)" role="alert" class="alert alert-danger">
      {{ library.syncStatus === 'conflict' ? 'The collection changed in another tab.' : 'Could not load the collection.' }}
      <button type="button" class="btn btn-outline-danger ms-2" @click="load">Retry</button>
    </div>
    <template v-else>
      <h2>Collection</h2>
      <button type="button" class="btn canon-add mb-2" @click="openEditor()">Add work</button>
      <dl class="d-flex flex-wrap gap-4" aria-label="Full collection">
        <div v-for="(value, label) in library.summary" :key="label">
          <dt>{{ label }}</dt>
          <dd>{{ value.toLocaleString('en-US') }}</dd>
        </div>
      </dl>
      <CollectionView @edit="openEditor" />
    </template>
    <WorkEditor v-if="editorOpen" :book="editing" :draft="draft" @close="closeEditor" />
  </main>
</template>
