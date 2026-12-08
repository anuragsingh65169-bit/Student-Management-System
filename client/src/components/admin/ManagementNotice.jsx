export default function ManagementNotice({ notice }) {
  if (!notice) return null
  const isError = notice.type === 'error'
  return <p className={`student-notice ${isError ? 'notice-error' : 'notice-success'}`} role={isError ? 'alert' : 'status'}>{notice.message}</p>
}
