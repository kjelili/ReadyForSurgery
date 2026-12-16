import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { pdfSafe } from './pdf'
import type { Hospital } from './hospital'
import type { State } from './storage'

const TEAL: [number, number, number] = [11, 87, 87]
const INK: [number, number, number] = [22, 35, 43]
const MUTED: [number, number, number] = [90, 107, 116]

export function buildCard(s: State, today = new Date(), hospital: Hospital | null = null): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 16
  const c = s.card
  doc.setFillColor(...TEAL).rect(0, 0, W, 26, 'F')
  doc.setTextColor(255, 255, 255).setFont('helvetica', 'bold').setFontSize(17).text('About me: for my pre-assessment', M, 12)
  doc.setFont('helvetica', 'normal').setFontSize(10).text(pdfSafe(`Written by the patient${hospital ? ` for ${hospital.name}` : ''} · ${today.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`), M, 20)

  autoTable(doc, {
    startY: 32,
    body: [['Name', ''], ['Date of birth', ''], ['NHS number', '']],
    styles: { fontSize: 10.5, cellPadding: { top: 4, bottom: 4, left: 2, right: 2 }, textColor: INK, lineColor: [170, 180, 184], lineWidth: { bottom: 0.25 } },
    columnStyles: { 0: { cellWidth: 40, fontStyle: 'bold', textColor: TEAL } },
    theme: 'plain', margin: { left: M, right: M },
  })
  const meds = c.meds.filter((m) => m.name.trim())
  autoTable(doc, {
    head: [['Medicine', 'Strength or dose', 'When I take it']],
    body: meds.length ? meds.map((m) => [pdfSafe(m.name), pdfSafe(m.dose), pdfSafe(m.when)]) : [['None listed', '', '']],
    styles: { fontSize: 10, cellPadding: 2.2, textColor: INK },
    headStyles: { fillColor: TEAL, textColor: [255, 255, 255] },
    theme: 'grid', margin: { left: M, right: M },
  })
  const yes = (v: string) => pdfSafe(v.trim()) || '—'
  autoTable(doc, {
    body: [
      ['Allergies', c.noAllergies ? 'No known allergies' : yes(c.allergies)],
      ['Other health conditions', yes(c.conditions)],
      ['Access or support needs', yes(c.access)],
      ['Interpreter', c.language.trim() ? `Yes: ${pdfSafe(c.language)}` : 'Not needed'],
      ['Next of kin or carer', yes(c.contact)],
      ['Short-notice dates', s.shortNotice ? 'Yes, I can come in at short notice' : 'Please ask'],
      ['Not available', yes(c.unavailable)],
    ],
    styles: { fontSize: 10, cellPadding: 2.4, textColor: INK, valign: 'top' },
    columnStyles: { 0: { cellWidth: 52, fontStyle: 'bold', textColor: TEAL } },
    theme: 'striped', alternateRowStyles: { fillColor: [240, 247, 246] }, margin: { left: M, right: M },
  })
  const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
  doc.setTextColor(...MUTED).setFontSize(9).setFont('helvetica', 'normal')
  doc.text(doc.splitTextToSize('Written by the patient and not checked by a clinician. Please confirm medicines and allergies against the GP record. I will bring my medicines in their original boxes.', W - 2 * M) as string[], M, y)
  doc.setFontSize(7.5).text('ReadyForMySurgery (readyformysurgery.org) · general information, not medical advice · not affiliated with the NHS', M, H - 8)
  return doc
}
