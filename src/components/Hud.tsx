import { memo } from "react"
import { profile } from "../data/profile"
import { CHAPTERS } from "../map/chapters"

function Hud({ current }: { current: string | undefined }) {
  return (
    <header className="hud-top">
      <a className="brand" href="#top">
        <img src={`${import.meta.env.BASE_URL}relics/ring.webp`} alt="" />
        {profile.name}
      </a>
      <nav aria-label="Sections">
        <ul>
          {CHAPTERS.map(chapter => (
            <li key={chapter.id}>
              <a data-journey="navigation" href={`#${chapter.id}`} aria-current={current === chapter.id ? "location" : undefined}>
                {chapter.name}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}

export default memo(Hud)
