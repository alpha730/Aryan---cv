import { memo } from "react"
import { ProfileLinks } from "../components/Profiles"
import { profile } from "../data/profile"

function Hero({ onExplore }: { onExplore: () => void }) {
  const [firstName, lastName] = profile.name.split(" ")

  return (
    <section className="world-page world-intro" id="top" aria-label="Introduction">
      <div className="welcome">
        <div className="hero-title-block">
          <h1 className="welcome-name" id="hero-title" tabIndex={-1}>
            <span>{firstName}</span>{" "}<span>{lastName}</span>
          </h1>
          <p className="welcome-role">AI Agent and AI Security</p>
        </div>
        <p className="welcome-verse">
          <strong>each face, each place, each step I take<br />leaves its shape in me.</strong>
        </p>
        <div className="welcome-actions">
          <button type="button" className="world-open" aria-haspopup="dialog" onClick={onExplore}>
            <svg width="25" height="25" viewBox="-14 -14 28 28" fill="none" stroke="currentColor" aria-hidden="true">
              <circle r="10"/><path d="M-14 0H14M0-14V14"/><path fill="currentColor" d="M-6 6 -2-2 6-6 2 2Z"/><path fill="#54170f" d="M-6 6 -2-2 2 2Z"/>
            </svg>Explore Middle-earth</button>
          <ProfileLinks className="hero-links" />
        </div>
      </div>
      <a className="down-road" data-journey href="#education" aria-label="Scroll to Education">Scroll to begin<span /></a>
    </section>
  )
}

export default memo(Hero)
