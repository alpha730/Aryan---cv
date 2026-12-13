/**
 * The two hidden things at the end of the road: the beacons of Gondor, and
 * the Doors of Durin. Anything may ask for one; the component that owns it
 * listens here.
 */
export type Egg = "beacons" | "doors"

const listeners = new Set<(egg: Egg) => void>()

export function onEgg(fn: (egg: Egg) => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function openEgg(egg: Egg) {
  for (const l of listeners) l(egg)
}

/** The seven beacon-hills of Gondor, from Minas Tirith west to the borders of Rohan. */
export const BEACONS: { name: string }[] = [
  { name: "Amon Dîn" },
  { name: "Eilenach" },
  { name: "Nardol" },
  { name: "Erelas" },
  { name: "Min-Rimmon" },
  { name: "Calenhad" },
  { name: "Halifirien" },
]
