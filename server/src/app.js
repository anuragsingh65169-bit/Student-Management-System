import express from 'express'
import attendanceRouter from './routes/attendance.js'
import authRouter from './routes/auth.js'
import feesRouter from './routes/fees.js'
import gradesRouter from './routes/grades.js'
import leaveRequestsRouter from './routes/leaveRequests.js'
import reportsRouter from './routes/reports.js'
import studentsRouter from './routes/students.js'
import deanApprovalsRouter from './routes/deanApprovals.js'
import { authenticate } from './middleware/authentication.js'
import { auditManagement } from './middleware/auditManagement.js'
import { authorizeApiPermission } from './middleware/apiPermissions.js'
import usersRouter from './routes/users.js'
import auditLogsRouter from './routes/auditLogs.js'

const app = express()

app.use(express.json({ limit: '100kb' }))

app.use('/api', authRouter)
app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' })
})

app.use('/api', authenticate)
app.use('/api', auditManagement)
app.use('/api', authorizeApiPermission)
app.use('/api', usersRouter, auditLogsRouter, attendanceRouter, gradesRouter, feesRouter, leaveRequestsRouter, reportsRouter, deanApprovalsRouter)
app.use('/api/students', studentsRouter)

app.use('/api', (_request, response) => {
  response.status(404).json({ error: { message: 'API route not found.' } })
})

app.use((error, _request, response, _next) => {
  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({ error: { message: 'Request body must contain valid JSON.' } })
  }
  if (error.type === 'entity.too.large') {
    return response.status(413).json({ error: { message: 'Request body exceeds the 100 KB limit.' } })
  }
  console.error(error)
  return response.status(500).json({ error: { message: 'An unexpected server error occurred.' } })
})

export default app
