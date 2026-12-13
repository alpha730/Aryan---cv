import { CHAPTERS, type ChapterId } from "./chapters"
import { WORLD_ART, WORLD_HEIGHT, WORLD_ROADS, WORLD_STOPS, WORLD_WIDTH } from "./explorerGeography"

interface JourneyMapProps {
  reading: boolean
  current: ChapterId | undefined
  motionEnabled: boolean
  onToggleMotion: () => void
  onExplore: () => void
}

export default function JourneyMap({ reading, current, motionEnabled, onToggleMotion, onExplore }: JourneyMapProps) {
  const chapter = CHAPTERS.find(stop => stop.id === current)
  const here = chapter && `${chapter.place} · ${chapter.name}`

  return (
    <div className="journey-map" data-reading={reading} data-chapter={chapter?.id ?? "overview"}>
      <button className="journey-motion" type="button" aria-label="Map motion" aria-pressed={motionEnabled} onClick={onToggleMotion}>
        <span aria-hidden="true">{motionEnabled ? "Ⅱ" : "▷"}</span> Motion {motionEnabled ? "on" : "off"}
      </button>
      <button className="journey-toggle" type="button" aria-haspopup="dialog"
        aria-label={here ? `Explore Middle-earth. You are here: ${here}` : "Explore Middle-earth"} onClick={onExplore}>
        <span className="terrain-inset">
          <svg className="journey-world-inset" viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
            <image className="journey-world-art" href={WORLD_ART} width={WORLD_WIDTH} height={WORLD_HEIGHT} preserveAspectRatio="none" />
            {WORLD_ROADS.map(road => <path key={road.from + road.to} className="journey-world-road" d={road.path} />)}
            {CHAPTERS.map(stop => {
              const [x, y] = WORLD_STOPS[stop.id]
              const active = stop.id === chapter?.id
              return (
                <g key={stop.id}>
                  {active && <circle className="journey-world-halo" cx={x} cy={y} />}
                  <circle className={`journey-world-dot${active ? " is-current" : ""}`} data-location={stop.id} cx={x} cy={y} />
                </g>
              )
            })}
          </svg>
        </span>
        <span className="journey-status">
          <span className="journey-button-label">Explore <span className="journey-world-name">Middle-earth</span></span>
          {chapter && <small>You are here <strong>{chapter.place}</strong></small>}
        </span>
      </button>
    </div>
  )
}

