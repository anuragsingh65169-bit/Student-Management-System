import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))
const sourcePath = path.join(root, 'PROJECT_REPORT.md')
const outputPath = path.join(root, 'SMSS_FINAL_PROJECT_REPORT.pdf')
const source = fs.readFileSync(sourcePath, 'utf8')

// A small dependency-free PDF writer. It uses built-in Helvetica fonts and A4
// page geometry so the report can be rebuilt with Node.js alone.
const PAGE_W = 595.28
const PAGE_H = 841.89
const LEFT = 54
const RIGHT = 54
const CONTENT_W = PAGE_W - LEFT - RIGHT
const NAVY = [0.12, 0.23, 0.54]
const SLATE = [0.36, 0.41, 0.48]
const LIGHT = [0.94, 0.96, 0.98]
const BODY = [0.10, 0.13, 0.19]

const pages = []
let commands = []
let y = 0

function pdfText(value) {
  return String(value)
    .replace(/&/g, ' and ')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u00a0/g, ' ')
    .normalize('NFKD')
    .replace(/[^\x20-\x7e]/g, '')
}

function literal(value) {
  return pdfText(value).replace(/([\\()])/g, '\\$1')
}

function rgb(color) { return color.map((value) => value.toFixed(3)).join(' ') }

function addText(value, x, baseline, size = 9.5, font = 'F1', color = BODY) {
  commands.push(`BT /${font} ${size} Tf ${rgb(color)} rg 1 0 0 1 ${x.toFixed(2)} ${baseline.toFixed(2)} Tm (${literal(value)}) Tj ET`)
}

function rect(x, bottom, width, height, fill, stroke = null, lineWidth = 0.5) {
  commands.push('q')
  if (fill) commands.push(`${rgb(fill)} rg`)
  if (stroke) commands.push(`${rgb(stroke)} RG ${lineWidth} w`)
  commands.push(`${x.toFixed(2)} ${bottom.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re ${fill && stroke ? 'B' : fill ? 'f' : 'S'}`)
  commands.push('Q')
}

function line(x1, y1, x2, y2, color = [0.82, 0.85, 0.89], width = 0.6) {
  commands.push(`q ${rgb(color)} RG ${width} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`)
}

function beginPage() {
  commands = []
  y = PAGE_H - 62
}

function finishPage() {
  if (commands.length) pages.push(commands.join('\n'))
  commands = []
}

function ensureSpace(height) {
  if (y - height < 56) {
    finishPage()
    beginPage()
  }
}

function estimateChars(size, width = CONTENT_W) {
  return Math.max(24, Math.floor(width / (size * 0.51)))
}

function wrapText(value, maxChars) {
  const cleaned = pdfText(value).trim()
  if (!cleaned) return ['']
  const words = cleaned.split(/\s+/)
  const rows = []
  let current = ''
  for (const word of words) {
    if (!current) current = word
    else if (`${current} ${word}`.length <= maxChars) current += ` ${word}`
    else { rows.push(current); current = word }
  }
  if (current) rows.push(current)
  return rows
}

function paragraph(value, opts = {}) {
  const size = opts.size || 9.5
  const leading = opts.leading || size * 1.45
  const indent = opts.indent || 0
  const rows = wrapText(value, estimateChars(size, CONTENT_W - indent))
  ensureSpace(rows.length * leading + 4)
  for (const row of rows) {
    addText(row, LEFT + indent, y, size, opts.font || 'F1', opts.color || BODY)
    y -= leading
  }
  y -= opts.after === undefined ? 5 : opts.after
}

function heading(text, level) {
  const size = level === 1 ? 20 : level === 2 ? 15 : level === 3 ? 11.5 : 10.5
  const leading = size * 1.3
  const gap = level <= 2 ? 16 : 10
  const rows = wrapText(text, estimateChars(size))
  ensureSpace(rows.length * leading + gap + 9)
  y -= level === 1 ? 8 : level === 2 ? 3 : 0
  if (level <= 2) rect(LEFT, y - rows.length * leading - 5, CONTENT_W, rows.length * leading + 10, [0.94, 0.96, 0.99])
  for (const row of rows) {
    addText(row, LEFT + 8, y, size, 'F2', level <= 2 ? NAVY : BODY)
    y -= leading
  }
  y -= gap
}

function drawTable(rows) {
  if (rows.length < 2) return
  const cols = Math.max(...rows.map((row) => row.length))
  let columnWidths = Array(cols).fill(CONTENT_W / cols)
  if (cols === 2) columnWidths = [CONTENT_W * 0.30, CONTENT_W * 0.70]
  if (cols === 3) columnWidths = [CONTENT_W * 0.20, CONTENT_W * 0.32, CONTENT_W * 0.48]
  if (cols === 4) columnWidths = [CONTENT_W * 0.15, CONTENT_W * 0.28, CONTENT_W * 0.28, CONTENT_W * 0.29]

  const drawRow = (row, rowIndex) => {
    const fontSize = 7.6
    const leading = 9.1
    const cellLines = Array.from({ length: cols }, (_, index) => {
      const width = columnWidths[index]
      return wrapText(row[index] || '', Math.max(7, Math.floor(width / 4.25)))
    })
    const count = Math.max(...cellLines.map((items) => items.length))
    const height = Math.max(19, count * leading + 8)
    ensureSpace(height)
    rect(LEFT, y - height + 5, CONTENT_W, height, rowIndex === 0 ? [0.88, 0.91, 0.96] : (rowIndex % 2 ? [1, 1, 1] : [0.975, 0.98, 0.99]), [0.82, 0.85, 0.89], 0.35)
    let x = LEFT + 5
    for (let index = 0; index < cols; index++) {
      const cellFont = rowIndex === 0 ? 'F2' : 'F1'
      let lineY = y - 7
      for (const cellLine of cellLines[index]) {
        addText(cellLine, x, lineY, fontSize, cellFont, rowIndex === 0 ? NAVY : BODY)
        lineY -= leading
      }
      x += columnWidths[index]
    }
    y -= height
  }

  rows.forEach(drawRow)
  y -= 10
}

function drawCode(lines) {
  const size = 7.1
  const leading = 9.2
  const maxChars = estimateChars(size, CONTENT_W - 18)
  const output = lines.flatMap((lineValue) => wrapText(lineValue, maxChars))
  const height = output.length * leading + 14
  ensureSpace(height)
  rect(LEFT, y - height + 4, CONTENT_W, height, LIGHT, [0.85, 0.88, 0.91], 0.4)
  let lineY = y - 10
  for (const outputLine of output) {
    addText(outputLine, LEFT + 8, lineY, size, 'F1', [0.24, 0.29, 0.36])
    lineY -= leading
  }
  y -= height + 8
}

function drawDiagram(lines) {
  const declaration = lines.find((lineValue) => /^\s*flowchart\s+/i.test(lineValue)) || ''
  const direction = declaration.trim().split(/\s+/)[1]?.toUpperCase() || 'LR'
  const labels = new Map()
  const edges = []
  for (const lineValue of lines) {
    const definitions = /([A-Za-z_]\w*)\s*\[([^\]]+)\]/g
    let definition
    while ((definition = definitions.exec(lineValue))) {
      const label = definition[2].replace(/^\(|\)$/g, '').replace(/\\n/g, ' ').replace(/<br\s*\/?\s*>/gi, ' ')
      labels.set(definition[1], pdfText(label))
    }
    const edgePattern = /([A-Za-z_]\w*)\s*-->(?:\|([^|]+)\|)?\s*([A-Za-z_]\w*)/g
    let edge
    while ((edge = edgePattern.exec(lineValue))) edges.push({ from: edge[1], label: edge[2] || '', to: edge[3] })
  }
  const nodeIds = [...labels.keys()]
  if (!nodeIds.length) { drawCode(lines); return }
  const columns = direction === 'TD' || direction === 'TB' ? 1 : Math.min(4, nodeIds.length)
  const rows = Math.ceil(nodeIds.length / columns)
  const boxGapX = 12
  const boxGapY = 14
  const boxW = (CONTENT_W - (columns - 1) * boxGapX) / columns
  const boxH = 47
  const diagramHeight = rows * boxH + (rows - 1) * boxGapY + 14
  ensureSpace(diagramHeight + 12)
  const top = y - 5
  const centers = new Map()
  nodeIds.forEach((id, index) => {
    const row = Math.floor(index / columns)
    const column = index % columns
    const x = LEFT + column * (boxW + boxGapX)
    const boxTop = top - row * (boxH + boxGapY)
    const bottom = boxTop - boxH
    centers.set(id, { x: x + boxW / 2, y: bottom + boxH / 2 })
  })
  for (const edge of edges) {
    const start = centers.get(edge.from)
    const end = centers.get(edge.to)
    if (!start || !end) continue
    line(start.x, start.y, end.x, end.y, [0.46, 0.55, 0.68], 0.8)
    const angle = Math.atan2(end.y - start.y, end.x - start.x)
    const tipX = end.x - Math.cos(angle) * 5
    const tipY = end.y - Math.sin(angle) * 5
    const leftX = tipX - Math.cos(angle - 0.52) * 5
    const leftY = tipY - Math.sin(angle - 0.52) * 5
    const rightX = tipX - Math.cos(angle + 0.52) * 5
    const rightY = tipY - Math.sin(angle + 0.52) * 5
    commands.push(`q ${rgb([0.46, 0.55, 0.68])} rg ${tipX.toFixed(2)} ${tipY.toFixed(2)} m ${leftX.toFixed(2)} ${leftY.toFixed(2)} l ${rightX.toFixed(2)} ${rightY.toFixed(2)} l h f Q`)
    if (edge.label) {
      const mx = (start.x + end.x) / 2
      const my = (start.y + end.y) / 2 + 5
      addText(edge.label, mx - Math.min(45, edge.label.length * 1.7), my, 5.8, 'F1', SLATE)
    }
  }
  nodeIds.forEach((id, index) => {
    const row = Math.floor(index / columns)
    const column = index % columns
    const x = LEFT + column * (boxW + boxGapX)
    const boxTop = top - row * (boxH + boxGapY)
    const bottom = boxTop - boxH
    rect(x, bottom, boxW, boxH, [0.96, 0.975, 0.99], NAVY, 0.8)
    const textLines = wrapText(labels.get(id), Math.max(10, Math.floor((boxW - 12) / 4.0))).slice(0, 4)
    const textHeight = textLines.length * 8
    let textY = bottom + (boxH + textHeight) / 2 - 5
    for (const textLine of textLines) {
      const textWidth = textLine.length * 3.2
      addText(textLine, x + Math.max(6, (boxW - textWidth) / 2), textY, 6.4, 'F2', NAVY)
      textY -= 8
    }
  })
  y = top - rows * boxH - (rows - 1) * boxGapY - 18
}

function pageBreak() {
  if (commands.length) finishPage()
  beginPage()
}

function drawCover() {
  beginPage()
  rect(0, PAGE_H - 245, PAGE_W, 245, NAVY)
  addText('STUDENT MANAGEMENT SYSTEM', LEFT, PAGE_H - 94, 10, 'F2', [1, 1, 1])
  addText('Final Project Report', LEFT, PAGE_H - 151, 28, 'F2', [1, 1, 1])
  addText('College ERP demonstration | Implementation report', LEFT, PAGE_H - 184, 11, 'F1', [0.89, 0.92, 0.98])
  let fieldY = PAGE_H - 305
  addText('PROJECT SUBMISSION DETAILS', LEFT, fieldY, 9, 'F2', NAVY)
  fieldY -= 27
  const fields = [
    'Student name: ______________________________',
    'Roll number: ______________________________',
    'College name: ______________________________',
    'Department: ______________________________',
    'Project guide: ______________________________',
    'Academic session: ______________________________',
    'Submission date: ______________________________',
  ]
  for (const field of fields) {
    addText(field, LEFT, fieldY, 10, 'F1', BODY)
    fieldY -= 27
  }
  line(LEFT, fieldY - 9, PAGE_W - RIGHT, fieldY - 9, [0.82, 0.85, 0.89], 0.8)
  addText('Source and exported report are editable/rebuildable within the project documentation.', LEFT, fieldY - 33, 8.5, 'F1', SLATE)
  finishPage()
}

function drawTableOfContents() {
  beginPage()
  heading('Contents', 1)
  const entries = [
    'Certificate', 'Declaration', 'Acknowledgement', 'Abstract',
    'Chapter 1. Introduction', 'Chapter 2. Problem statement and objectives',
    'Chapter 3. Existing and proposed systems', 'Chapter 4. Requirements and technology stack',
    'Chapter 5. System architecture and workflow', 'Chapter 6. Modules and role portals',
    'Chapter 7. Departments and record model', 'Chapter 8. API structure',
    'Chapter 9. Testing and validation', 'Chapter 10. Security and access control',
    'Chapter 11. Limitations and future scope', 'Chapter 12. Conclusion',
    'Chapter 13. References', 'Screenshot checklist',
  ]
  entries.forEach((entry, index) => paragraph(`${String(index + 1).padStart(2, '0')}   ${entry}`, { size: 9.5, after: 4 }))
  finishPage()
}

drawCover()
drawTableOfContents()

const lines = source.split(/\r?\n/)
let inCover = false
let coverDone = false
let inToc = false
let codeLines = null
let tableRows = []
let paragraphLines = []

function flushParagraph() {
  if (!paragraphLines.length) return
  const raw = paragraphLines.join(' ').replace(/\s+/g, ' ').trim()
  paragraphLines = []
  if (!raw) return
  let text = raw.replace(/\*\*(.*?)\*\*/g, '$1').replace(/`([^`]*)`/g, '$1')
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
  paragraph(text)
}

function flushTable() {
  if (!tableRows.length) return
  const rows = tableRows.map((row) => row.split('|').slice(1, -1).map((cell) => cell.trim()))
  const normalized = rows.filter((row) => !row.every((cell) => /^:?-{3,}:?$/.test(cell)))
  drawTable(normalized)
  tableRows = []
}

for (let index = 0; index < lines.length; index++) {
  const raw = lines[index]
  const trimmed = raw.trim()

  if (!coverDone && trimmed === '### Cover page') { inCover = true; continue }
  if (inCover) {
    if (trimmed === '---') { inCover = false; coverDone = true }
    continue
  }
  if (trimmed === '### Table of contents') { inToc = true; continue }
  if (inToc) {
    if (trimmed === '---') inToc = false
    continue
  }

  if (trimmed.startsWith('```')) {
    flushParagraph(); flushTable()
    if (codeLines) {
      if (codeLines.some((lineValue) => /^\s*flowchart\s+/i.test(lineValue))) drawDiagram(codeLines)
      else drawCode(codeLines)
      codeLines = null
    }
    else codeLines = []
    continue
  }
  if (codeLines) { codeLines.push(raw); continue }

  if (trimmed.startsWith('|')) { flushParagraph(); tableRows.push(trimmed); continue }
  flushTable()

  if (!trimmed || trimmed === '---') { flushParagraph(); continue }
  if (/^#{1,4}\s/.test(trimmed)) {
    flushParagraph()
    const level = trimmed.match(/^#+/)[0].length
    let title = trimmed.replace(/^#+\s+/, '')
    if (title === 'Student Management System' || title === 'Final Project Report' || title === 'Table of contents') continue
    if ((level === 2 && title.startsWith('Chapter ')) || title === 'Certificate' || title === 'Declaration' || title === 'Acknowledgement' || title === 'Abstract' || title === 'Screenshot checklist') pageBreak()
    if (title === 'Table of contents') continue
    heading(title, level)
    continue
  }
  if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
    flushParagraph()
    const bullet = /^\d+\./.test(trimmed) ? trimmed.match(/^\d+\./)[0] : '-'
    paragraph(`${bullet}  ${trimmed.replace(/^([-*]|\d+\.)\s+/, '').replace(/\*\*(.*?)\*\*/g, '$1').replace(/`([^`]*)`/g, '$1')}`, { indent: 10, size: 9, after: 3 })
    continue
  }
  paragraphLines.push(trimmed)
}
flushParagraph()
flushTable()
if (commands.length) finishPage()

// A final branded header/footer and stable page numbering are applied after
// content layout so no source page needs to know its eventual page number.
const finalPages = pages.map((content, index) => {
  const header = [
    'q', `${rgb(NAVY)} rg`, `0 ${PAGE_H - 7} ${PAGE_W} 7 re f`, 'Q',
    'BT /F2 7 Tf', `${rgb(SLATE)} rg`, `1 0 0 1 ${LEFT} ${PAGE_H - 35} Tm`, '(STUDENT MANAGEMENT SYSTEM  |  FINAL PROJECT REPORT) Tj ET',
    `q ${rgb([0.82, 0.85, 0.89])} RG 0.45 w ${LEFT} ${PAGE_H - 44} m ${PAGE_W - RIGHT} ${PAGE_H - 44} l S Q`,
  ].join('\n')
  const footer = [
    `q ${rgb([0.82, 0.85, 0.89])} RG 0.45 w ${LEFT} 45 m ${PAGE_W - RIGHT} 45 l S Q`,
    `BT /F1 8 Tf ${rgb(SLATE)} rg 1 0 0 1 ${LEFT} 29 Tm (SMSS  |  Documentation build) Tj ET`,
    `BT /F1 8 Tf ${rgb(SLATE)} rg 1 0 0 1 ${PAGE_W - RIGHT - 54} 29 Tm (Page ${index + 1} of ${pages.length}) Tj ET`,
  ].join('\n')
  return `${header}\n${content}\n${footer}`
})

function makePdf(pageContents) {
  const objects = []
  const addObject = (body) => { objects.push(body); return objects.length }
  const catalogId = addObject('')
  const pagesId = addObject('')
  const regularId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  const boldId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
  const pageIds = []

  for (const content of pageContents) {
    const stream = Buffer.from(content, 'latin1')
    const streamId = addObject(`<< /Length ${stream.length} >>\nstream\n${stream.toString('latin1')}\nendstream`)
    const pageId = addObject(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${regularId} 0 R /F2 ${boldId} 0 R >> >> /Contents ${streamId} 0 R >>`)
    pageIds.push(pageId)
  }
  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`

  let output = '%PDF-1.4\n%SMSS\n'
  const offsets = [0]
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(output, 'latin1'))
    output += `${index + 1} 0 obj\n${object}\nendobj\n`
  })
  const xrefOffset = Buffer.byteLength(output, 'latin1')
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets.slice(1)) output += `${String(offset).padStart(10, '0')} 00000 n \n`
  output += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  return Buffer.from(output, 'latin1')
}

fs.writeFileSync(outputPath, makePdf(finalPages))
console.log(`Created ${outputPath} (${pages.length} A4 pages).`)
