import { useLayoutEffect, useRef } from "react"
import AtlasWater, { type AtlasWaterway } from "./AtlasWater"
import AtlasLife from "./AtlasLife"
import TerrainPlate from "./TerrainPlate"
import { ATLAS_SHEETS, ATLAS_STOPS } from "./atlasGeography"
import { CHAPTERS, type ChapterId } from "./chapters"
import { stories } from "./chapterStories"

const chapterWater = {
  education: [],
  research: ["rivendell"],
  projects: ["eregion"],
  skills: [],
  experience: ["rohan"],
  certifications: [],
  contact: [],
} as const satisfies Record<ChapterId, readonly AtlasWaterway[]>

interface ChapterPlateProps {
  chapter: ChapterId
  selected: number
  select: (index: number) => void
}

export default function ChapterPlate({ chapter, selected, select }: ChapterPlateProps) {
  const { sheet, view } = ATLAS_STOPS[chapter]
  const place = CHAPTERS.find(stop => stop.id === chapter)!.place
  const plate = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const root = plate.current!
    const artwork = root.querySelector<SVGSVGElement>(".chapter-artwork")!
    const buttons = root.querySelectorAll<HTMLElement>(".story-pin")
    const placeFlatPins = () => {
      const matrix = artwork.getScreenCTM()
      if (!matrix) return
      const bounds = root.getBoundingClientRect()
      stories[chapter].forEach(({ point }, i) => {
        const projected = new DOMPoint(...point).matrixTransform(matrix)
        const x = Math.max(25, Math.min(bounds.width - 25, projected.x - bounds.left))
        const y = Math.max(52, Math.min(bounds.height - 25, projected.y - bounds.top))
        buttons[i].style.setProperty("--flat-x", x + "px")
        buttons[i].style.setProperty("--flat-y", y + "px")
      })
    }
    const resize = new ResizeObserver(placeFlatPins)
    resize.observe(root)
    return () => resize.disconnect()
  }, [chapter])

  return (
    <div ref={plate} className="chapter-plate" role="group" aria-label={`Explore ${place}`}>
      <div className="chapter-lens">
        <div className="chapter-fallback" aria-hidden="true">
          <svg className="chapter-artwork" viewBox={chapter === "experience" ? "27 87 760 332" : view} preserveAspectRatio={chapter === "experience" ? "none" : "xMidYMid slice"} focusable="false">
            <image href={ATLAS_SHEETS[sheet]} width="1000" height="425" preserveAspectRatio="none" />
            <AtlasWater waterways={chapterWater[chapter]} />
            {chapter === "contact" && <AtlasLife />}
          </svg>
        </div>
        <TerrainPlate chapter={chapter} focusPoint={stories[chapter][selected]?.point} />
        <div className="atlas-mist" />
        <div className="chapter-wash" />
      </div>
      {stories[chapter].map(({ name }, i) => (
        <button key={name} className="story-pin" type="button" data-stop={i}
          aria-label={name} aria-pressed={selected === i} onClick={() => select(selected === i ? -1 : i)}>
          <span aria-hidden="true">✦</span>
          <strong>{name}</strong>
        </button>
      ))}
    </div>
  )
}
