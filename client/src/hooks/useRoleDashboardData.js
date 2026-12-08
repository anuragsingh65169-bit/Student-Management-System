import { useCallback, useEffect, useState } from 'react'
import { getAttendance } from '../services/attendanceService.js'
import { getGrades } from '../services/gradeService.js'
import { getStudents } from '../services/studentService.js'
import { getFees } from '../services/feeService.js'
import { getLeaveRequests } from '../services/leaveRequestService.js'
import { getHodAccounts } from '../services/reportService.js'
import { getDeanApprovals } from '../services/deanApprovalService.js'

const initialValue = (keys) => Object.fromEntries(keys.map((key) => [key, { status: 'loading', records: [], error: '' }]))

export default function useRoleDashboardData(role) {
  const keys = role === 'dean' ? ['students', 'attendance', 'grades', 'fees', 'leave', 'hods', 'approvals'] : ['students', 'attendance', 'grades']
  const [retryKey, setRetryKey] = useState(0)
  const [resources, setResources] = useState(() => initialValue(keys))

  useEffect(() => {
    let active = true
    const loaders = {
      students: getStudents,
      attendance: getAttendance,
      grades: getGrades,
      ...(role === 'dean' ? { fees: getFees, leave: getLeaveRequests, hods: getHodAccounts, approvals: getDeanApprovals } : {}),
    }
    setResources(initialValue(Object.keys(loaders)))
    Promise.allSettled(Object.entries(loaders).map(([, load]) => load())).then((results) => {
      if (!active) return
      const next = {}
      Object.keys(loaders).forEach((key, index) => {
        const result = results[index]
        const value = result.status === 'fulfilled' ? result.value : null
        const records = key === 'hods' && Array.isArray(value) ? value : Array.isArray(value) ? value : []
        next[key] = result.status === 'fulfilled' && Array.isArray(value)
          ? { status: 'ready', records, error: '' }
          : { status: 'error', records: [], error: result.status === 'rejected' ? result.reason?.message || 'Records could not be loaded.' : 'The service returned an unexpected response.' }
      })
      setResources(next)
    })
    return () => { active = false }
  }, [role, retryKey])

  const refresh = useCallback(() => setRetryKey((value) => value + 1), [])
  return { resources, refresh }
}
