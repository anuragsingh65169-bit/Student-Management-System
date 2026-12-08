function csvValue(value) {
  const raw = value === null || value === undefined ? '' : String(value)
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return `"${safe.replaceAll('"', '""')}"`
}

export function buildReportCsv(report) {
  const header = report.columns.map((column) => csvValue(column.label)).join(',')
  const body = report.rows.map((row) => report.columns.map((column) => csvValue(row[column.key])).join(',')).join('\r\n')
  return `\uFEFF${header}\r\n${body}`
}

export function reportCsvFilename(title) {
  return `${String(title).toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}.csv`
}
