export const ATTENDANCE_THRESHOLD_PERCENT = 75
export const ATTENDANCE_GOOD_PERCENT = 85
export const ATTENDED_STATUSES = new Set(['Present', 'Late'])

export function isAttendedAttendance(record) {
  return ATTENDED_STATUSES.has(record?.status)
}

export function getAttendanceSummary(records) {
  const entries = Array.isArray(records) ? records : []
  const totals = { total: entries.length, attended: 0, present: 0, late: 0, missed: 0, unclassified: 0 }
  const subjects = new Map()

  for (const record of entries) {
    const subjectName = String(record.subject || '').trim() || 'Subject not specified'
    const subject = subjects.get(subjectName) || { subject: subjectName, total: 0, attended: 0, present: 0, late: 0, missed: 0, unclassified: 0 }
    subject.total += 1
    if (record.status === 'Present') {
      subject.present += 1
      subject.attended += 1
      totals.present += 1
      totals.attended += 1
    } else if (record.status === 'Late') {
      subject.late += 1
      subject.attended += 1
      totals.late += 1
      totals.attended += 1
    } else if (record.status === 'Absent') {
      subject.missed += 1
      totals.missed += 1
    } else {
      subject.unclassified += 1
      totals.unclassified += 1
    }
    subjects.set(subjectName, subject)
  }

  const subjectSummaries = [...subjects.values()]
    .map((subject) => ({
      ...subject,
      percentage: subject.total ? (subject.attended / subject.total) * 100 : null,
      attendanceLabel: subject.total === 0 ? 'Unavailable' : subject.attended / subject.total >= ATTENDANCE_GOOD_PERCENT / 100 ? 'Good' : subject.attended / subject.total >= ATTENDANCE_THRESHOLD_PERCENT / 100 ? 'Needs Attention' : 'Below Threshold',
    }))
    .sort((a, b) => a.subject.localeCompare(b.subject))

  return {
    ...totals,
    percentage: totals.total ? (totals.attended / totals.total) * 100 : null,
    subjects: subjectSummaries,
    belowThreshold: subjectSummaries.filter((subject) => subject.percentage !== null && subject.percentage < ATTENDANCE_THRESHOLD_PERCENT),
  }
}

export function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
