import { overviewGroups, rankedGroups } from './overview.js'
import { jsPDF } from 'jspdf'
import { normalizeToASCII } from './dataUtils.js'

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

export const exportStatsPDF = (books, stats, scope = 'Full canon') => {
  const s = stats || calculateStats(books);
  if (!s || s.totalBooks === 0) return;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;

  let y = margin;
  let pageNumber = 1;

  const printHeader = () => {
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139); // Slate-500
    doc.text('BIBLIOS - WORLD LITERARY CANON - STATISTICS', margin, 10);
    doc.text(`Page ${pageNumber}`, pageWidth - margin, 10, { align: 'right' });
    doc.setDrawColor(226, 232, 240); // Slate-200
    doc.setLineWidth(0.2);
    doc.line(margin, 12, pageWidth - margin, 12);
  };

  const checkPageBreak = (neededHeight) => {
    if (y + neededHeight > pageHeight - margin) {
      doc.addPage();
      pageNumber++;
      y = margin + 5;
      printHeader();
      return true;
    }
    return false;
  };

  // Primeira página cabeçalho
  printHeader();
  y = 20;

  // Título do Relatório
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42); // Slate-900
  doc.text('Statistics Report', margin, y);
  y += 6;

  // Subtítulo / Data
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105); // Slate-600
  const dataGeracao = new Date().toLocaleDateString('en-US');
  doc.text(`${normalizeToASCII(scope)}  |  ${dataGeracao}  |  Total Works: ${s.totalBooks}`, margin, y);
  y += 10;

  const renderSection = (titulo, items, emptyMessage = 'No data available') => {
    checkPageBreak(15);
    
    // Título da Seção
    y += 2;
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(24, 93, 83);
    doc.text(normalizeToASCII(titulo.toUpperCase()), margin, y);

    // Linha divisória da Seção
    doc.setDrawColor(24, 93, 83);
    doc.setLineWidth(0.3);
    doc.line(margin, y + 1.5, pageWidth - margin, y + 1.5);
    y += 5.5;

    if (items.length === 0) {
      checkPageBreak(6);
      doc.setFont('Helvetica', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(normalizeToASCII(emptyMessage), margin, y);
      y += 6;
      return;
    }

    items.forEach(item => {
      checkPageBreak(6);
      
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 41, 59); // Slate-800
      doc.text(normalizeToASCII(item.label), margin, y);

      // Quantidade alinhada à direita
      doc.setFont('Helvetica', 'bold');
      doc.text(String(item.count), pageWidth - margin, y, { align: 'right' });

      // Linha pontilhada / sutil entre itens
      doc.setDrawColor(241, 245, 249); // Slate-100
      doc.setLineWidth(0.15);
      doc.line(margin, y + 1.8, pageWidth - margin, y + 1.8);

      y += 5.5;
    });

    y += 3; // Espaçamento extra após a seção
  };

  for (const [title, items] of sections(s)) renderSection(title, items)
  doc.save('collection_statistics_report.pdf')
}
