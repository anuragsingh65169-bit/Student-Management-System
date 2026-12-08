import { useCallback, useMemo, useState } from 'react'
import DeleteConfirmation from '../../components/admin/DeleteConfirmation.jsx'
import LeaveRequestDetails from '../../components/admin/LeaveRequestDetails.jsx'
import LeaveReviewDialog from '../../components/admin/LeaveReviewDialog.jsx'
import ManagementNotice from '../../components/admin/ManagementNotice.jsx'
import ManagementPageHeader from '../../components/admin/ManagementPageHeader.jsx'
import RecordLoadState from '../../components/admin/RecordLoadState.jsx'
import RecordTable from '../../components/admin/RecordTable.jsx'
import StatusBadge from '../../components/admin/StatusBadge.jsx'
import BarChart from '../../components/visualizations/BarChart.jsx'
import useAdminRecords from '../../hooks/useAdminRecords.js'
import { deleteLeaveRequest, getLeaveRequests, reviewLeaveRequest } from '../../services/leaveRequestService.js'
import { getStudents } from '../../services/studentService.js'
import { formatDate, formatDateTime } from '../../utils/formatters.js'
import { useAuth } from '../../auth/AuthContext.jsx'

export default function LeaveRequestsPage() {
  const { user } = useAuth()
  const canApprove = user.permissions?.includes('APPROVE')
  const canDelete = user.permissions?.includes('DELETE')
  const loader = useCallback(async () => {
    const [records, students] = await Promise.all([getLeaveRequests(), getStudents()])
    return { records, students }
  }, [])
  const { records, data, loading, error, refresh, retry } = useAdminRecords(loader)
  const students = data?.students || []
  const studentNames = useMemo(() => new Map(students.map((student) => [student.studentId, student.fullName])), [students])
  const [filters, setFilters] = useState({ search: '', status: '', fromDate: '', toDate: '' })
  const [detailsTarget, setDetailsTarget] = useState(null)
  const [reviewTarget, setReviewTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deletePending, setDeletePending] = useState(false)
  const [notice, setNotice] = useState(null)

  const visibleRecords = useMemo(() => records.filter((record) =>
    (!filters.search || `${record.studentId} ${studentNames.get(record.studentId) || ''}`.toLowerCase().includes(filters.search.trim().toLowerCase()))
    && (!filters.status || record.status === filters.status)
    && (!filters.fromDate || record.startDate >= filters.fromDate)
    && (!filters.toDate || record.startDate <= filters.toDate),
  ), [records, filters, studentNames])

  const statusCounts = useMemo(() => records.reduce((counts, record) => {
    if (Object.hasOwn(counts, record.status)) counts[record.status] += 1
    return counts
  }, { Pending: 0, Approved: 0, Rejected: 0 }), [records])

  async function confirmReview(comment) {
    const target = reviewTarget
    await reviewLeaveRequest(target.id, target.decision, comment)
    setReviewTarget(null)
    const refreshed = await refresh()
    setNotice({ type: 'success', message: refreshed ? `Request ${target.decision.toLowerCase()}.` : 'Review saved, but the list could not refresh. Retry to view the latest requests.' })
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeletePending(true)
    try {
      await deleteLeaveRequest(deleteTarget.id)
      setDeleteTarget(null)
      const refreshed = await refresh()
      setNotice({ type: 'success', message: refreshed ? 'Leave request deleted.' : 'Request deleted, but the list could not refresh. Retry to view the latest requests.' })
    } catch (deleteError) {
      setDeleteTarget(null)
      setNotice({ type: 'error', message: deleteError.message || 'Leave request could not be deleted.' })
    } finally {
      setDeletePending(false)
    }
  }

  return (
    <>
      <ManagementPageHeader title="Leave Requests" description="Review student leave requests and record a staff decision." />
      <ManagementNotice notice={notice} />
      {!loading && !error && <section className="leave-visual-summary" aria-label="Leave request overview">
        <div className="leave-status-summary" aria-label="Leave request totals">
          {['Pending', 'Approved', 'Rejected'].map((status) => <div className={`leave-status-count leave-${status.toLowerCase()}`} key={status}><span>{status}</span><strong>{statusCounts[status]}</strong></div>)}
        </div>
        <BarChart title="Request status" description="Counts from the leave request records." items={records.length ? ['Pending', 'Approved', 'Rejected'].map((label) => ({ label, value: statusCounts[label], tone: `bar-${label.toLowerCase()}` })) : []} emptyMessage="No leave requests are available." formatValue={(value) => `${value} requests`} />
      </section>}
      <section className="management-panel" aria-label="Leave requests">
        <div className="management-filters leave-filters">
          <label className="leave-search-filter"><span>Search student ID or name</span><input type="search" value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} placeholder="Name or student ID" /></label>
          <label><span>Status</span><select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">All statuses</option><option>Pending</option><option>Approved</option><option>Rejected</option></select></label>
          <label><span>Leave starts on or after</span><input type="date" value={filters.fromDate} onChange={(event) => setFilters({ ...filters, fromDate: event.target.value })} /></label>
          <label><span>Leave starts on or before</span><input type="date" value={filters.toDate} onChange={(event) => setFilters({ ...filters, toDate: event.target.value })} /></label>
          <p className="leave-review-policy">Only Pending requests can be reviewed in this panel.</p>
        </div>
        <RecordLoadState loading={loading} error={error} onRetry={retry}>
          <p className="management-result-count" aria-live="polite">Showing {visibleRecords.length} of {records.length} requests</p>
          <RecordTable records={visibleRecords} emptyTitle={records.length ? 'No matching requests' : 'No leave requests yet'} emptyMessage={records.length ? 'Change the filters to see leave requests.' : 'Submitted leave requests will appear here for review.'} columns={[
            { key: 'student', label: 'Student', render: (record) => <><strong>{studentNames.get(record.studentId) || 'Student unavailable'}</strong><small>{record.studentId}</small></> },
            { key: 'dates', label: 'Request dates', render: (record) => <>{formatDate(record.startDate)}<small>to {formatDate(record.endDate)}</small></> },
            { key: 'reason', label: 'Reason', render: (record) => <span className="reason-cell">{record.reason}</span> },
            { key: 'submitted', label: 'Submitted', render: (record) => formatDateTime(record.submittedAt) },
            { key: 'status', label: 'Status', render: (record) => <StatusBadge status={record.status} /> },
            { key: 'reviewComment', label: 'Review comment', render: (record) => record.reviewComment || '—' },
          ]} getActions={(record) => [
            { label: 'Details', onClick: () => setDetailsTarget(record) },
            ...(canApprove && record.status === 'Pending' ? [
              { label: 'Approve', positive: true, onClick: () => { setNotice(null); setReviewTarget({ ...record, decision: 'Approved' }) } },
              { label: 'Reject', danger: true, onClick: () => { setNotice(null); setReviewTarget({ ...record, decision: 'Rejected' }) } },
            ] : []),
            ...(canDelete ? [{ label: 'Delete', danger: true, onClick: () => setDeleteTarget(record) }] : []),
          ]} />
        </RecordLoadState>
      </section>
      {detailsTarget && <LeaveRequestDetails request={detailsTarget} studentName={studentNames.get(detailsTarget.studentId) || 'Student unavailable'} onClose={() => setDetailsTarget(null)} />}
      {canApprove && reviewTarget && <LeaveReviewDialog request={reviewTarget} decision={reviewTarget.decision} studentName={studentNames.get(reviewTarget.studentId) || reviewTarget.studentId} onConfirm={confirmReview} onCancel={() => setReviewTarget(null)} />}
      {canDelete && deleteTarget && <DeleteConfirmation title="Delete leave request?" message={`Delete the leave request from ${studentNames.get(deleteTarget.studentId) || deleteTarget.studentId} for ${formatDate(deleteTarget.startDate)} to ${formatDate(deleteTarget.endDate)}?`} onConfirm={confirmDelete} onCancel={() => setDeleteTarget(null)} pending={deletePending} />}
    </>
  )
}
