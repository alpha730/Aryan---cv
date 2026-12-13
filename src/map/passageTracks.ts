import type { ChapterId } from "./chapters"
import type { Pt } from "../motion/world"
import { WORLD_STOPS } from "./explorerGeography"

export type Passage = { id: ChapterId; progress: number }
export type PassageReady = (ids: ReadonlySet<ChapterId>) => void

export function passageOpacity(t: number) {
  const x = Math.min(1, t / .14, (1-t) / .16)
  return 1-x*x*(3-2*x)
}

// Coordinates are in the same world units as the painted landmarks.
// The opening and final poses come from the real explorer and reading cameras.
type Track = {
  focus: Pt
  sweep: Pt
  bank: number
  pitch: number
  zoom: number
  duration: number
}
export const tracks: Record<ChapterId, Track> = {
  education: { focus: [709,369], sweep: [-45,20], bank: -.056, pitch: .16, zoom: 4.25, duration: 5600 },
  research: { focus: [1338,295], sweep: [0,0], bank: 0, pitch: .35, zoom: 4.5, duration: 7100 },
  projects: { focus: [801,548], sweep: [-67,33], bank: .103, pitch: .26, zoom: 4.45, duration: 5900 },
  skills: { focus: [1175,496], sweep: [0,0], bank: 0, pitch: .14, zoom: 4.7, duration: 6250 },
  experience: { focus: [945,700], sweep: [80,42], bank: -.11, pitch: .23, zoom: 4.15, duration: 5900 },
  certifications: { focus: [1360,664], sweep: [0,34], bank: 0, pitch: .21, zoom: 3.8, duration: 6500 },
  contact: { focus: [372,409], sweep: [-130,32], bank: -.063, pitch: .18, zoom: 4.05, duration: 6550 },
}

// Test distance to the line between the painted building and its pin.
// This also accounts for the tall spire above Minas Tirith's entrance.
export function nearbyLandmark(center: Pt): ChapterId | undefined {
  let closest: ChapterId | undefined
  let distance = 106
  for (const id of Object.keys(tracks) as ChapterId[]) {
    const [x,y] = WORLD_STOPS[id]
    const dx = tracks[id].focus[0]-x
    const dy = tracks[id].focus[1]-y
    const u = center[0]-x, v = center[1]-y
    const t = Math.min(1, Math.max(0, (dx*u+dy*v)/(dx*dx+dy*dy)))
    const d = Math.hypot(u-t*dx, v-t*dy)
    if (d < distance) {
      closest = id
      distance = d
    }
  }
  return closest
}

