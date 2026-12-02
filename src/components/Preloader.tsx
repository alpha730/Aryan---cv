import { useEffect, useRef } from "react"
import gsap from "gsap"
import { Arrow } from "./icons"

interface PreloaderProps {
  progress: number
  ready: boolean
  onOpen: () => void
  onDone: (skipped?: boolean) => void
}

const LEATHER = `${import.meta.env.BASE_URL}book/westmarch-leather.webp`
const MAP = `${import.meta.env.BASE_URL}map/terrain.webp`

function CoverArt() {
  return (
    <svg className="book-art" viewBox="0 0 360 460" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="cover-gold" x1="18" x2="340" y1="18" y2="432" gradientUnits="userSpaceOnUse">
          <stop stopColor="#b4804e" />
          <stop offset="0.36" stopColor="#e2bf7d" />
          <stop offset="0.73" stopColor="#a96f43" />
          <stop offset="1" stopColor="#d7a667" />
        </linearGradient>
        <path id="cover-corner" d="M30 63C30 42 43 30 63 30M34 51C45 51 51 45 51 34M36 39Q38 34 44 35Q40 41 36 39Z" />
      </defs>
      <g className="book-tooling" stroke="url(#cover-gold)">
        <rect x="21" y="19" width="318" height="422" rx="8" />
        <rect x="28" y="26" width="304" height="408" rx="5" />
        <use href="#cover-corner" />
        <use href="#cover-corner" transform="translate(360 0) scale(-1 1)" />
        <use href="#cover-corner" transform="translate(0 460) scale(1 -1)" />
        <use href="#cover-corner" transform="translate(360 460) scale(-1 -1)" />
        <path d="M126 165H166M194 165H234M175 165l5-5 5 5-5 5Z" />
        <circle cx="180" cy="267" r="59" />
        <circle className="book-stipple" cx="180" cy="267" r="52" />
        <path d="M155 302c15-10 45-46 52-69M174 283c-3-8-14-11-17-22M186 271c12 1 26-5 30-14" />
        <path d="M194 253c-10-4-14-15-10-22 1 5 8 2 8 8 5 0 3 10 2 14ZM203 243c1-12 8-19 15-18-3 5-1 11-7 12 0 5-5 6-8 6ZM178 280c-11 2-18-3-22-11 7 2 10-3 15 3 6-1 7 4 7 8ZM192 275c8-5 17-5 22 0-4 4-13 5-22 0Z" />
        <path d="M203 285c12-7 20-4 20 4-1 7-9 10-15 5-3-2-4-6-5-9ZM203 285c4-2 9-1 12 2M153 255c-7-7-7-14 0-16 5-1 10 6 7 11-1 3-4 5-7 5ZM149 241c3 2 7 3 11 3" />
        <path d="M129 376h35m32 0h35M176 376l4-4 4 4-4 4Z" />
      </g>
      <text className="book-title" x="180" y="105" textAnchor="middle">The Red Book</text>
      <text className="book-sub" x="180" y="138" textAnchor="middle">of Westmarch</text>
      <text className="book-foot" x="180" y="403" textAnchor="middle">There and Back Again</text>
    </svg>
  )
}

export default function Preloader({ progress, ready, onOpen, onDone }: PreloaderProps) {
  const ref = useRef<HTMLDivElement>(null)
  const opening = useRef<gsap.core.Timeline | null>(null)
  const born = useRef(performance.now())

  useEffect(() => {
    if (!ready) return
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const linger = still ? 0 : Math.max(0, 1.15 - (performance.now() - born.current) / 1000)
    const ctx = gsap.context(() => {
      const timeline = gsap.timeline({ delay: linger }).add(onOpen)
      opening.current = timeline
      if (!still) {
        timeline
          .to(".book-cover", { rotateY: -142, duration: 1.02, ease: "power2.inOut" }, 0)
          .to(".book", { xPercent: 16, duration: 1.02, ease: "power2.inOut" }, 0)
          .to(".preloader-controls", { opacity: 0, duration: 0.3 }, 0.1)
      }
      timeline.to(ref.current, { opacity: 0, duration: still ? 0.16 : 0.48 }, still ? 0 : 0.64)
      timeline.add(() => onDone())
    }, ref)
    return () => {
      opening.current = null
      ctx.revert()
    }
  }, [ready, onOpen, onDone])

  const skip = () => {
    opening.current?.kill()
    onOpen()
    onDone(true)
  }

  return (
    <div ref={ref} className="preloader">
      <div className="book" aria-hidden="true">
        <div className="book-page">
          <img src={MAP} alt="" />
        </div>
        <div className="book-cover">
          <div className="book-face" style={{ backgroundImage: `linear-gradient(105deg, #230b0bd9, transparent 16%, transparent 74%, #2c0d1070), url("${LEATHER}")` }}>
            <CoverArt />
          </div>
          <div className="book-inside" />
        </div>
      </div>
      <div className="preloader-controls">
        <div className="preloader-status" role="status">
          Opening the Red Book
          <span className="preloader-progress" aria-hidden="true"><span style={{ transform: `scaleX(${progress})` }} /></span>
        </div>
        <button className="preloader-skip" type="button" onClick={skip}>
          Skip opening <Arrow />
        </button>
      </div>
    </div>
  )
}
