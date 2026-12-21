import { overviewGroups, rankedGroups } from './overview.js'
import { jsPDF } from 'jspdf'

export function calculateStats(books) {
  if (!books) return null
  const groups = overviewGroups(books)
  const rank = field => rankedGroups(groups[field]).map(({ label, count }) => ({ label, count }))
  return {
    totalBooks: books.length,
    byContinent: rank('continent'),
    byCountry: rank('country'),
    byRegion: rank('region'),
    byLanguage: rank('language'),
    byCentury: groups.century.map(({ label, count }) => ({ label, count })),
    byCategory: rank('category'),
    byAuthor: rank('author').filter(item => item.count > 1)
  }
}

function sections(stats) {
  return [
    ['Works by Continent', stats.byContinent],
    ['Works by Region', stats.byRegion],
    ...(stats.byCategory.length > 1 ? [['Works by Category', stats.byCategory]] : []),
    ['Works by Century', stats.byCentury],
    ['Works by Original Language', stats.byLanguage],
    ['Works by Country', stats.byCountry],
    ['Authors with two or more works', stats.byAuthor]
  ]
}

export function generateStatsMarkdown(books, stats, scope = 'Full canon') {
  const s = stats || calculateStats(books)
  if (!s) return ''
  const lines = ['# World Literary Canon · Collection Statistics', '', scope, '', `**Total Works**: ${s.totalBooks}`, '']
  for (const [title, items] of sections(s)) {
    lines.push('## ' + title, '')
    if (!items.length) lines.push('- No data available')
    for (const item of items) lines.push(`- ${item.label}: ${item.count}`)
    lines.push('')
  }
  return lines.join('\n')
}

const fontUrl = import.meta.env.BASE_URL + 'fonts/NotoSansJP-Latin.ttf'
const fontName = 'NotoSansJP-Latin'
const fileName = 'collection_statistics_report.pdf'
const number = new Intl.NumberFormat('en-US')
const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 })
let fontRequest

async function loadFont() {
  const response = await fetch(fontUrl)
  if (!response.ok) throw new Error('Could not load the report font')
  const bytes = new Uint8Array(await response.arrayBuffer())
  let binary = ''
  for (let start = 0; start < bytes.length; start += 8192) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 8192))
  }
  return binary
}

export async function exportStatsPDF(books, stats, scope = 'Full canon', scopeDetails = []) {
  const s = stats || calculateStats(books)
  if (!s?.totalBooks) return

  fontRequest ??= loadFont().catch(error => {
    fontRequest = undefined
    throw error
  })
  const font = await fontRequest
  const doc = new jsPDF({ unit: 'mm', format: 'a4', putOnlyUsedFonts: true })
  doc.addFileToVFS(fontName + '.ttf', font)
  doc.addFont(fontName + '.ttf', fontName, 'normal')
  doc.setProperties({ title: 'Biblios | Collection statistics' })

  const margin = 16
  const right = doc.internal.pageSize.getWidth() - margin
  const bottom = doc.internal.pageSize.getHeight() - margin
  const sharesX = right - 3
  const countsX = right - 29
  const labelWidth = countsX - margin - 24
  const lineHeight = 4.8
  let y

  function style(size, color, face = 'normal') {
    doc.setFont(face === 'unicode' ? fontName : 'Helvetica', face === 'unicode' ? 'normal' : face)
    doc.setFontSize(size)
    doc.setTextColor(color)
  }

  function startPage() {
    style(9, '#45574f')
    doc.text('BIBLIOS  /  WORLD LITERARY CANON', margin, 10)
    doc.text('Page ' + doc.getNumberOfPages(), right, 10, { align: 'right' })
    doc.setDrawColor('#c4d0c8')
    doc.line(margin, 13, right, 13)
    y = 22
  }

  function newPage() {
    doc.addPage()
    startPage()
  }

  function scopeLine(text) {
    style(10, '#33463e', 'unicode')
    for (const line of doc.splitTextToSize(text.normalize('NFC'), right - margin)) {
      if (y + lineHeight > bottom) {
        newPage()
        style(10, '#33463e', 'unicode')
      }
      doc.text(line, margin, y)
      y += lineHeight
    }
  }

  startPage()
  style(23, '#203631', 'bold')
  doc.text('Collection statistics', margin, y + 3)
  y += 12
  const date = new Date().toLocaleDateString('en-US', { dateStyle: 'long' })
  scopeLine(scope + ' | ' + date)
  for (const detail of scopeDetails) scopeLine(detail)

  if (y + 20 > bottom) newPage()
  y += 3
  doc.setFillColor('#edf3ef')
  doc.roundedRect(margin, y, right - margin, 17, 2, 2, 'F')
  style(18, '#185d53', 'bold')
  doc.text(number.format(s.totalBooks), margin + 4, y + 11)
  const totalLabelX = margin + 8 + doc.getTextWidth(number.format(s.totalBooks))
  style(10, '#203631', 'bold')
  doc.text('Total works', totalLabelX, y + 11)
  style(10, '#33463e')
  doc.text(number.format(s.byCountry.length) + ' countries  |  ' +
    number.format(s.byLanguage.length) + ' original languages', right - 4, y + 11, { align: 'right' })
  y += 24

  function sectionHeading(title) {
    style(12, '#185d53', 'bold')
    doc.text(title, margin, y)
    y += 6
    style(9, '#45574f', 'bold')
    doc.text('Group', margin + 2, y)
    doc.text('Works', countsX, y, { align: 'right' })
    doc.text('Share of total', sharesX, y, { align: 'right' })
    doc.setDrawColor('#9db4a7')
    doc.line(margin, y + 1.5, right, y + 1.5)
    y += 7
  }

  for (const [title, items] of sections(s)) {
    if (y + 22 > bottom) newPage()
    sectionHeading(title)
    if (!items.length) {
      style(10, '#45574f', 'italic')
      doc.text('No data available', margin + 2, y)
      y += 7
    }

    for (const { label, count } of items) {
      style(10, '#203631', 'unicode')
      const lines = doc.splitTextToSize(label.normalize('NFC'), labelWidth)
      if (lines.length > 1 && lines.length * lineHeight <= bottom - 35 && y + lines.length * lineHeight > bottom) {
        newPage()
        sectionHeading(title + ' (continued)')
      }
      for (let index = 0; index < lines.length; index++) {
        if (y + lineHeight > bottom) {
          newPage()
          sectionHeading(title + ' (continued)')
        }
        style(10, '#203631', 'unicode')
        doc.text(lines[index], margin + 2, y)
        if (!index) {
          style(10, '#203631', 'bold')
          doc.text(number.format(count), countsX, y, { align: 'right' })
          style(10, '#45574f')
          const share = count / s.totalBooks
          doc.text(share > 0 && share < 0.001 ? '<0.1%' : percent.format(share), sharesX, y, { align: 'right' })
        }
        y += lineHeight
      }
      doc.setDrawColor('#e0e8e2')
      doc.line(margin, y - 2.4, right, y - 2.4)
      y += 1.2
    }
    y += 5
  }

  doc.save(fileName)
}
