import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import { createLibrarySession, initialLibraryState } from '../librarySession.js'
import { collectionSummary } from '../utils/collection.js'

export const useLibraryStore = defineStore('library', () => {
  const state = shallowRef(initialLibraryState)
  const session = createLibrarySession(snapshot => { state.value = snapshot })
  const books = computed(() => state.value.books)
  const summary = computed(() => collectionSummary(books.value))
  const syncStatus = computed(() => state.value.syncStatus)

  return { books, summary, syncStatus, load: session.load, save: session.save, saveMappings: session.saveMappings }
})
