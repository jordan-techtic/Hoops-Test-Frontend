import { Link } from 'react-router-dom'
import '../styles/sign-in.css'

export function NotFoundPage() {
  return (
    <main className="si">
      <div className="si__brand">
        <img className="si__logo" src="/assets/my-profile/chukar-logo.png" alt="Chukar Cherries" width={56} height={56} />
        <p className="si__brand-title">Marketing Calendar</p>
      </div>
      <section className="si__card" aria-labelledby="not-found-heading">
        <h1 className="si__title" id="not-found-heading">
          Page not found
        </h1>
        <p className="si__subtitle">The page you requested does not exist.</p>
        <Link className="si__submit" style={{ display: 'grid', placeItems: 'center', textDecoration: 'none' }} to="/my-profile">
          Go to My Profile
        </Link>
      </section>
    </main>
  )
}
