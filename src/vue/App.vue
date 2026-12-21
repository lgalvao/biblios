<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { indexCollection, searchCollection } from '../utils/collectionSearch.js'
import { useLibraryStore } from './libraryStore.js'

const library = useLibraryStore()
const theme = localStorage.getItem('books_library_theme') || 'dark'
document.documentElement.dataset.bsTheme = theme

const query = ref('')
const visibleCount = ref(50)
const index = computed(() => indexCollection(library.books))
const results = computed(() => searchCollection(index.value, query.value))
watch(query, () => { visibleCount.value = 50 })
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
    <div v-else-if="library.syncStatus === 'error'" role="alert" class="alert alert-danger">
      Could not load the collection.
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
      <template v-else>
        <label for="vue-search">Search collection</label>
        <input id="vue-search" v-model="query" class="form-control mb-3" type="search">
        <ul>
          <li v-for="{ book } in results.slice(0, visibleCount)" :key="book.id">
            {{ book.title }} — {{ book.author }}
          </li>
        </ul>
        <p v-if="!results.length">No matching works</p>
        <button v-if="visibleCount < results.length" type="button" class="btn btn-outline-secondary" @click="visibleCount += 50">
          Show more
        </button>
      </template>
    </template>
  </main>
</template>
