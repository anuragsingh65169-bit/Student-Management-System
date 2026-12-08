export function getGradeScore(record) {
  if (!record || record.marksObtained === '' || record.marksObtained === null || record.marksObtained === undefined || record.maxMarks === '' || record.maxMarks === null || record.maxMarks === undefined) return null
  const marks = Number(record.marksObtained)
  const maximum = Number(record.maxMarks)
  if (!Number.isFinite(marks) || !Number.isFinite(maximum) || maximum <= 0 || marks < 0 || marks > maximum) return null
  return { marks, maximum, percentage: (marks / maximum) * 100 }
}
