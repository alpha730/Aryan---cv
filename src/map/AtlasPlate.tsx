import { useEffect, useRef } from "react"
import { CHAPTERS } from "./chapters"
import AtlasWater from "./AtlasWater"
import AtlasLife from "./AtlasLife"
import TerrainPlate from "./TerrainPlate"
import { ATLAS_SHEETS, ATLAS_VIEWBOX, EREGION_ROUTE, GREY_HAVENS_ROAD, MORIA_ROAD } from "./atlasGeography"
import "./atlas-depth.css"

export default function AtlasPlate() {
  const rivendell = CHAPTERS[1]
  const eregion = CHAPTERS[2]
  const plateRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const plate = plateRef.current
    const hero = plate?.parentElement
    if (!plate || !hero) return
    const surface = plate
    const finePointer = matchMedia("(min-width: 960px) and (hover: hover) and (pointer: fine)")
    let frame = 0

    function reset() {
      cancelAnimationFrame(frame)
      frame = 0
      surface.style.removeProperty("--atlas-tilt-x")
      surface.style.removeProperty("--atlas-tilt-y")
    }

    function move(event: PointerEvent) {
      if (!finePointer.matches || event.pointerType === "touch") return
      const root = document.documentElement
      if (root.dataset.atlasMotion !== "on" || !surface.hasAttribute("data-art-visible")) return
      const { clientX, clientY } = event
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const bounds = surface.getBoundingClientRect()
        if (clientX < bounds.left || clientX > bounds.right || clientY < bounds.top || clientY > bounds.bottom) {
          reset()
          return
        }
        const x = (clientX - bounds.left) / bounds.width * 2 - 1
        const y = (clientY - bounds.top) / bounds.height * 2 - 1
        surface.style.setProperty("--atlas-tilt-x", `${(-y * 2.6).toFixed(2)}deg`)
        surface.style.setProperty("--atlas-tilt-y", `${(x * 3.6).toFixed(2)}deg`)
      })
    }

    hero.addEventListener("pointermove", move, { passive: true })
    hero.addEventListener("pointerleave", reset)
    finePointer.addEventListener("change", reset)
    window.addEventListener("blur", reset)
    return () => {
      reset()
      hero.removeEventListener("pointermove", move)
      hero.removeEventListener("pointerleave", reset)
      finePointer.removeEventListener("change", reset)
      window.removeEventListener("blur", reset)
    }
  }, [])

  return (
    <div className="atlas-plate atlas-depth" ref={plateRef}>
      <div className="atlas-depth-orbit">
        <div className="atlas-composition">
          <div className="atlas-camera" aria-hidden="true">
            <img src={ATLAS_SHEETS.west} alt="" />
            <svg className="atlas-roads" viewBox={ATLAS_VIEWBOX} preserveAspectRatio="none">
              <AtlasWater waterways={["rivendell", "eregion"]} />
              <AtlasLife raven />
              <path className="atlas-planned" d={`${GREY_HAVENS_ROAD} ${MORIA_ROAD} ${EREGION_ROUTE}`} />
            </svg>
          </div>
          <div className="atlas-relief" aria-hidden="true">
            <img src={ATLAS_SHEETS.west} alt="" />
          </div>
          <div className="atlas-air" aria-hidden="true">
            <div className="atlas-valley-haze" />
          </div>
          <div className="atlas-names" aria-hidden="true">
            <span className="atlas-havens">Grey<br />Havens</span>
            <span className="atlas-shire">The<br />Shire</span>
            <span className="atlas-mountains">Misty<br />Mountains</span>
            <span className="atlas-moria">Moria</span>
            <span className="atlas-lorien">Lórien</span>
            <span className="atlas-sea">The<br />Great<br />Sea</span>
          </div>
          <svg className="atlas-pins" viewBox={ATLAS_VIEWBOX} preserveAspectRatio="none" aria-hidden="true">
            <path className="atlas-leader-wide" d="M805 66L819 128" />
            <path className="atlas-leader-narrow" d="M810 69L819 128" />
            <path d="M446 283L470 337" />
          </svg>
          <span className="atlas-pin atlas-pin-rivendell" aria-hidden="true" />
          <a className="chapter-ribbon ribbon-rivendell" href="#research" data-atlas-destination aria-current="location">
            <span aria-hidden="true">{rivendell.num}</span><b>{rivendell.place} · {rivendell.name}</b>
          </a>
          <span className="atlas-pin atlas-pin-eregion" aria-hidden="true" />
          <a className="chapter-ribbon ribbon-eregion" href="#projects" data-atlas-destination>
            <span aria-hidden="true">{eregion.num}</span><b>{eregion.place} · {eregion.name}</b>
          </a>
        </div>
      </div>
      <TerrainPlate />
      <div className="atlas-wash" aria-hidden="true" />
    </div>
  )
}

