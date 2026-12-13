import { useEffect, useLayoutEffect, useRef, useState } from "react"
import gsap from "gsap"
import Lenis from "lenis"
import { scene } from "./motion/scene"
import { useMotionPreference } from "./motion/preference"
import JourneyMap from "./map/JourneyMap"
import { CHAPTERS, type ChapterId } from "./map/chapters"
import WorldExplorer from "./map/WorldExplorer"
import Hud from "./components/Hud"
import Beacons from "./components/Beacons"
import Doors from "./components/Doors"
import Footer from "./components/Footer"
import Hero from "./sections/Hero"
import TitleCard from "./components/TitleCard"
import { stories } from "./map/chapterStories"
import { passageOpacity, type Passage } from "./map/passageTracks"

function stopId(chapter: ChapterId, index: number) {
  if (index < 0) return chapter
  return chapter === "projects" ? stories.projects[index].link!.href.slice(1) : chapter + "-" + (index + 1)
}

function resolveStop(id: string) {
  for (const { id: chapter } of CHAPTERS) {
    const index = stories[chapter].findIndex((_, i) => stopId(chapter, i) === id)
    if (chapter === id || index >= 0) return { chapter, index }
  }
}

const sectionFor = (id: string) => resolveStop(id)?.chapter ?? id

export default function App() {
  const [selections, setSelections] = useState<Partial<Record<ChapterId, number>>>(() => {
    const stop = resolveStop(location.hash.slice(1))
    return stop ? { [stop.chapter]: stop.index } : {}
  })
  const [current, setCurrent] = useState(() => resolveStop(location.hash.slice(1))?.chapter)
  const [exploring, setExploring] = useState(false)
  const [crossing, setCrossing] = useState<Passage>()
  const [landing, setLanding] = useState({ id: location.hash.slice(1) || "top", focus: false })
  const motion = useMotionPreference()
  const pages = useRef<HTMLDivElement>(null)
  const entrance = useRef<Animation>()
  const returnFocus = useRef<HTMLElement | null>(null)
  const flyTo = useRef<(id: ChapterId, fromNavigation: boolean) => void>(null)

  // Preserve the reading position when the optional scroll runway changes size.
  function toggleMotion() {
    const target = crossing?.id ?? current
    motion.toggle()
    if (target) setLanding({id: target, focus: false})
  }

  function explore() {
    returnFocus.current = document.activeElement as HTMLElement
    setExploring(true)
  }

  function navigate(id: string, historyChange = false) {
    const stop = resolveStop(id)
    if (!stop && id !== "top") return
    if (!historyChange && location.hash !== "#" + id) history.pushState(null, "", "#" + id)
    if (stop) setSelections(previous => ({ ...previous, [stop.chapter]: stop.index }))
    setCrossing(undefined)
    setExploring(false)
    setCurrent(stop?.chapter)
    setLanding({ id, focus: !historyChange })
  }

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.atlasMotion = motion.enabled ? "on" : "off"
    scene.motionEnabled = motion.enabled
    if (!motion.enabled) { entrance.current?.cancel(); return }
    const lenis = new Lenis({ lerp: .09 })
    scene.lenis = lenis
    if (root.classList.contains("is-egg")) lenis.stop()
    const tick = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tick)
    return () => {
      gsap.ticker.remove(tick)
      lenis.destroy()
      scene.lenis = null
    }
  }, [motion.enabled])

  useLayoutEffect(() => {
    pages.current!.inert = exploring
    if (!exploring) return
    scene.lenis?.stop()
    return () => { scene.lenis?.start() }
  }, [exploring, motion.enabled])

  // Only the text layer relocates instantly. The persistent world camera
  // travels straight to the new section without scrolling past unrelated stops.
  useLayoutEffect(() => {
    const id = sectionFor(landing.id)
    const page = document.getElementById(id) ?? document.getElementById("top")!
    function align() {
      const y = Math.round(page.getBoundingClientRect().top + window.scrollY)
      if (scene.lenis) {
        scene.lenis.resize()
        scene.lenis.scrollTo(y, { immediate: true, force: true })
      } else window.scrollTo(0, y)
    }
    align()
    // A late font swap can change the height of earlier chapters on small
    // screens. Re-anchor a deep link only if the reader hasn't scrolled.
    const startY = window.scrollY
    let anchored = true
    void document.fonts.ready.then(() => {
      if (anchored && Math.abs(startY - window.scrollY) < 2 && Math.abs(page.getBoundingClientRect().top) > 1) align()
    })
    if (landing.focus) page.querySelector<HTMLElement>("h1,h2")?.focus({ preventScroll: true })
    entrance.current?.cancel()
    // The camera controls the hero reveal during a return to the atlas.
    if (motion.enabled && landing.id === id && !(landing.focus && id === "top")) {
      entrance.current = page.animate([{ opacity: 0 }, { opacity: 0, offset: .42 }, { opacity: 1 }],
        { duration: 1100, easing: "ease-in-out" })
    }
    return () => { anchored = false }
  }, [landing])

  useEffect(() => {
    history.scrollRestoration = "manual"
    const chapters = CHAPTERS.map(({ id }) => ({ id, page: document.getElementById(id)! }))
    const hero = document.getElementById("top")!
    function sync() {
      let active: ChapterId | undefined
      let pass: Passage | undefined
      let bottom = hero.getBoundingClientRect().bottom
      for (const { id, page } of chapters) {
        const bounds = page.getBoundingClientRect()
        const start = bottom - innerHeight
        if (scene.motionEnabled && start < -1 && bounds.top > 1 && bounds.top-bottom > 1) {
          const progress = -start / (bounds.top-start)
          pass = { id, progress }
          if (progress >= .5) active = id
          break
        }
        if (bounds.top > innerHeight * .5) break
        active = id
        bottom = bounds.bottom
      }
      setCrossing(pass)
      setCurrent(active)
    }
    const layout = new ResizeObserver(sync)
    layout.observe(document.querySelector("main")!)
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[href^='#']")
      const id = link?.hash.slice(1)
      if (!id) return
      const next = resolveStop(id)
      if (id !== "top" && !next) return
      event.preventDefault()
      if (link?.hasAttribute("data-journey") && next && flyTo.current) {
        flyTo.current(next.chapter, link.dataset.journey === "navigation")
        return
      }
      navigate(id)
    }
    const historyChange = () => navigate(location.hash.slice(1) || "top", true)
    document.addEventListener("click", onClick)
    window.addEventListener("popstate", historyChange)
    window.addEventListener("scroll", sync, { passive: true })
    window.addEventListener("resize", sync)
    return () => {
      layout.disconnect()
      document.removeEventListener("click", onClick)
      window.removeEventListener("popstate", historyChange)
      window.removeEventListener("scroll", sync)
      window.removeEventListener("resize", sync)
    }
  }, [])

  const selected = current ? selections[current] ?? -1 : -1
  const opacity = crossing ? passageOpacity(crossing.progress) : 1
  return (
    <>
      <WorldExplorer current={current} topic={selected} exploring={exploring} motion={motion.enabled}
        crossing={crossing} selections={selections} flyTo={flyTo}
        onExplore={explore}
        onTopic={index => current && navigate(stopId(current, index))}
        onOpen={id => navigate(id)} onToggleMotion={toggleMotion} onClose={() => {
          setExploring(false)
          requestAnimationFrame(() => returnFocus.current?.focus({ preventScroll: true }))
        }} />
      <div ref={pages} className="portfolio" data-exploring={exploring}>
        <a className="skip" href="#education">Skip to content</a>
        <Hud current={current} />
        <JourneyMap reading={selected >= 0} current={current} motionEnabled={motion.enabled}
          onToggleMotion={toggleMotion} onExplore={explore} />
        <main id="main" style={crossing ? { opacity, visibility: opacity === 0 ? "hidden" : undefined } : undefined}>
          <Hero onExplore={explore} />
          {CHAPTERS.map(({ id }) => (
            <TitleCard key={id} chapter={id} selected={selections[id] ?? -1}
              select={index => navigate(stopId(id, index))} />
          ))}
        </main>
        <Footer />
      </div>
      <Beacons />
      <Doors />
    </>
  )
}
