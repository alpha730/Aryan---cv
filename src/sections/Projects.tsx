import { Chips } from "../components/Chips"
import { Arrow } from "../components/icons"
import { projects } from "../data/profile"
import { stories } from "../map/chapterStories"

function RelicArt({ kind }: { kind: "mirror" | "seat" | "palantir" | "voice" | "map" }) {
  if (kind === "mirror") {
    // the Mirror of Galadriel: rings spread over the starlit water, one for each seeker that looks in
    return (
      <div className="relic-art art-mirror" aria-hidden="true">
        <div className="mirror">
          <img src={`${import.meta.env.BASE_URL}relics/mirror.webp`} alt="" />
          <span className="mirror-water">
            <i />
            <i />
            <i />
          </span>
        </div>
        <p className="wave-lang">8 seekers · 1 listing</p>
      </div>
    )
  }
  if (kind === "seat") {
    // Amon Hen: from the seat the sight sweeps over all the land, and what it finds is marked
    return (
      <div className="relic-art art-seat" aria-hidden="true">
        <div className="seat">
          <span className="seat-sweep" />
          <img src={`${import.meta.env.BASE_URL}relics/seat.webp`} alt="" />
        </div>
        <p className="wave-lang">people · vehicles · fire · smoke</p>
      </div>
    )
  }
  if (kind === "map") {
    // moon-letters: runes that show only when the light falls right, as a Lingo does when its poster is scanned
    return (
      <div className="relic-art art-map" aria-hidden="true">
        <div className="map-sheet">
          <span className="map-moon" />
          <span className="map-runes">ᚦᚱᛟᚱ · ᛗᚨᛈ</span>
          <span className="map-scan" />
        </div>
        <p className="wave-lang">Lv 1 · Lv 2 · MAX</p>
      </div>
    )
  }
  if (kind === "palantir") {
    return (
      <div className="relic-art art-palantir" aria-hidden="true">
        <div className="orb">
          <span className="orb-swirl" />
          <span className="orb-shine" />
        </div>
        <div className="orb-stand" />
      </div>
    )
  }
  return (
    <div className="relic-art art-voice" aria-hidden="true">
      <img className="horn" src={`${import.meta.env.BASE_URL}relics/horn.webp`} alt="" />
      <div className="wave">
        {Array.from({ length: 31 }, (_, i) => (
          <span
            key={i}
            style={{ animationDelay: `${(i % 7) * -0.17 - i * 0.05}s`, ["--h" as string]: 0.25 + Math.abs(Math.sin(i * 0.7)) * 0.75 }}
          />
        ))}
      </div>
      <p className="wave-lang">हिंदी · English · मारवाड़ी</p>
    </div>
  )
}

export default function Projects({ index }: { index: number }) {
  const stop = stories.projects[index]
  const project = projects.find(item => "#" + item.id === stop.link?.href)!
  return <>
    <div className="project-seal"><RelicArt kind={project.art} /></div>
    <h3>{project.title}</h3>
    <a href={project.github} target="_blank" rel="noopener noreferrer">GitHub <Arrow /></a>
    <Chips items={project.stack} />
    <ul className="project-notes">{project.points.map(point => <li key={point}>{point}</li>)}</ul>
  </>
}
