import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <main className="not-found-page">
      <p className="eyebrow">PAGE NOT FOUND</p>
      <h1>This page is unavailable</h1>
      <p className="intro">The address may be incorrect, or this section has not been added yet.</p>
      <Link className="button button-primary" to="/">Back to home</Link>
    </main>
  )
}
