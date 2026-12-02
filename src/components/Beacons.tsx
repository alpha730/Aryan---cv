import { memo, useEffect, useRef, useState } from "react"
import gsap from "gsap"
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
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => onEgg((egg) => {
    if (egg !== "beacons") return
    setLit(0)
    setOpen(true)
  }), [])

  useEffect(() => {
    if (!open) return
    const root = document.documentElement
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const fires = scene.map?.fires ?? []
    const returnFocus = document.activeElement
    root.classList.add("is-egg", "is-beacons")
    scene.lenis?.stop()
    gsap.killTweensOf(scene, "egg")
    fires.forEach((fire) => fire.classList.remove("on"))
    const light = (i: number) => {
      fires[i]?.classList.add("on")
      setLit(i + 1)
    }
    const sequence = gsap.timeline()
    if (still) {
      scene.egg = 1
      BEACONS.forEach((_, i) => light(i))
    } else {
      sequence.to(scene, { egg: 1, duration: 1.45, ease: "power2.inOut" })
      BEACONS.forEach((_, i) => sequence.call(() => light(i), [], 1.55 + i * 0.48))
    }
    closeRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false)
        return
      }
      if (e.key !== "Tab") return
      const close = closeRef.current
      const answer = dialogRef.current?.querySelector<HTMLAnchorElement>(".beacons-answer")
      if (close && (!answer || document.activeElement === (e.shiftKey ? close : answer))) {
        e.preventDefault()
        const next = e.shiftKey && answer ? answer : close
        next.focus()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
      sequence.kill()
      gsap.to(scene, {
        egg: 0,
        duration: still ? 0 : 0.95,
        ease: "power2.inOut",
        onComplete: () => fires.forEach((f) => f.classList.remove("on")),
      })
      root.classList.remove("is-egg", "is-beacons")
      scene.lenis?.start()
      if (returnFocus instanceof HTMLElement) returnFocus.focus({ preventScroll: true })
    }
  }, [open])

  if (!open) return null
  const done = lit >= BEACONS.length
  return (
    <div ref={dialogRef} className="egg beacons" role="dialog" aria-modal="true" aria-labelledby="beacons-title">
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
    </div>
  )
}

export default memo(Beacons)
