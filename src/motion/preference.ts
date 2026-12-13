import { useEffect, useState } from "react"

const MOTION_QUERY = "(prefers-reduced-motion: reduce)"
const STORAGE_KEY = "red-book-motion"

function readChoice() {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === "on" ? true : value === "off" ? false : undefined
  } catch {
    return undefined
  }
}

export function useMotionPreference() {
  const [choice, setChoice] = useState(readChoice)
  const [systemAllowsMotion, setSystemAllowsMotion] = useState(() => !matchMedia(MOTION_QUERY).matches)
  const enabled = choice ?? systemAllowsMotion

  useEffect(() => {
    const system = matchMedia(MOTION_QUERY)
    const update = () => setSystemAllowsMotion(!system.matches)
    update()
    system.addEventListener("change", update)
    return () => system.removeEventListener("change", update)
  }, [])

  const toggle = () => {
    const next = !enabled
    setChoice(next)
    try {
      localStorage.setItem(STORAGE_KEY, next ? "on" : "off")
    } catch {
      // The current choice still applies when the browser blocks storage.
    }
  }

  return { enabled, toggle }
}
