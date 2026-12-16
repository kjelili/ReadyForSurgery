import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { CONTENT, GENERAL, GENERAL_CHECK, GENERAL_QS, SAFETY_EASY, SOURCES, procedureById, type SourceId } from '../data/content'
import { leafletsFor, type Hospital } from './hospital'
import { formatDate, type State } from './storage'

// Built-in PDF fonts only cover Windows-1252: fold accents and replace anything else so user text never garbles.
const WIN1252_EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ')
export function pdfSafe(input: string): string {
  // eslint-disable-next-line no-control-regex -- tab, LF and CR are allowed on purpose
  const ok = (c: string) => /[\x09\x0a\x0d\x20-\x7e\xa0-\xff]/.test(c) || WIN1252_EXTRA.has(c)
  return Array.from(input.replace(/\u2212/g, '-').normalize('NFC'), (c) => {
    if (ok(c)) return c
    const base = c.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    return base && Array.from(base).every(ok) ? base : '?'
  }).join('')
}

const TEAL: [number, number, number] = [11, 87, 87]
const RED: [number, number, number] = [161, 38, 34]
const MUTED: [number, number, number] = [90, 107, 116]
const INK: [number, number, number] = [22, 35, 43]

export function buildPlan(s: State, today = new Date(), hospital: Hospital | null = null): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 16
  const p = procedureById(s.proc)
  let y: number

  doc.setFillColor(...TEAL).rect(0, 0, W, 30, 'F')
  doc.setTextColor(255, 255, 255).setFont('helvetica', 'bold').setFontSize(18)
  doc.text('My preparation for surgery', M, 14)
  doc.setFont('helvetica', 'normal').setFontSize(10.5)
  const sub = [p?.n ?? 'Planned surgery', s.surgeryDate ? `Operation date: ${formatDate(s.surgeryDate)}` : null].filter(Boolean).join('  ·  ')
  doc.text(sub, M, 22)
  y = 38

  // Safety box
  const safety = s.easyRead ? SAFETY_EASY : [
    "This is general information, not personal medical advice. Always follow your hospital's instructions, especially about eating, drinking and medicines.",
    "Don't stop or change any medicine unless your doctor, nurse or pharmacist tells you to.",
    'If your symptoms get worse while you wait, contact your GP or hospital team, or NHS 111 (call 111 or visit 111.nhs.uk). In an emergency, call 999.',
  ]
  doc.setFontSize(9.5)
  const sLines = safety.flatMap((t) => doc.splitTextToSize(`•  ${t}`, W - 2 * M - 8) as string[])
  const boxH = 10 + sLines.length * 4.6
  doc.setDrawColor(...RED).setLineWidth(0.6).setFillColor(253, 236, 236).roundedRect(M, y, W - 2 * M, boxH, 2, 2, 'FD')
  doc.setTextColor(...RED).setFont('helvetica', 'bold').setFontSize(10.5).text('Read this first', M + 4, y + 6.5)
  doc.setTextColor(...INK).setFont('helvetica', 'normal').setFontSize(9.5).text(sLines, M + 4, y + 12)
  y += boxH + 8

  if (hospital && (hospital.contacts.length || hospital.prehab.length)) {
    const rows: string[][] = [
      ...hospital.contacts.map((c) => [c.label, [c.phone, c.hours, c.url].filter(Boolean).join('\n')]),
      ...hospital.prehab.map((p) => [p.name, [p.description, p.phone, p.url].filter(Boolean).join('\n')]),
      ...leafletsFor(hospital, s.proc).map((l) => [l.title, l.url]),
    ]
    autoTable(doc, {
      startY: y,
      head: [[{ content: pdfSafe(`From ${hospital.name}`), colSpan: 2 }]],
      body: rows.map((r) => r.map(pdfSafe)),
      styles: { fontSize: 9, cellPadding: 1.8, textColor: INK, valign: 'top' },
      headStyles: { fillColor: TEAL, textColor: [255, 255, 255], fontSize: 10 },
      columnStyles: { 0: { cellWidth: 60, fontStyle: 'bold' } },
      theme: 'plain',
      rowPageBreak: 'avoid',
      margin: { left: M, right: M },
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
  }

  // Checklist
  const checks = [...GENERAL_CHECK, ...(p?.check ?? []), ...s.customChecks.map((c) => ({ id: c.id, t: pdfSafe(c.t), w: 'Mine' as const }))]
  const done = checks.filter((c) => s.done[c.id]).length
  doc.setTextColor(...INK).setFont('helvetica', 'bold').setFontSize(13).text(`My checklist  (${done} of ${checks.length} done)`, M, y)
  autoTable(doc, {
    startY: y + 3,
    body: checks.map((c) => ['', c.t, c.w]),
    styles: { fontSize: 9.5, cellPadding: 2.2, textColor: INK },
    columnStyles: { 0: { cellWidth: 9 }, 2: { cellWidth: 26, textColor: MUTED, fontSize: 8.5 } },
    theme: 'plain',
    rowPageBreak: 'avoid',
    didDrawCell: (d) => {
      if (d.section !== 'body' || d.column.index !== 0) return
      const x = d.cell.x + 2, cy = d.cell.y + 1.8
      doc.setDrawColor(...TEAL).setLineWidth(0.4).rect(x, cy, 4.2, 4.2)
      if (s.done[checks[d.row.index].id]) {
        doc.setDrawColor(...TEAL).setLineWidth(0.8).line(x + 0.8, cy + 2.2, x + 1.8, cy + 3.3).line(x + 1.8, cy + 3.3, x + 3.6, cy + 0.9)
      }
    },
    didParseCell: (d) => { if (d.section === 'body' && d.column.index === 1 && s.done[checks[d.row.index].id]) d.cell.styles.textColor = MUTED },
    margin: { left: M, right: M },
  })

  // Questions
  const allQs = [...GENERAL_QS, ...(p?.qs ?? []), ...s.customQs.map((q) => ({ ...q, t: pdfSafe(q.t) }))]
  const chosen = allQs.filter((q) => s.qsel[q.id])
  const qs = chosen.length ? chosen : allQs.slice(0, 5)
  doc.addPage()
  doc.setTextColor(...INK).setFont('helvetica', 'bold').setFontSize(13).text('Questions to ask my surgeon', M, M + 2)
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...MUTED)
  doc.text(chosen.length ? 'The questions I chose, with space for notes.' : 'Suggested questions, with space for notes.', M, M + 8)
  autoTable(doc, {
    startY: M + 11,
    body: qs.map((q, i) => [`${i + 1}.`, q.t]),
    styles: { fontSize: 10, cellPadding: { top: 3, bottom: 15, left: 2, right: 2 }, textColor: INK, lineColor: [200, 210, 214], lineWidth: { bottom: 0.2 } },
    columnStyles: { 0: { cellWidth: 9, fontStyle: 'bold' } },
    theme: 'plain',
    rowPageBreak: 'avoid',
    margin: { left: M, right: M },
  })

  // Key advice summary
  doc.addPage()
  doc.setTextColor(...INK).setFont('helvetica', 'bold').setFontSize(13).text('What to do while you wait', M, M + 2)
  const tips = [...GENERAL, ...(p?.tips ?? [])]
  autoTable(doc, {
    startY: M + 6,
    body: tips.map((t) => [t.t, s.easyRead ? t.e : t.d]),
    styles: { fontSize: 9, cellPadding: 2.4, textColor: INK, valign: 'top' },
    columnStyles: { 0: { cellWidth: 48, fontStyle: 'bold', textColor: TEAL } },
    theme: 'striped',
    alternateRowStyles: { fillColor: [240, 247, 246] },
    rowPageBreak: 'avoid',
    margin: { left: M, right: M },
  })
  const used = [...new Set(tips.flatMap((t) => t.src))] as SourceId[]
  autoTable(doc, {
    head: [['Sources']],
    body: used.map((id) => [`${SOURCES[id].org}: ${SOURCES[id].name}\n${SOURCES[id].url}`]),
    styles: { fontSize: 8.5, cellPadding: 1.6, textColor: MUTED, overflow: 'linebreak' },
    headStyles: { fontSize: 10, textColor: INK, fillColor: false as unknown as [number, number, number], fontStyle: 'bold' },
    theme: 'plain',
    rowPageBreak: 'avoid',
    margin: { left: M, right: M },
  })

  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setTextColor(...MUTED).setFont('helvetica', 'normal').setFontSize(7.5)
    doc.text(`ReadyForMySurgery (readyformysurgery.org) · general information, not medical advice · not affiliated with the NHS · content ${CONTENT.version} · printed ${today.toLocaleDateString('en-GB')}`, M, H - 8)
    doc.text(`${i} / ${pages}`, W - M, H - 8, { align: 'right' })
  }
  return doc
}
