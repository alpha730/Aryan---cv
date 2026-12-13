import type { ChapterId } from "./chapters"

export const ATLAS_SHEETS = {
  west: `${import.meta.env.BASE_URL}map/westlands-atlas.webp`,
  east: `${import.meta.env.BASE_URL}map/rohan-gondor-atlas.webp`,
}

export type AtlasSheet = keyof typeof ATLAS_SHEETS

export const ATLAS_VIEWBOX = "0 0 1000 425"
export const EREGION_ROUTE = "M819 128C809 145 778 141 768 163C754 187 764 216 735 228C706 242 678 229 652 242C632 253 642 271 617 284C592 298 584 318 556 312C532 307 514 304 496 324C486 334 480 333 470 337"
export const GREY_HAVENS_ROAD = "M292 170C326 184 342 140 370 147S413 186 444 172S488 161 516 193C558 234 536 281 556 312"
export const MORIA_ROAD = "M659 224C661 232 670 237 682 236"

export const ATLAS_STOPS = {
  education: { sheet: "west", view: "190 22 435 252", pin: [474, 166] },
  research: { sheet: "west", view: "565 0 385 217", pin: [819, 128] },
  projects: { sheet: "west", view: "197 184 413 239", pin: [470, 337] },
  skills: { sheet: "west", view: "424 97 397 219", pin: [659, 224] },
  experience: { sheet: "east", view: "55 20 505 315", pin: [389, 229] },
  certifications: { sheet: "east", view: "443 37 557 318", pin: [840, 253] },
  contact: { sheet: "west", view: "4 40 469 285", pin: [292, 170] },
} as const satisfies Record<ChapterId, { sheet: AtlasSheet; view: string; pin: readonly [number, number] }>
