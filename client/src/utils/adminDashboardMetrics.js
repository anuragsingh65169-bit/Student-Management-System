import { isAttendedAttendance } from './attendanceAnalytics.js'
import { getGradeScore } from './recordMetrics.js'

export function getAdminDashboardMetrics({ attendance = [], grades = [], fees = [] } = {}) {
  const attendedCount = attendance.filter(isAttendedAttendance).length
  const gradeScores = grades.map(getGradeScore).filter(Boolean)
  const totalMarks = gradeScores.reduce((sum, score) => sum + score.marks, 0)
  const totalMaximum = gradeScores.reduce((sum, score) => sum + score.maximum, 0)
  const balancesValid = fees.length > 0 && fees.every((record) => typeof record.balance === 'number' && Number.isFinite(record.balance) && record.balance >= 0)
  const paidAmountsValid = fees.length > 0 && fees.every((record) => typeof record.paidAmount === 'number' && Number.isFinite(record.paidAmount) && record.paidAmount >= 0)

  return {
    attendedCount,
    attendanceRate: attendance.length ? (attendedCount / attendance.length) * 100 : null,
    validGradeCount: gradeScores.length,
    academicAverage: totalMaximum ? (totalMarks / totalMaximum) * 100 : null,
    totalCollected: paidAmountsValid ? fees.reduce((sum, record) => sum + record.paidAmount, 0) : null,
    totalOutstanding: balancesValid ? fees.reduce((sum, record) => sum + record.balance, 0) : null,
    outstandingFeeCount: fees.filter((record) => typeof record.balance === 'number' && record.balance > 0).length,
  }
}
