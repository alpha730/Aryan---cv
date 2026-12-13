import { useImperativeHandle, useLayoutEffect, useRef, useState } from "react"
import type { KeyboardEvent, PointerEvent } from "react"
import type { Pt } from "../motion/world"
import { CHAPTERS, type ChapterId } from "./chapters"
import TerrainCanvas from "./TerrainCanvas"
import DetailFallback from "./DetailFallback"
import TerrainWalker from "./TerrainWalker"
import type { Stride } from "./walkerRenderer"
import ExplorerLife from "./ExplorerLife"
import { groundUnderPoint, projectTerrain, terrainHeight, terrainPath, type TerrainView } from "./terrainGeometry"
import { d } from "./geo"
import { planJourney, WORLD_ART, WORLD_HEIGHT, WORLD_ROADS, WORLD_STOPS, WORLD_WIDTH, type WorldLocation } from "./explorerGeography"
import "./world-explorer.css"

import { buildings, chapterFrame, topicSites, type Camera } from "./worldFraming"
import { nearbyLandmark, passageOpacity, tracks, type Passage } from "./passageTracks"
import { stories } from "./chapterStories"

type Size = { width: number; height: number }
type Journey = { trace: Pt[]; flight: number; position: Pt; stride: Stride }
const resting = (heading = Math.PI * .365): Stride => ({ heading, pace: 0, weight: 0, grade: 0, sideSlope: 0 })
type Phase = "at-stop" | "travelling" | "paused"
type Transfer = { origin: ChapterId; duration: number; zoom: number }
type AutoFlight = { id: ChapterId; elapsed: number; transfer?: Transfer }

const OVERVIEW: Camera = { center: [WORLD_WIDTH / 2, WORLD_HEIGHT / 2], zoom: 1 }
const OVERVIEW_ANGLE: Pt = [.105, 0]
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (t: number) => t * t * (3 - 2 * t)
const turn = (yaw: number) => Math.atan2(Math.sin(yaw), Math.cos(yaw))
const gap = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1])
const midpoint = (a: Pt, b: Pt, t = .5): Pt => [mix(a[0], b[0], t), mix(a[1], b[1], t)]
// Interpolate the screen translation together with magnification. A landmark
// then moves in one direction instead of overshooting as the lens changes.
function frameBetween(a: Camera, b: Camera, t: number): Camera {
  const zoom = mix(a.zoom, b.zoom, t)
  return { zoom, center: midpoint(a.center, b.center, t * b.zoom / zoom) }
}
// The portrait painting extends the same world with sky and river foreground.
function portrait(size: Size) {
  return size.width / size.height < .96
}

function cameraView(camera: Camera, size: Size, pitch: number, yaw: number): TerrainView {
  const aspect = size.width / size.height
  const span = 1620 / camera.zoom
  const height = portrait(size) ? span / clamp(aspect * 1.47, .78, 1.24) : span / clamp(aspect, 1.68, 1.82)
  // The tall overview fits the entire continent. Ease into the natural
  // proportions of the new close paintings without moving the horizon.
  const close = portrait(size) ? ease(clamp((camera.zoom - 1.34) / 1.1, 0, 1)) : 0
  const width = mix(span, Math.max(span * .65, height * aspect), close)
  return { x: camera.center[0], y: camera.center[1], width, height, pitch, yaw }
}

// Keep the coast and the southern citadel in frame without travelling past
// the edge of the painting. The portrait map has extra sky and foreground.
function wideCenter([x,y]: Pt, zoom: number, size: Size): Pt {
  const {width,height} = cameraView({center: [x,y], zoom}, size, .12, 0)
  const inset = width * .49
  const horizon = height * .5
  return [clamp(x,inset,WORLD_WIDTH-inset),
    portrait(size) ? y : clamp(y,horizon,WORLD_HEIGHT-horizon)]
}

interface WorldExplorerProps {
  flyTo: React.RefObject<(id: ChapterId, fromNavigation: boolean) => void>
  crossing?: Passage
  selections: Partial<Record<ChapterId, number>>
  onExplore: () => void
  current?: ChapterId
  exploring: boolean
  topic: number
  onTopic: (index: number) => void
  motion: boolean
  onToggleMotion: () => void
  onClose: () => void
  onOpen: (id: ChapterId) => void
}

export default function WorldExplorer({ flyTo, crossing, selections, onExplore, current, exploring, topic, onTopic, motion, onToggleMotion, onClose, onOpen }: WorldExplorerProps) {
  const start = current ?? "education"
  const [selected, setSelected] = useState<ChapterId>(start)
  const [phase, setPhase] = useState<Phase>("at-stop")
  const [terrainReady, setTerrainReady] = useState(false)
  const [loaded, setLoaded] = useState<ReadonlySet<ChapterId>>(new Set())
  const [auto, setAuto] = useState<AutoFlight>()
  const automatic = auto !== undefined
  const waiting = !!auto && !(terrainReady && loaded.has(auto.id))
  // One clock drives the pullback, crossing and local flight. The destination
  // shader stays at zero until the camera is over the new landmark.
  const transfer = auto?.transfer
  const lead = transfer?.duration ?? 0
  const elapsed = auto?.elapsed ?? 0
  const pass = !motion ? undefined : auto
    ? { id: auto.id, progress: Math.max(0, elapsed-lead) / tracks[auto.id].duration }
    : !exploring ? crossing : undefined
  const progress = pass?.progress
  const destination = CHAPTERS.find(item => item.id === pass?.id)
  const previousPass = useRef<{ camera: Camera; pitch: number; yaw: number }>()
  const skip = useRef<HTMLButtonElement>(null)
  const enterFromZoom = useRef<() => boolean>(() => false)
  const [fallback, setFallback] = useState(false)
  const [orbit, setOrbit] = useState(false)
  const [angle, setAngle] = useState<Pt>(OVERVIEW_ANGLE)
  const [size, setSize] = useState<Size>({ width: innerWidth, height: innerHeight })
  const [camera, setCamera] = useState(OVERVIEW)
  const [journey, setJourney] = useState<Journey>({ trace: [], flight: 0, position: WORLD_STOPS[start], stride: resting() })
  const stage = useRef<HTMLDivElement>(null)
  const container = useRef<HTMLDivElement>(null)
  const mounted = useRef(false)
  const [flying, setFlying] = useState(false)
  const animation = useRef<{ frame: number; finish: () => void }>()
  const zoomAnimation = useRef<{ frame: number; target: number }>()
  const motionOn = useRef(motion)
  const location = useRef<WorldLocation>(start)
  const activeCamera = useRef(camera)
  const pointers = useRef(new Map<number, Pt>())
  const dragDistance = useRef(0)
  const pending = useRef<{ id: ChapterId; timer: number }>()
  const projection = useRef({ ready: false, pitch: .27, yaw: 0 })

  const chapter = CHAPTERS.find(item => item.id === selected)!
  const tall = portrait(size)
  const artwork = tall ? `${import.meta.env.BASE_URL}map/open-world-portrait.webp` : WORLD_ART
  const flight = phase === "travelling" && motion ? journey.flight : 0
  const north = ease(clamp(flight / .58, 0, 1))
  // TerrainCanvas draws in its own layout effect, before the parent's
  // landing effect. Hold the last frame across that one render.
  const handoff = pass ? undefined : previousPass.current
  let displayed = handoff?.camera ?? camera
  let terrainView = cameraView(displayed, size,
    handoff?.pitch ?? mix(angle[0], .27, north), handoff?.yaw ?? mix(angle[1], 0, north))
  const home: Camera = size.width > 800 ? OVERVIEW :
    { center: [922, size.height < 740 ? 785 : 695], zoom: size.height < 740 ? 1.42 : 1.28 }
  // Reconstruct the same pose in both scroll directions. In the explorer
  // begin at the exact pose the visitor chose, including their orbit angle.
  const ramp = (a: number, b: number) => ease(clamp(((progress ?? 0)-a)/(b-a),0,1))
  const uiOpacity = passageOpacity(progress ?? 0)
  if (pass && destination) {
    const track = tracks[pass.id]
    const prior = CHAPTERS[CHAPTERS.indexOf(destination)-1]?.id
    const previousTopic = prior ? selections[prior] ?? -1 : -1
    const nextTopic = automatic ? -1 : selections[pass.id] ?? -1
    let from = automatic ? camera : prior ? chapterFrame(prior, previousTopic, size.width, size.height) : home
    let pitch = automatic ? angle[0] : !prior ? OVERVIEW_ANGLE[0] : previousTopic >= 0 ? .17 : .21
    let heading = automatic ? angle[1] : 0
    const to = chapterFrame(pass.id, nextTopic, size.width, size.height)
    const approach = ramp(0,.235)
    const exit = ramp(.74,1)
    const sweep = 1-ramp(.235,.74)
    const focus: Pt = [track.focus[0]+track.sweep[0]*sweep, track.focus[1]+track.sweep[1]*sweep]
    if (transfer) {
      // Overlap the ends of the pan with both zooms, keeping the horizon
      // level. The traveller's road bends never steer this camera.
      const lift = ease(clamp(elapsed / 1050,0,1))
      const glide = ease(clamp((elapsed-730)/(lead+260-730),0,1))
      const center = midpoint(wideCenter(camera.center,transfer.zoom,size),
        wideCenter(focus,transfer.zoom,size),glide)
      from = frameBetween(camera,{ center, zoom: transfer.zoom },lift)
      pitch = mix(angle[0],.12,lift)
      heading *= 1-lift
    }
    // Leave a close reading view by climbing above the road, then descend
    // into the destination's normal approach. Keep the overview path intact.
    const climb = transfer ? 0 : Math.min(1,gap(from.center,focus)/650) *
      Math.max(0,from.zoom-1.55) * Math.sin(approach*Math.PI)
    const close = { center: focus, zoom: mix(3.55,track.zoom,ramp(.235,.74)) }
    const incoming = frameBetween(from,close,approach)
    displayed = frameBetween({ ...incoming, zoom: incoming.zoom - climb }, to, exit)
    const yaw = heading*(1-approach) + track.bank*.24*Math.sin(pass.progress*Math.PI)**2
    terrainView = cameraView(displayed, size,
      mix(mix(pitch,track.pitch,approach), nextTopic >= 0 ? .17 : .21, exit),yaw)
  }
  const { width: viewWidth, height: viewHeight } = terrainView
  const scale = size.width / viewWidth
  const scaleY = size.height / viewHeight
  const left = terrainView.x - viewWidth / 2
  const top = terrainView.y - viewHeight / 2
  const project = (point: Pt): Pt => terrainReady ? projectTerrain("world", terrainView, point, 1.2) : point
  const [travellerX, travellerY] = project(journey.position)
  const showWalker = !automatic && (exploring || (!current && uiOpacity > 0))
  const figureSize = (size.width <= 600 ? 56 : 83) * clamp(displayed.zoom ** .69, .88, 2.75)
  const step = phase === "paused" ? resting(journey.stride.heading) : journey.stride
  const activeRoad = terrainReady ? terrainPath("world", terrainView, journey.trace) : d(journey.trace)

  useLayoutEffect(() => {
    motionOn.current = motion
    if (pass) previousPass.current = { camera: displayed, pitch: terrainView.pitch, yaw: terrainView.yaw }
    enterFromZoom.current = () => {
      const id = nearbyLandmark(activeCamera.current.center)
      if (!id || !motion || fallback || automatic) return false
      enter(id)
      return true
    }
    projection.current = { ready: terrainReady, pitch: terrainView.pitch, yaw: terrainView.yaw }
  })

  function view(next: Camera) {
    const [x, y] = next.center
    const bounded: Camera = {
      center: [clamp(x, 0, WORLD_WIDTH), clamp(y, 0, WORLD_HEIGHT)],
      zoom: clamp(next.zoom, .78, 4.8),
    }
    activeCamera.current = bounded
    setCamera(bounded)
  }

  function interruptTravel() {
    if (zoomAnimation.current) cancelAnimationFrame(zoomAnimation.current.frame)
    setFlying(false)
    zoomAnimation.current = undefined
    window.clearTimeout(pending.current?.timer)
    pending.current = undefined
    if (!animation.current) return
    cancelAnimationFrame(animation.current.frame)
    animation.current = undefined
    const { pitch, yaw } = projection.current
    setAngle([pitch, yaw])
    setPhase("paused")
  }

  function enter(id: ChapterId, fromNavigation = false) {
    if (fallback || !motion) return onOpen(id)
    if (!exploring) onExplore()
    interruptTravel()
    if (pass) {
      view(displayed)
      setAngle([terrainView.pitch, terrainView.yaw])
    }
    const distance = gap(displayed.center,WORLD_STOPS[id])
    const transfer = fromNavigation && current && current !== id ? {
      origin: current,
      duration: 1600 + Math.min(1180, distance * 1.15),
      zoom: clamp(1.88-distance/1550,1.23,1.69),
    } : undefined
    setAuto({ id, elapsed: 0, transfer })
  }

  // The chapter links and the atlas pins share the same flight, including
  // the loading, skip, reduced motion and WebGL fallback paths.
  useImperativeHandle(flyTo, () => enter)

  function land() {
    setAuto(undefined)
    if (auto) onOpen(auto.id)
  }

  useLayoutEffect(() => {
    if (!auto) return
    if (!exploring || !motion) {
      setAuto(undefined)
      return
    }
    if (fallback) return land()
    skip.current?.focus({ preventScroll: true })
    // A click during a cold shader compile still gets the full journey.
    // Ease toward the destination until its close artwork is resident.
    if (waiting) {
      const start = performance.now()
      let last = start
      let playhead = auto.elapsed
      const waitAt = lead || tracks[auto.id].duration * .086
      let frame = 0
      const approach = (now: number) => {
        if (now-start > (terrainReady ? 4000 : 20000)) return land()
        // A shader compile can block a frame. Advance by the same bounded
        // step as the flight, easing to a hold only near the waiting point.
        const dt = clamp(now-last, 0, 50)
        last = now
        const remaining = Math.max(0, waitAt-playhead)
        playhead += dt * Math.min(1, remaining / (lead ? 480 : 2600))
        setAuto({ ...auto, elapsed: playhead })
        frame = requestAnimationFrame(approach)
      }
      frame = requestAnimationFrame(approach)
      return () => cancelAnimationFrame(frame)
    }
    let frame = 0
    const start = performance.now()
    let last = start
    const duration = lead + tracks[auto.id].duration
    let playhead = auto.elapsed
    let nudge = 0
    const advance = (now:number) => {
      const dt = Math.min(50,Math.max(0,now-last))
      last = now
      const offset = nudge*(1-Math.exp(-dt/160))
      nudge -= offset
      playhead = Math.max(0,playhead+dt+offset)
      if (playhead >= duration) return land()
      setAuto({ ...auto, elapsed: playhead })
      frame = requestAnimationFrame(advance)
    }
    const seek = (event: WheelEvent) => {
      event.preventDefault()
      // Ignore momentum carried over from the zoom which launched the flight.
      if (performance.now()-start < 450) return
      nudge = clamp(nudge+event.deltaY*2.4,-720,440)
    }
    const viewport = container.current!
    viewport.addEventListener("wheel",seek,{passive:false})
    frame = requestAnimationFrame(advance)
    return () => {
      cancelAnimationFrame(frame)
      viewport.removeEventListener("wheel",seek)
    }
  }, [auto?.id, lead, exploring, motion, terrainReady, waiting, fallback])

  // Hold the camera still between clicks, including touch browsers that
  // dispatch two independent clicks for a double tap.
  function selectPin(id: ChapterId, detail: number) {
    if (!exploring) return enter(id)
    if (dragDistance.current >= 5 && detail !== 0) return
    const open = detail === 0 || detail === 2 || pending.current?.id === id
    interruptTravel()
    if (open) {
      enter(id)
      return
    }
    pending.current = { id, timer: window.setTimeout(() => visit(id), 360) }
  }

  function visit(id: ChapterId) {
    interruptTravel()
    setSelected(id)
    const course = planJourney(location.current, id)
    const previous = activeCamera.current
    const target = WORLD_STOPS[id]
    const arrivalZoom = 2.15
    let heading = journey.stride.heading
    let pace = journey.stride.pace
    const finish = () => {
      if (animation.current) cancelAnimationFrame(animation.current.frame)
      animation.current = undefined
      location.current = id
      setJourney({ trace: course.points, flight: 0, position: target, stride: resting(heading) })
      setAngle([.27, 0])
      view({ center: target, zoom: arrivalZoom })
      setPhase("at-stop")
    }
    if (!motion) {
      finish()
      return
    }

    setPhase("travelling")
    const duration = course.length ? clamp(2300 + course.length * 4.1, 2800, 10200) : 950
    let last = performance.now()
    let elapsed = 0
    const tick = (now: number) => {
      const active = animation.current
      if (!active) return
      const dt = clamp(now-last, 0, 50)
      elapsed += dt
      last = now
      const time = Math.min(elapsed / duration, 1)
      if (time >= 1) {
        finish()
        return
      }
      if (!course.length) {
        const blend = ease(time)
        view({ center: [mix(previous.center[0], target[0], blend), mix(previous.center[1], target[1], blend)],
          zoom: mix(previous.zoom, arrivalZoom, blend) })
        setJourney({ trace: [], flight: time, position: target, stride: resting(heading) })
        active.frame = requestAnimationFrame(tick)
        return
      }
      const approach = ease(clamp(time / .27, 0, 1))
      // Short acceleration and braking zones leave a steady walking pace
      // through the middle of a long route, including its tight turns.
      const u = clamp((time - .14) / .74, 0, 1)
      const ramp = .18
      const progress = (u < ramp ? u*u/(2*ramp) :
        u > 1-ramp ? 1-ramp-(1-u)**2/(2*ramp) : u-ramp/2) / (1-ramp)
      const settle = ease(clamp((time - .79) / .21, 0, 1))
      const { position, location: spot } = course.sample(progress)
      // Smooth the road tangent across small kinks, then turn along the
      // shortest arc. This also handles reversing a trip while on the road.
      const before = course.sample(Math.max(0, progress - 15/course.length)).position
      const after = course.sample(Math.min(1, progress + 20/course.length)).position
      const tangent = Math.atan2(after[1]-before[1],after[0]-before[0])
      const swivel = turn(tangent-heading)
      heading += clamp(swivel * (1-Math.exp(-dt/53)), -dt*.008, dt*.008)
      const speed = Math.min(1,u/ramp,(1-u)/ramp) * course.length / (.74*duration*(1-ramp))
      const pivot = ease(clamp(Math.abs(swivel)/1.35,0,1)) * ease(clamp(elapsed/120,0,1))
      const weight = Math.max(ease(clamp(speed/.095,0,1)), pivot*.38)
      pace += dt * Math.max(pivot*.012, clamp(speed*.08,.006,.0145)*weight)
      // Heights come from the same triangles as the route. Compress the
      // steepest slopes to fit the short stride of a map-scale miniature.
      const slope = (angle:number) => {
        const dx = 11*Math.cos(angle), dy = 11*Math.sin(angle)
        return (terrainHeight("world",position[0]+dx,position[1]+dy) -
          terrainHeight("world",position[0]-dx,position[1]-dy))/22
      }
      const stride: Stride = { heading, pace, weight,
        grade: terrainReady ? .39*Math.tanh(slope(heading))*weight : 0,
        sideSlope: terrainReady ? .22*Math.tanh(slope(heading-Math.PI/2))*weight : 0 }
      const cruise = { center: course.cameraAt(progress), zoom: 1.32 }
      view(frameBetween(frameBetween(previous, cruise, approach), {center:target, zoom:arrivalZoom}, settle))
      location.current = spot
      setJourney({ trace: course.trace(progress, position), flight: time, position, stride })
      active.frame = requestAnimationFrame(tick)
    }
    animation.current = { frame: requestAnimationFrame(tick), finish }
  }

  useLayoutEffect(() => {
    const viewport = stage.current!
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = viewport
      if (width && height) setSize({ width, height })
    }
    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(viewport)
    return () => resize.disconnect()
  }, [])

  useLayoutEffect(() => {
    if (!exploring) return
    const viewport = stage.current!
    if (!skip.current) viewport.focus({ preventScroll: true })
    const wheel = (event: WheelEvent) => {
      if (!event.deltaY || skip.current) return
      event.preventDefault()
      const point: Pt = [event.clientX, event.clientY]
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1
      zoomBy(Math.exp(-event.deltaY * unit * 0.0016), point)
    }
    viewport.addEventListener("wheel", wheel, { passive: false })
    return () => {
      window.clearTimeout(pending.current?.timer)
      if (zoomAnimation.current) cancelAnimationFrame(zoomAnimation.current.frame)
      viewport.removeEventListener("wheel", wheel)
      if (animation.current) cancelAnimationFrame(animation.current.frame)
      animation.current = undefined
      pointers.current.clear()
      dragDistance.current = 0
    }
  }, [exploring])

  // The renderer and the life layer stay mounted. Every flight starts at
  // the last painted pose, even when a trip or a scroll is interrupted.
  useLayoutEffect(() => {
    const initial = !mounted.current
    mounted.current = true
    if (progress !== undefined) return
    const lastPass = previousPass.current
    previousPass.current = undefined
    interruptTravel()
    setOrbit(false)
    setSelected(start)
    location.current = start
    setJourney({ trace: [], flight: 0, position: WORLD_STOPS[start], stride: resting() })
    setPhase("at-stop")
    const target = exploring ? OVERVIEW : current ? chapterFrame(current, topic, size.width, size.height) : home
    const from = lastPass?.camera ?? activeCamera.current
    const { pitch, yaw } = lastPass ?? projection.current
    const endPitch = exploring || !current ? OVERVIEW_ANGLE[0] : topic >= 0 ? .17 : .21
    const distance = gap(from.center, target.center)
    const returning = !exploring && !current && from.zoom > target.zoom + .03
    const duration = returning ? 2100 : exploring ? 850 : topic >= 0 ? 780 : 1170
    let last = performance.now()
    let elapsed = 0
    let frame = 0
    const tick = (now: number) => {
      elapsed += clamp(now-last, 0, 50)
      last = now
      const t = motionOn.current && !initial && (!lastPass || returning)
        ? ease(Math.min(1,elapsed / duration)) : 1
      const arc = Math.sin(t * Math.PI)
      const rise = Math.min(1, distance / 500) * Math.max(0, Math.min(from.zoom, target.zoom) - 1.2)
      const zoom = mix(from.zoom, target.zoom, t) - arc * rise * .58
      setAngle([mix(pitch, endPitch, t) + (returning ? 0 : arc * .045), yaw + turn(-yaw) * t])
      view(returning ? frameBetween(from,target,t) : { center: midpoint(from.center, target.center, t), zoom })
      setFlying(t < (returning ? .93 : .68))
      if (t < 1) frame = requestAnimationFrame(tick)
      else zoomAnimation.current = undefined
      if (exploring && t < 1) zoomAnimation.current = { frame, target: target.zoom }
    }
    if (!lastPass && distance < .01 && Math.abs(from.zoom - target.zoom) < .01 && Math.abs(yaw) < .01 && Math.abs(pitch-endPitch) < .01) {
      setFlying(false)
    } else tick(last)
    return () => cancelAnimationFrame(frame)
  // Ignore viewport changes while roaming so a browser toolbar resize
  // cannot interrupt a trip or undo a user-controlled orbit.
  }, [current, exploring, topic, progress !== undefined, exploring ? 0 : size.width, exploring ? 0 : size.height])

  useLayoutEffect(() => {
    if (!motion) {
      animation.current?.finish()
      if (zoomAnimation.current) interruptTravel()
    }
  }, [motion])

  function moveAround(before: Pt, after: Pt, factor = 1) {
    const rect = stage.current!.getBoundingClientRect()
    const middle: Pt = [rect.left + rect.width / 2, rect.top + rect.height / 2]
    const previous = activeCamera.current
    const zoom = clamp(previous.zoom * factor, .78, 4.8)
    const { ready, pitch, yaw } = projection.current
    function ground(point: Pt, level: number): readonly [number, number] {
      const view = cameraView({ ...previous, zoom: level }, rect, pitch, yaw)
      const position: Pt = [
        view.x + (point[0] - middle[0]) * view.width / rect.width,
        view.y + (point[1] - middle[1]) * view.height / rect.height,
      ]
      return ready ? groundUnderPoint("world", view, position) : position
    }
    const start = ground(before, previous.zoom)
    const end = ground(after, zoom)
    view({ zoom, center: [previous.center[0] + start[0] - end[0], previous.center[1] + start[1] - end[1]] })
  }

  function zoomBy(factor: number, anchor?: Pt) {
    const rect = stage.current!.getBoundingClientRect()
    const center: Pt = anchor ?? [rect.left + rect.width / 2, rect.top + rect.height / 2]
    const from = activeCamera.current.zoom
    if (factor > 1 && from > 4.38 && enterFromZoom.current()) return
    const target = clamp((zoomAnimation.current?.target ?? from) * factor, .8, 4.8)
    interruptTravel()
    if (!motionOn.current) {
      moveAround(center, center, target / from)
      return
    }
    const start = performance.now()
    const tick = (now: number) => {
      const t = clamp((now - start) / 350, 0, 1)
      const zoom = mix(from, target, 1 - (1 - t) ** 3)
      moveAround(center, center, zoom / activeCamera.current.zoom)
      zoomAnimation.current = t < 1 ? { frame: requestAnimationFrame(tick), target } : undefined
    }
    zoomAnimation.current = { frame: requestAnimationFrame(tick), target }
  }

  function resetView() {
    interruptTravel()
    const overview = OVERVIEW
    const from = activeCamera.current
    const { pitch, yaw } = projection.current
    const start = performance.now()
    const tick = (now: number) => {
      const t = motionOn.current ? ease(clamp((now - start) / 720, 0, 1)) : 1
      setAngle([mix(pitch, OVERVIEW_ANGLE[0], t), yaw + turn(OVERVIEW_ANGLE[1] - yaw) * t])
      if (t === 1) {
        zoomAnimation.current = undefined
        activeCamera.current = overview
        setCamera(overview)
        return
      }
      view({ zoom: mix(from.zoom, 1, t), center: midpoint(from.center, overview.center, t) })
      zoomAnimation.current = { frame: requestAnimationFrame(tick), target: 1 }
    }
    tick(start)
  }

  function grab(event: PointerEvent<HTMLDivElement>) {
    if (!exploring || event.button !== 0 || pointers.current.size >= 2) return
    if (pointers.current.size === 0) dragDistance.current = 0
    pointers.current.set(event.pointerId, [event.clientX, event.clientY])
  }

  function drag(event: PointerEvent<HTMLDivElement>) {
    const before = pointers.current.get(event.pointerId)
    if (!before) return
    const after: Pt = [event.clientX, event.clientY]
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1]
    pointers.current.set(event.pointerId, after)
    dragDistance.current += gap(before, after)
    if (dragDistance.current < 5) return
    interruptTravel()
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.setPointerCapture(event.pointerId)
    if (other) {
      const factor = gap(after, other) / Math.max(10, gap(before, other))
      if (factor > 1 && activeCamera.current.zoom > 4.38 && enterFromZoom.current()) return
      moveAround(midpoint(before, other), midpoint(after, other), factor)
    } else if (orbit && terrainReady) {
      setAngle(([pitch, yaw]) => [clamp(pitch + (before[1] - after[1]) * .005, .08, 1.02),
        turn(yaw + (after[0] - before[0]) * .006)])
    } else {
      moveAround(before, after)
    }
  }

  function keys(event: KeyboardEvent<HTMLDivElement>) {
    if (!exploring || event.target !== event.currentTarget) return
    const moves: Record<string, Pt> = { ArrowLeft: [-70, 0], ArrowRight: [70, 0], ArrowUp: [0, -70], ArrowDown: [0, 70] }
    const move = moves[event.key]
    if (!move && !["+", "=", "-", "Home"].includes(event.key)) return
    event.preventDefault()
    if (move) interruptTravel()
    if (move && orbit && terrainReady) {
      setAngle(([pitch, yaw]) => [clamp(pitch - move[1] * .001, .08, 1.02), turn(yaw + move[0] * .001)])
    } else if (move) moveAround(move, [0, 0])
    else if (event.key === "Home") resetView()
    else zoomBy(event.key === "-" ? 0.8 : 1.25)
  }

  const release = (event: PointerEvent<HTMLDivElement>) => { pointers.current.delete(event.pointerId) }

  return (
    <div ref={container} className="world-explorer" role={exploring ? "dialog" : undefined}
      data-passage={automatic ? "auto" : progress !== undefined ? "scroll" : undefined}
      style={{ "--passage-ui": uiOpacity } as React.CSSProperties}
      aria-modal={exploring || undefined} aria-labelledby={exploring && !automatic ? "world-title" : undefined}
      aria-label={automatic ? "Flying into " + destination?.place : undefined}
      data-lenis-prevent={exploring ? "" : undefined} data-travel-state={phase} data-flying={flying}
      data-mode={exploring ? "roam" : current ? "chapter" : "home"}
      onKeyDown={event => {
        if (!exploring) return
        if (automatic) {
          if (event.key === "Escape") { setAuto(undefined); stage.current?.focus() }
          if (event.key === "Tab") event.preventDefault()
          return
        }
        if (event.key === "Escape") onClose()
        if (event.key === "Tab") {
          const items = container.current!.querySelectorAll('button,[tabindex="0"]')
          const edge = event.shiftKey ? 0 : items.length - 1
          if (event.target === items[edge]) {
            event.preventDefault()
            const next = items[items.length - 1 - edge] as HTMLElement
            next.focus()
          }
        }
      }}>
      {waiting && <span className="flight-loading" role="status">Approaching {destination?.place}…</span>}
      {automatic && <button ref={skip} className="flight-skip" onClick={land}>Skip to {destination?.name} →</button>}
      {exploring && !automatic &&
      <header className="world-header">
        <h2 id="world-title" className="visually-hidden">Explore Middle-earth</h2>
        <div className="world-header-actions">
          <button type="button" aria-label="Map motion" aria-pressed={motion} onClick={onToggleMotion}>Motion {motion ? "on" : "off"}</button>
          <button type="button" onClick={onClose}>Close map</button>
        </div>
      </header>}
      <div className="world-layout">
        <div className="world-stage" ref={stage} tabIndex={exploring && !automatic ? 0 : undefined} role="region" aria-label="Interactive map" aria-describedby={exploring && !automatic ? "world-controls" : undefined}
          onKeyDown={keys} onPointerDown={grab} onPointerMove={drag} onPointerUp={release} onPointerCancel={release}
          onLostPointerCapture={event => { if (event.target === event.currentTarget) release(event) }}
          onPointerLeave={event => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) release(event) }}>
          <TerrainCanvas kind="world" image={artwork} view={() => terrainView} onReady={ready => {
            setTerrainReady(ready)
            if (ready) setFallback(false)
          }}
            passage={pass} onPassage={setLoaded}
            onUnavailable={() => setFallback(true)} />
          <svg className="world-drawing" style={{opacity: automatic ? 1-ramp(0,.1) : uiOpacity}} viewBox={`${left} ${top} ${viewWidth} ${viewHeight}`} preserveAspectRatio="none">
            {!terrainReady && <image aria-hidden="true" href={artwork} width={WORLD_WIDTH} y={tall ? -615 : 0} height={tall ? 2157.5 : WORLD_HEIGHT} preserveAspectRatio="none" />}
            {!terrainReady && fallback && <DetailFallback zoom={camera.zoom} />}
            <ExplorerLife view={terrainView} scale={scale} scaleY={scaleY} tall={tall} terrain={terrainReady} motion={motion} />
            {transfer && destination && elapsed < lead + 380 && <g aria-hidden="true"
              opacity={ease(clamp((elapsed-340)/510,0,1)) * (1-ease(clamp((elapsed-lead+90)/470,0,1)))}>
              {CHAPTERS.filter(item => item.id === transfer.origin || item.id === destination.id).map(item => {
                const [x,y] = project(WORLD_STOPS[item.id])
                const edge = Math.min((x-left)*scale,(left+viewWidth-x)*scale,
                  (y-top)*scaleY,(top+viewHeight-y)*scaleY)
                return <g key={item.id} className="world-pin" opacity={ease(clamp((edge-50)/48,0,1))}
                  transform={`translate(${x} ${y}) scale(${1/scale} ${1/scaleY})`}>
                  <path className="world-pin-dot" d="M0-6 6 0 0 6-6 0Z" />
                  <text textAnchor="middle" y="27">{item.place}</text>
                </g>
              })}
            </g>}
            {exploring && !automatic && <g aria-hidden="true">
              {WORLD_ROADS.map(road => <path key={road.from + road.to} className="world-road" d={terrainReady ? terrainPath("world", terrainView, road.points) : road.path} />)}
              {journey.trace.length > 1 && (
                <>
                  <path className="world-journey-edge" d={activeRoad} />
                  <path className="world-journey" d={activeRoad} />
                </>
              )}
            </g>}
            {!exploring && current && <g className="topic-sites" key={current + topic}>
              {stories[current].map((stop, i) => {
                if (topic >= 0 && topic !== i) return null
                const [x,y] = project(topicSites[current][i])
                const screenX = (x - left) * scale
                const compact = size.width <= 800 && topic < 0
                const paired = compact && (current === "research" || current === "education")
                const shift = paired ? (i === 0 ? -36 : i === 2 ? 39 : 0) : 0
                const label = clamp(screenX + shift, 60, size.width - 60) - screenX
                const below = i === 0 || (i === 4 && (compact || size.height > 730)) ||
                  (current === "skills" && i === 1) || (paired && i === 2) || (y - top) * scaleY < 100
                return <g key={stop.name} className="world-pin topic-pin"
                  transform={`translate(${x} ${y}) scale(${1/scale} ${1/scaleY})`}
                  role="button" tabIndex={0} aria-label={stop.name} aria-pressed={i === topic}
                  onClick={() => onTopic(i)} onKeyDown={event => {
                    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onTopic(i) }
                  }}>
                  <circle className="world-pin-target" r="22" />
                  <circle className="site-ring" r="11" />
                  <path className="world-pin-dot" d="M0-6 4 0 0 6-4 0Z" />
                  <text textAnchor="middle" x={label} y={below ? 33 : -19}>{stop.name}</text>
                </g>
              })}
            </g>}
            {!automatic && CHAPTERS.map(item => {
              if (!exploring && (current || !["education","research","projects"].includes(item.id))) return null
              const [x, y] = project(WORLD_STOPS[item.id])
              const visible = x > left && x < left + viewWidth && y > top && y < top + viewHeight
              const standing = showWalker && phase === "at-stop" && selected === item.id
              const nearToolbar = (top + viewHeight - y) * scaleY < 102
              const margin = exploring ? 55 : 75
              const inset = !exploring && size.width > 800 && size.width < 975
                ? item.id === "projects" ? 68 : item.id === "education" ? 42 : 0 : 0
              const labelX = clamp((x - left) * scale + inset, margin, size.width - margin) - (x - left) * scale
              return (
                <g key={item.id} className="world-pin" transform={`translate(${x} ${y}) scale(${1 / scale} ${1 / scaleY})`}
                  visibility={visible ? "visible" : "hidden"}
                  role="button" tabIndex={visible ? 0 : -1} aria-label={`${item.place} · ${item.name}`} aria-pressed={selected === item.id}
                  aria-describedby={exploring ? "world-controls" : undefined}
                  onClick={event => selectPin(item.id, event.detail)}
                  onKeyDown={event => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault()
                      if (event.repeat) return
                      if (!exploring || event.key === "Enter") selectPin(item.id, 0)
                      else visit(item.id)
                    }
                  }}>
                  <polygon fill="transparent" points={buildings[item.id].map(point => {
                    const [px, py] = project(point)
                    return (px - x) * scale + "," + (py - y) * scaleY
                  }).join(" ")} />
                  <circle className="world-pin-target" r="22" />
                  {standing ? <rect x={-figureSize*.24} y={-figureSize*.78} width={figureSize*.48} height={figureSize*.81} fill="transparent" /> :
                    <path className="world-pin-dot" d="M0-6 6 0 0 6-6 0Z" />}
                  <text x={labelX} y={nearToolbar || (!exploring && size.width <= 800) ? -17 - (standing ? figureSize*.75 : 0) : 28} textAnchor="middle">{exploring ? item.place : item.place + " · " + item.name}</text>
                </g>
              )
            })}
          </svg>
          {showWalker && <TerrainWalker stride={step} yaw={terrainView.yaw} pitch={terrainView.pitch}
            x={(travellerX-left)*scale} y={(travellerY-top)*scaleY} size={figureSize} opacity={uiOpacity} motion={motion} />}
          <div className="world-shade" />
        </div>
        {exploring && !automatic && <div className="world-toolbar">
          <p role="status" className="world-status">
            {phase === "travelling" ? "To " : phase === "paused" ? "Paused · " : ""}
            {chapter.place} · {chapter.name}
          </p>
          <p id="world-controls">
            <span className="mouse-guide">Click to travel · Double-click to open</span>
            <span className="touch-guide">Tap to travel · Double-tap to open</span>
            <span className="visually-hidden"> Space to travel, Enter to open. Use the arrow keys to pan or rotate in Orbit mode, plus and minus to zoom, and Home to reset the overview.</span>
          </p>
          <div className="world-zoom">
            {terrainReady && <button type="button" aria-pressed={orbit} onClick={() => setOrbit(!orbit)}>Orbit</button>}
            <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1.28)}>+</button>
            <button type="button" aria-label="Zoom out" onClick={() => zoomBy(0.78)}>−</button>
            <button type="button" onClick={resetView}>Overview</button>
          </div>
        </div>}
      </div>
    </div>
  )
}
