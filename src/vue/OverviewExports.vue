<script setup>
import { ref } from 'vue'
import { Download } from '@lucide/vue'
import { downloadText } from '../utils/downloadText.js'
import { exportStatsPDF, generateStatsMarkdown } from '../utils/statsGenerator.js'

const props = defineProps({
  rows: { type: Array, required: true },
  dimension: { type: String, required: true },
  books: { type: Array, required: true },
  scope: { type: String, required: true },
})
const emit = defineEmits(['indicator'])
const menu = ref(null)
const summary = ref(null)
const status = ref('')

function close() {
  menu.value.open = false
  summary.value.focus()
}

async function run(format) {
  close()
  status.value = ''
  try {
    if (format === 'indicator') {
      emit('indicator')
    } else if (format === 'pdf') {
      await exportStatsPDF(props.books, null, props.scope,
        ['Includes all works in this scope, regardless of the indicator search.'])
    } else {
      const markdown = generateStatsMarkdown(props.books, null, props.scope)
      if (format === 'markdown') downloadText(markdown, 'collection_statistics_report.md', 'text/markdown;charset=utf-8')
      else if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(markdown)
      else {
        const input = document.createElement('textarea')
        input.value = markdown
        document.body.appendChild(input)
        try {
          input.select()
          if (!document.execCommand('copy')) throw new Error('Copy failed')
        } finally {
          input.remove()
        }
      }
      if (format === 'copy') status.value = 'Statistics copied as Markdown.'
    }
  } catch {
    status.value = 'Could not export statistics.'
  }
}
</script>

<template>
  <details ref="menu" class="catalog-tools overview-export" @keydown.esc.prevent="close"
           @blur="event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false }">
    <summary ref="summary" aria-label="Export"><Download :size="15" aria-hidden="true" />Export</summary>
    <ul class="tools-panel shadow list-unstyled">
      <li class="dropdown-header">{{ dimension }} · {{ rows.length.toLocaleString('en-US') }} {{ rows.length === 1 ? 'row' : 'rows' }}</li>
      <li><button type="button" :disabled="!rows.length" @click="run('indicator')">Download indicator CSV</button></li>
      <li><hr class="dropdown-divider"></li>
      <li class="dropdown-header">Statistics · {{ scope }} · {{ books.length.toLocaleString('en-US') }} {{ books.length === 1 ? 'work' : 'works' }}</li>
      <li class="dropdown-header pt-0">Includes all works in this scope, regardless of the indicator search.</li>
      <li><button type="button" @click="run('pdf')">Statistics as PDF</button></li>
      <li><button type="button" @click="run('markdown')">Statistics as Markdown</button></li>
      <li><button type="button" @click="run('copy')">Copy statistics as Markdown</button></li>
    </ul>
  </details>
  <p v-if="status" role="status">{{ status }}</p>
</template>
