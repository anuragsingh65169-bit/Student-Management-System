import { useMemo, useRef, useState } from 'react'
import StatusBadge from '../admin/StatusBadge.jsx'
import ProgressBar from './ProgressBar.jsx'
import { ATTENDANCE_THRESHOLD_PERCENT, getAttendanceSummary, getLocalDateKey, isAttendedAttendance } from '../../utils/attendanceAnalytics.js'
import { formatDate } from '../../utils/formatters.js'

const viewOptions = [
  ['modern', 'Modern Bar'],
  ['horizontal', 'Horizontal Bar'],
  ['donut', 'Donut'],
]

const tabs = [
  { id: 'progress', label: 'Subject Progress', icon: 'chart' },
  { id: 'today', label: "Today's Attendance", icon: 'calendar' },
  { id: 'breakdown', label: 'Subject Breakdown', icon: 'list' },
]

function TabIcon({ type }) {
  const paths = {
    chart: <><path d="M4 19V9m5 10V5m5 14v-7m5 7V3"/><path d="M2 21h20"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h3m-3 3h3"/></>,
    list: <><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></>,
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[type]}</svg>
}

function AttendanceLegend({ attendedLabel, totalLabel }) {
  return <div className="attendance-chart-legend" aria-label="Chart legend">
    <span><i className="legend-swatch attended-swatch" />{attendedLabel}</span>
    <span><i className="legend-swatch total-swatch" />{totalLabel}</span>
  </div>
}

function ModernBarChart({ subjects }) {
  const width = Math.max(720, 128 + subjects.length * 92)
  const height = 326
  const left = 52
  const right = 18
  const top = 23
  const bottom = 69
  const plotHeight = height - top - bottom
  const plotWidth = width - left - right
  const max = Math.max(1, ...subjects.map((subject) => subject.total))
  const groupWidth = subjects.length ? plotWidth / subjects.length : plotWidth
  const barWidth = Math.min(27, groupWidth * 0.26)
  const tickCount = Math.min(4, max)
  const ticks = Array.from({ length: tickCount + 1 }, (_, index) => Math.round((max * index) / tickCount))

  return <div className="attendance-chart-scroll">
    <svg className="attendance-chart-svg" style={{ minWidth: `${width}px` }} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Grouped bar chart comparing attended and total attendance entries for each subject">
      {ticks.map((tick, index) => {
        const y = top + plotHeight - (tick / max) * plotHeight
        return <g key={`${tick}-${index}`}><line className="chart-grid-line" x1={left} x2={width - right} y1={y} y2={y} /><text className="chart-tick" x={left - 10} y={y + 4} textAnchor="end">{tick}</text></g>
      })}
      <line className="chart-axis-line" x1={left} x2={left} y1={top} y2={top + plotHeight} />
      <line className="chart-axis-line" x1={left} x2={width - right} y1={top + plotHeight} y2={top + plotHeight} />
      <text className="chart-axis-label" transform={`translate(15 ${top + plotHeight / 2}) rotate(-90)`} textAnchor="middle">Attendance entries</text>
      {subjects.map((subject, index) => {
        const center = left + groupWidth * (index + .5)
        const totalHeight = (subject.total / max) * plotHeight
        const attendedHeight = (subject.attended / max) * plotHeight
        const label = subject.subject.length > 18 ? `${subject.subject.slice(0, 17)}…` : subject.subject
        return <g key={subject.subject}>
          <title>{`${subject.subject}: ${subject.attended} attended of ${subject.total} total entries (${subject.percentage.toFixed(1)}%)`}</title>
          <rect className="chart-bar-total" x={center - barWidth - 2} y={top + plotHeight - totalHeight} width={barWidth} height={totalHeight} rx="5" />
          <rect className="chart-bar-attended" x={center + 2} y={top + plotHeight - attendedHeight} width={barWidth} height={attendedHeight} rx="5" />
          <text className="chart-subject-label" x={center} y={top + plotHeight + 18} textAnchor="middle">{label}</text>
          <text className="chart-subject-total" x={center} y={top + plotHeight + 33} textAnchor="middle">{subject.attended}/{subject.total}</text>
        </g>
      })}
      <text className="chart-axis-label" x={left + plotWidth / 2} y={height - 8} textAnchor="middle">Subject</text>
    </svg>
  </div>
}

function HorizontalBarChart({ subjects }) {
  const max = Math.max(1, ...subjects.map((subject) => subject.total))
  return <ul className="attendance-horizontal-list">
    {subjects.map((subject) => <li key={subject.subject}>
      <h3>{subject.subject}</h3>
      <div className="horizontal-entry"><span>Attended</span><div className="horizontal-track" role="img" aria-label={`${subject.attended} attended entries`}><span className="horizontal-fill attended-fill" style={{ width: `${(subject.attended / max) * 100}%` }} /></div><strong>{subject.attended}</strong></div>
      <div className="horizontal-entry"><span>Total</span><div className="horizontal-track" role="img" aria-label={`${subject.total} total entries`}><span className="horizontal-fill total-fill" style={{ width: `${(subject.total / max) * 100}%` }} /></div><strong>{subject.total}</strong></div>
      <small>{subject.percentage.toFixed(1)}% attendance</small>
    </li>)}
  </ul>
}

function DonutChart({ summary }) {
  const radius = 57
  const circumference = 2 * Math.PI * radius
  const segments = [
    { label: 'Attended', value: summary.attended, tone: 'donut-attended' },
    { label: 'Missed', value: summary.missed, tone: 'donut-missed' },
    { label: 'Unclassified', value: summary.unclassified, tone: 'donut-other' },
  ]
  let consumed = 0
  return <div className="attendance-donut-layout">
    <svg className="attendance-donut" viewBox="0 0 160 160" role="img" aria-label={`${summary.attended} attended entries, ${summary.missed} missed entries, ${summary.unclassified} unclassified entries`}>
      <circle className="donut-track" cx="80" cy="80" r={radius} />
      {summary.total > 0 && segments.filter((segment) => segment.value > 0).map((segment) => {
        const length = (segment.value / summary.total) * circumference
        const offset = consumed
        consumed += length
        return <circle key={segment.label} className={`donut-segment ${segment.tone}`} cx="80" cy="80" r={radius} strokeDasharray={`${length} ${circumference - length}`} strokeDashoffset={-offset} />
      })}
      <text className="donut-center-value" x="80" y="78" textAnchor="middle">{summary.percentage === null ? '—' : `${summary.percentage.toFixed(0)}%`}</text>
      <text className="donut-center-label" x="80" y="96" textAnchor="middle">attended</text>
    </svg>
    <ul className="donut-legend">{segments.map((segment) => <li key={segment.label}><span className={`legend-swatch ${segment.tone}`} />{segment.label}<strong>{segment.value}</strong></li>)}</ul>
  </div>
}

function SubjectProgressView({ summary, chartView, attendedLabel, totalLabel, loading, error }) {
  if (loading) return <p className="attendance-view-state" role="status">Loading attendance records…</p>
  if (error) return <p className="attendance-view-state" role="alert">Attendance data could not be loaded. Retry from the containing page.</p>
  if (!summary.total) return <p className="attendance-view-state">No attendance entries are available for the chart.</p>

  return <>
    <AttendanceLegend attendedLabel={attendedLabel} totalLabel={totalLabel} />
    {chartView === 'modern' && <ModernBarChart subjects={summary.subjects} />}
    {chartView === 'horizontal' && <HorizontalBarChart subjects={summary.subjects} />}
    {chartView === 'donut' && <DonutChart summary={summary} />}
    <p className="attendance-definition">Attended counts include Present and Late records; total counts include every recorded attendance entry.</p>
  </>
}

export default function AttendanceAnalytics({ records = [], semesterLabel = 'Semester unavailable', scope = 'student', studentNames, loading = false, error = false, thresholdPercent = ATTENDANCE_THRESHOLD_PERCENT }) {
  const [activeTab, setActiveTab] = useState('progress')
  const [chartView, setChartView] = useState('modern')
  const tabRefs = useRef([])
  const currentDate = getLocalDateKey()
  const summary = useMemo(() => getAttendanceSummary(records), [records])
  const todaysRecords = useMemo(() => records.filter((record) => record.date === currentDate), [records, currentDate])
  const attendedLabel = scope === 'student' ? 'Attended classes (Present + Late)' : 'Attended entries (Present + Late)'
  const totalLabel = scope === 'student' ? 'Recorded class entries' : 'Student attendance entries'
  const todayAttended = todaysRecords.filter(isAttendedAttendance).length
  const selectedIndex = tabs.findIndex((tab) => tab.id === activeTab)

  function handleTabKeyDown(event, index) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    const direction = event.key === 'ArrowRight' ? 1 : -1
    const nextIndex = (index + direction + tabs.length) % tabs.length
    setActiveTab(tabs[nextIndex].id)
    tabRefs.current[nextIndex]?.focus()
  }

  const belowThresholdCount = summary.subjects.filter((subject) => subject.percentage !== null && subject.percentage < thresholdPercent).length
  const alertText = loading ? 'Loading attendance' : error ? 'Attendance unavailable' : summary.total === 0 ? 'No attendance records' : belowThresholdCount ? `${belowThresholdCount} subject${belowThresholdCount === 1 ? '' : 's'} below ${thresholdPercent}%` : `No subjects below ${thresholdPercent}%`

  return <section className="attendance-analytics" aria-labelledby="attendance-analytics-title">
    <div className="attendance-analytics-heading">
      <div><p className="eyebrow">ATTENDANCE ANALYTICS</p><h2 id="attendance-analytics-title">Attendance overview</h2><p>Subject-level view built from recorded attendance entries.</p></div>
      <div className="attendance-sync-note"><span className={`sync-indicator${loading ? ' sync-loading' : error ? ' sync-error' : ''}`} />Live view · local demo API<small>No external ERP connection</small></div>
    </div>

    <div className="attendance-analytics-summary">
      <div className="cumulative-attendance">
        <span>Cumulative attendance</span>
        <strong>{loading ? 'Loading…' : error ? 'Unavailable' : summary.percentage === null ? 'No records' : `${summary.percentage.toFixed(1)}%`}</strong>
        <small>{loading ? 'Loading attendance entries…' : error ? 'Attendance entries could not be loaded.' : summary.total ? `${summary.attended} attended of ${summary.total} total entries · Present and Late count as attended` : 'No percentage is calculated when there are no attendance entries.'}</small>
      </div>
      <div className="attendance-alert-block">
        <span>Attendance alert</span>
        <strong className={`attendance-alert-pill${!loading && !error && summary.belowThreshold.length ? ' is-warning' : ''}`}>{alertText}</strong>
        <small>{scope === 'admin' ? 'Configured threshold' : 'Default threshold'}: {thresholdPercent}%</small>
      </div>
      <div className="attendance-semester-block"><span>Semester</span><strong>{semesterLabel || 'Unavailable'}</strong><small>{scope === 'student' ? 'From the linked student profile' : 'Attendance entries across the selected dataset'}</small></div>
    </div>

    <div className="attendance-tabs" role="tablist" aria-label="Attendance visualizations">
      {tabs.map((tab, index) => <button key={tab.id} ref={(element) => { tabRefs.current[index] = element }} id={`attendance-${tab.id}-tab`} className={activeTab === tab.id ? 'is-active' : ''} type="button" role="tab" aria-selected={activeTab === tab.id} aria-controls={`attendance-${tab.id}-panel`} tabIndex={activeTab === tab.id ? 0 : -1} onClick={() => setActiveTab(tab.id)} onKeyDown={(event) => handleTabKeyDown(event, index)}>
        <TabIcon type={tab.icon} /><span>{tab.label}</span>
      </button>)}
    </div>

    <div className="attendance-tab-panel" id={`attendance-${activeTab}-panel`} role="tabpanel" aria-labelledby={`attendance-${activeTab}-tab`} tabIndex="0">
      {activeTab === 'progress' && <>
        <div className="attendance-chart-heading"><div><h3>Subject progress</h3><p>Compare attended and total recorded entries for each subject.</p></div>
          <label className="chart-view-selector"><span>Chart view</span><select value={chartView} onChange={(event) => setChartView(event.target.value)}><option value="modern">Modern Bar</option><option value="horizontal">Horizontal Bar</option><option value="donut">Donut</option></select></label>
        </div>
        <SubjectProgressView summary={summary} chartView={chartView} attendedLabel={attendedLabel} totalLabel={totalLabel} loading={loading} error={error} />
      </>}
      {activeTab === 'today' && <section className="today-attendance-view" aria-label="Today's attendance records">
        <div className="today-attendance-heading"><div><h3>Today's attendance</h3><p>{formatDate(currentDate)} · {loading || error ? '—' : `${todaysRecords.length} attendance entr${todaysRecords.length === 1 ? 'y' : 'ies'} · ${todayAttended} attended`}</p></div><span className="demo-badge">LOCAL DEMO DATA</span></div>
        {loading ? <p className="attendance-view-state" role="status">Loading today's records…</p> : error ? <p className="attendance-view-state" role="alert">Today's attendance could not be loaded.</p> : todaysRecords.length === 0 ? <div className="attendance-empty-state"><strong>No attendance entries for today</strong><p>Only entries returned by the attendance API are shown. No timetable or live class feed is connected.</p></div> : <div className="today-record-list">
          {todaysRecords.map((record) => <article className="today-record-row" key={record.id}>
            <span className={`today-status-indicator today-status-${String(record.status).toLowerCase()}`} aria-hidden="true" />
            <div className="today-record-subject"><strong>{record.subject || 'Subject not specified'}</strong><small>{scope === 'admin' ? studentNames?.get(record.studentId) || record.studentId : 'Your attendance record'}</small></div>
            <StatusBadge status={record.status} />
            <span className="today-record-count">1 recorded entry</span>
          </article>)}
        </div>}
        <p className="attendance-definition">The API stores one attendance record per student, subject, and date; it does not provide a separate count of scheduled classes.</p>
      </section>}
      {activeTab === 'breakdown' && <section className="subject-breakdown-view" aria-label="Subject attendance breakdown">
        <div className="subject-breakdown-heading"><div><h3>Subject-wise breakdown</h3><p>Subject percentages use attended entries divided by that subject's recorded entries.</p></div></div>
        {loading ? <p className="attendance-view-state" role="status">Loading subject records…</p> : error ? <p className="attendance-view-state" role="alert">Subject attendance could not be loaded.</p> : summary.subjects.length === 0 ? <p className="attendance-view-state">No subject attendance records are available.</p> : <div className="subject-breakdown-list">
          {summary.subjects.map((subject) => <article className="subject-breakdown-row" key={subject.subject}>
            <div className="subject-breakdown-title"><div><h4>{subject.subject}</h4><small>{subject.attended} attended · {subject.missed} absent · {subject.late} late · {subject.total} total entries</small></div>
              <span className={`analytics-status analytics-${subject.percentage < thresholdPercent ? 'below-threshold' : subject.percentage < 85 ? 'needs-attention' : 'good'}`}>{subject.percentage < thresholdPercent ? 'Below Threshold' : subject.percentage < 85 ? 'Needs Attention' : 'Good'}</span>
            </div>
            <ProgressBar label={`${subject.subject} attendance`} value={subject.percentage} detail={`${subject.percentage.toFixed(1)}% · ${subject.attended} of ${subject.total} entries · threshold ${thresholdPercent}%`} tone={subject.percentage >= thresholdPercent ? 'teal' : ''} />
          </article>)}
        </div>}
      </section>}
    </div>
  </section>
}
