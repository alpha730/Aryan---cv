import type { Pt } from "../motion/world"
import type { ChapterId } from "./chapters"
import { WORLD_STOPS } from "./explorerGeography"

// Topic positions in the same 1672 × 941 geography as the roads and water masks.
// The first discovery is always at the entrance to the chapter.
export const topicSites: Record<ChapterId, Pt[]> = {
  education: [WORLD_STOPS.education, [607, 345], [813, 437]],
  research: [WORLD_STOPS.research, [1253, 308], [1432, 405]],
  projects: [WORLD_STOPS.projects, [675, 516], [862, 550], [793, 472], [906, 630]],
  skills: [WORLD_STOPS.skills, [1074, 584], [1275, 445]],
  experience: [WORLD_STOPS.experience, [840, 681], [1048, 729]],
  certifications: [WORLD_STOPS.certifications, [1290, 718], [1428, 654]],
  contact: [WORLD_STOPS.contact, [295, 338], [484, 419]],
}

// Painted silhouettes can be double-clicked as well as their labels. Outline
// them on the terrain so the hit areas also follow a rotated or banked view.
export const buildings: Record<ChapterId, Pt[]> = {
  education: [[645,382], [677,338], [729,333], [770,376], [734,401], [677,399]],
  research: [[1235,351], [1272,281], [1321,216], [1386,203], [1428,302], [1408,363]],
  projects: [[667,559], [699,509], [793,470], [826,521], [885,536], [856,588], [728,578]],
  skills: [[1126,514], [1139,454], [1174,415], [1213,456], [1225,515]],
  experience: [[856,732], [887,683], [936,659], [992,702], [1008,744], [939,755]],
  certifications: [[1265,756], [1328,686], [1369,600], [1395,587], [1484,738], [1456,793], [1376,801]],
  contact: [[272,424], [296,331], [345,304], [383,375], [445,433], [379,449]],
}

export interface Camera { center: Pt; zoom: number }

export function chapterFrame(id: ChapterId, topic: number, width: number, height: number): Camera {
  const narrow = width <= 800
  const aspect = width / height
  const [x, y] = topicSites[id][topic] ?? WORLD_STOPS[id]
  const zoom = topic >= 0 ? (narrow ? 3.8 : 3.55) :
    narrow ? (id === "certifications" ? 2.15 : 2.45) : 2.55
  const span = 1620 / zoom
  const ratio = aspect < .96 ? Math.min(1.24, Math.max(.78, aspect * 1.47)) : Math.min(1.82, Math.max(1.68, aspect))
  const depth = span / ratio
  const offset = topic >= 0 ? .02 : id === "certifications" ? .21 : .1
  // Leave the upper third for the town on portrait screens. In landscape,
  // keep the view inside the coast and the southern edge of the painting.
  const center: Pt = narrow
    ? [x, y + depth * (topic >= 0 ? .25 : .18)]
    : [x - span * .216, Math.min(y - depth * offset, 934 - depth * .52)]
  return { center, zoom }
}
