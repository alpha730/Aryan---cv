import CoastalShip from "./CoastalShip"

/** The boat and raven are drawn in the same coordinates as the Westlands plate. */
export default function AtlasLife({ raven = false }: { raven?: boolean }) {
  return (
    <g className="atlas-life" aria-hidden="true">
      <CoastalShip />
      {raven && (
        <g className="atlas-raven-origin" transform="translate(513 64)">
          <g className="atlas-raven">
            <path className="raven-wing raven-wing-far" d="M0 0C-5 0-11-5-18-9c6 1 11 4 15 4L1-2Z" />
            <path className="raven-wing raven-wing-near" d="M0 0c5-1 10-7 18-10-4 5-10 10-16 12Z" />
            <path d="m-6 1-7 3 9-.5q6 2 11-1l4-1-3-1Q7-2 4-1Z" />
          </g>
        </g>
      )}
    </g>
  )
}
