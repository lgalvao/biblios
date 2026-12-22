<script setup>
import { onMounted, ref } from 'vue'

defineProps({
  preview: { type: Object, required: true },
  busy: Boolean,
  saveError: Boolean,
  conflict: Boolean,
})
const emit = defineEmits(['close', 'apply', 'reload'])
const panel = ref(null)

onMounted(() => {
  if (panel.value.showModal) panel.value.showModal()
  else panel.value.open = true
})

function display(value) {
  return Array.isArray(value) ? value.join('; ') : String(value ?? '')
}
</script>

<template>
  <dialog ref="panel" class="work-editor" aria-labelledby="vue-csv-title" @cancel.prevent="!busy && emit('close')">
    <header class="editor-head"><h2 id="vue-csv-title">Review CSV updates</h2></header>
    <div class="editor-body text-start text-break">
      <p>{{ preview.name }} · {{ preview.updates.length }} works with changes</p>
      <p class="small">Filled cells can overwrite recent edits. Blank cells are skipped. A SQLite backup will be created before saving.</p>
      <div v-if="preview.errors.length || saveError" class="alert alert-danger" role="alert">
        <div v-for="(error, index) in preview.errors" :key="index">{{ error }}</div>
        <div v-if="saveError && conflict">The collection changed in another tab. Reload the collection and review the CSV against the latest values.</div>
        <div v-else-if="saveError">Could not apply this CSV. Reload the collection and review the changes again.</div>
        <button v-if="saveError" type="button" class="btn btn-outline-danger btn-sm mt-2" :disabled="busy" @click="emit('reload')">
          {{ busy ? 'Reloading…' : 'Reload collection' }}
        </button>
      </div>
      <p v-if="preview.loading" role="status">Reading CSV…</p>
      <p v-else-if="!preview.errors.length && !preview.updates.length">No changes to apply.</p>
      <section v-for="{ book, title, changes } in preview.updates" :key="book.id" class="border-top py-2">
        <strong>#{{ book.id }} · {{ title }}</strong>
        <div v-for="{ field, before, after } in changes" :key="field" class="small my-2" style="white-space: pre-wrap">
          <b>{{ field }}</b>
          <div>Current: {{ display(before) || '—' }}</div>
          <div>Proposed: <span v-if="display(after)">{{ display(after) }}</span><strong v-else class="text-danger">Clear field</strong></div>
        </div>
      </section>
    </div>
    <footer class="editor-footer">
      <button type="button" class="btn btn-outline-secondary" :disabled="busy" @click="emit('close')">Cancel</button>
      <button type="button" class="btn canon-add"
              :disabled="busy || preview.loading || saveError || !!preview.errors.length || !preview.updates.length"
              @click="emit('apply', preview.updates.map(update => update.book))">Apply updates</button>
    </footer>
  </dialog>
</template>
