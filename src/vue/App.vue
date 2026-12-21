<script setup>
import { onBeforeUnmount, onMounted } from 'vue'
import CollectionView from './CollectionView.vue'
import { useLibraryStore } from './libraryStore.js'

const library = useLibraryStore()
const theme = localStorage.getItem('books_library_theme') || 'dark'
document.documentElement.dataset.bsTheme = theme

let controller

function load() {
  controller?.abort()
  controller = new AbortController()
  library.load(controller.signal)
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
      <dl class="d-flex flex-wrap gap-4" aria-label="Full collection">
        <div v-for="(value, label) in library.summary" :key="label">
          <dt>{{ label }}</dt>
          <dd>{{ value.toLocaleString('en-US') }}</dd>
        </div>
      </dl>
      <p v-if="!library.books.length">Collection is empty</p>
      <CollectionView v-else />
    </template>
  </main>
</template>
