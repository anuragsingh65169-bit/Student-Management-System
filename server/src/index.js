import app from './app.js'

const port = Number(process.env.SMSS_API_PORT || process.env.PORT) || 3001
const server = app.listen(port, () => {
  console.log(`Student Management System API listening on http://localhost:${port}`)
})

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Cannot start the API: port ${port} is already in use. Stop the other process or set SMSS_API_PORT to an available port.`)
  } else {
    console.error(`Cannot start the API on port ${port}: ${error.message}`)
  }
  process.exitCode = 1
})
