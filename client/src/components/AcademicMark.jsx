export default function AcademicMark({ className = '' }) {
  return (
    <span className={`academic-mark ${className}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        <path d="M3 9.25 12 5l9 4.25L12 13.5 3 9.25Z" />
        <path d="M6.5 11v4.25c3.35 2.5 7.65 2.5 11 0V11M21 9.5v5" />
      </svg>
    </span>
  )
}
