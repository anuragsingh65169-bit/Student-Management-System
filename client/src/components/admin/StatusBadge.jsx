import { statusClass } from '../../utils/formatters.js'

export default function StatusBadge({ status }) {
  return <span className={`management-status ${statusClass(status)}`}>{status || 'Unknown'}</span>
}
