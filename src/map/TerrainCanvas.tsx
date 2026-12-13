import type { Passage, PassageReady } from "./passageTracks"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { createTerrainRenderer, terrainSurface } from "./terrainRenderer"
import type { TerrainKind, TerrainView } from "./terrainGeometry"
import "./terrain-3d.css"

interface Props {
  kind: TerrainKind
  image: string
  view: (width: number, height: number, seconds: number) => TerrainView
  passage?: Passage
  onPassage?: PassageReady
  animate?: boolean
  onReady?: (ready: boolean) => void
  onUnavailable?: () => void
  onDraw?: (view: TerrainView) => void
}

export default function TerrainCanvas(props: Props) {
  const host = useRef<HTMLSpanElement>(null)
  const drawCurrent = useRef<() => void>()
  const options = useRef(props)
  options.current = props
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const panel = host.current!
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(panel)
    return () => observer.disconnect()
  }, [])

  // Commit interactive SVG overlays and the matching WebGL camera before painting.
  useLayoutEffect(() => { drawCurrent.current?.() })

  useEffect(() => {
    if (!visible) return
    const canvas = terrainSurface(props.kind)
    const panel = host.current!
    panel.appendChild(canvas)
    const image = new Image()
    let live = true
    let lastView = ""
    let renderer: Awaited<ReturnType<typeof createTerrainRenderer>>
    let pending: AbortController | undefined
    let frame = 0
    let elapsed = 0
    let previous = 0
    const showFallback = () => {
      options.current.onPassage?.(new Set())
      panel.removeAttribute("data-terrain-ready")
      options.current.onReady?.(false)
    }
    const lost = (event: Event) => {
      event.preventDefault()
      pending?.abort()
      cancelAnimationFrame(frame)
      renderer?.dispose(false)
      renderer = undefined
      lastView = ""
      showFallback()
      options.current.onUnavailable?.()
    }
    canvas.addEventListener("webglcontextlost", lost)
    const draw = () => {
      const width = panel.clientWidth
      const height = panel.clientHeight
      if (!width || !height || !renderer) return
      const ratio = Math.min(devicePixelRatio || 1, width <= 600 ? 2 : 1.65)
      const pixelsX = Math.floor(width * ratio)
      const pixelsY = Math.floor(height * ratio)
      if (canvas.width !== pixelsX) canvas.width = pixelsX
      if (canvas.height !== pixelsY) canvas.height = pixelsY
      const next = options.current
      const camera = next.view(width, height, elapsed)
      const key = [pixelsX, pixelsY, camera.x, camera.y, camera.width, camera.height, camera.pitch, camera.yaw,
        next.passage?.id, next.passage?.progress, elapsed].join("|")
      if (key === lastView) return
      renderer.draw(camera, elapsed, next.passage)
      next.onDraw?.(camera)
      lastView = key
      if (!panel.hasAttribute("data-terrain-ready")) {
        panel.setAttribute("data-terrain-ready", "")
        next.onReady?.(true)
      }
    }
    drawCurrent.current = draw
    const tick = (clock: number) => {
      const motionOn = !document.hidden && !document.documentElement.classList.contains("is-beacons") && document.documentElement.dataset.atlasMotion === "on"
      const moving = options.current.animate !== false && motionOn
      if (moving && previous) elapsed += Math.min(.05, (clock - previous) / 1000)
      previous = clock
      draw()
      if (live) frame = requestAnimationFrame(tick)
    }
    const load = async () => {
      if (!live) return
      pending?.abort()
      const request = pending = new AbortController()
      const result = await createTerrainRenderer(canvas, options.current.kind, image, request.signal,
        () => { lastView = "" }, options.current.onPassage)
      if (request.signal.aborted) { result?.dispose(false); return }
      renderer = result
      if (!renderer) { options.current.onUnavailable?.(); return }
      lastView = ""
      previous = 0
      frame = requestAnimationFrame(tick)
    }
    canvas.addEventListener("webglcontextrestored", load)
    image.onload = load
    image.src = props.image
    return () => {
      live = false
      pending?.abort()
      image.onload = null
      cancelAnimationFrame(frame)
      canvas.removeEventListener("webglcontextlost", lost)
      canvas.removeEventListener("webglcontextrestored", load)
      drawCurrent.current = undefined
      showFallback()
      canvas.remove()
      renderer?.dispose()
    }
  }, [visible, props.image, props.kind])

  return <span className="terrain-canvas" ref={host} aria-hidden="true" />
}
