const currencyFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })

export function formatCurrency(value) {
  if (value === null || value === undefined || String(value).trim() === '') return '—'
  const amount = Number(value)
  return Number.isFinite(amount) ? currencyFormatter.format(amount) : '—'
}

export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function formatDate(value) {
  if (typeof value !== 'string' || !value) return '—'
  const dateValue = value.slice(0, 10)
  if (!isValidDate(dateValue)) return '—'
  const date = new Date(`${dateValue}T00:00:00`)
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

export function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date)
}

export function statusClass(value) {
  const normalized = String(value || '').toLowerCase()
  if (normalized === 'present' || normalized === 'paid' || normalized === 'approved') return 'status-positive'
  if (normalized === 'partial' || normalized === 'pending') return 'status-caution'
  if (normalized === 'late') return 'status-info'
  if (normalized === 'absent' || normalized === 'rejected' || normalized === 'overdue') return 'status-negative'
  return 'status-neutral'
}
