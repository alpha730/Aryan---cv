import { memo, useEffect, useLayoutEffect, useRef, useState } from "react"
import { lightRange } from "../motion/beaconRange"
import { Arrow } from "./icons"
import { profile } from "../data/profile"
import { BEACONS, onEgg } from "../motion/eggs"
import { scene } from "../motion/scene"

/**
 * Light the beacons: the page falls away, the map turns to the White
 * Mountains at dusk, and the fires of Gondor are lit one after another from
 * Minas Tirith to the borders of Rohan. Gondor calls for aid; the answer is
 * a letter to Aryan.
 */
function Beacons() {
  const [open, setOpen] = useState(false)
  /** how many fires are burning */
  const [lit, setLit] = useState(0)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [replay, setReplay] = useState(0)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => onEgg((egg) => {
    if (egg !== "beacons") return
    setLit(0)
    setOpen(true)
  }), [])

  useLayoutEffect(() => {
    if (!open) return
    const root = document.documentElement
    const dialog = dialogRef.current!
    const trigger = document.activeElement
    dialog.showModal()
    root.classList.add("is-egg", "is-beacons")
    scene.lenis?.stop()
    closeRef.current?.focus({ preventScroll: true })
    return () => {
      dialog.close()
      root.classList.remove("is-egg", "is-beacons")
      scene.lenis?.start()
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true })
    }
  }, [open])

  useEffect(() => {
    if (open && canvas.current) return lightRange(canvas.current, !scene.motionEnabled, setLit)
  }, [open, replay])

  if (!open) return null
  const done = lit >= BEACONS.length
  return (
    <dialog ref={dialogRef} className="egg beacons" aria-labelledby="beacons-title"
      onCancel={event => { event.preventDefault(); setOpen(false) }}>
      <canvas className="beacon-range" aria-hidden="true" />
      <canvas ref={canvas} className="beacon-range" aria-hidden="true" />
      {scene.motionEnabled && <button type="button" className="egg-close replay-fires" onClick={() => {
        setLit(0)
        setReplay(value => value+1)
      }}>↻ Replay</button>}
      <button ref={closeRef} type="button" className="egg-close" onClick={() => setOpen(false)}>
        Back to the page
      </button>
      <div className="beacons-top">
        <p className="beacons-region">The White Mountains</p>
        <h2 id="beacons-title">The Beacons of Gondor</h2>
        <div className="beacons-progress" aria-hidden="true">
          {BEACONS.map((beacon, i) => <span key={beacon.name} className={i < lit ? "is-lit" : undefined} />)}
        </div>
        <p className="beacons-count" role="status">
          {lit === 0 ? "Waiting for the first flame" : done ? "All seven beacons are lit" : `${BEACONS[lit - 1].name} is lit · ${lit} of ${BEACONS.length}`}
        </p>
      </div>
      {done ? (
        <div className="beacons-foot">
          <p className="beacons-call">Gondor calls for aid.</p>
          <a className="btn beacons-answer" href={profile.links.gmail} target="_blank" rel="noopener noreferrer">
            And Rohan will answer <Arrow />
          </a>
          <p className="beacons-fine">It opens a letter to {profile.name}.</p>
        </div>
      ) : null}
    </dialog>
  )
}

export default memo(Beacons)
