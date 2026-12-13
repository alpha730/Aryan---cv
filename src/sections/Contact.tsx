import { useEffect, useState } from "react"
import { CheckIcon, CopyIcon, FlameIcon } from "../components/icons"
import { profile } from "../data/profile"
import { openEgg } from "../motion/eggs"

/** The address itself: one press copies it, for anyone who would rather write from their own mail app. */
function CopyEmail() {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2200)
    return () => clearTimeout(t)
  }, [copied])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      setCopied(true)
    } catch {
      // no clipboard (an insecure page, or permission refused): hand it to the mail app instead
      window.location.href = `mailto:${profile.email}`
    }
  }

  return (
    <button type="button" className="contact-mail" onClick={copy}>
      <span>{profile.email}</span>
      <span className="contact-mail-hint" aria-live="polite">
        {copied ? <CheckIcon /> : <CopyIcon />}
        {copied ? "Copied" : "Copy"}
      </span>
    </button>
  )
}

export default function Contact({ index }: { index: number }) {
  return <>
    {index === 0 && <CopyEmail />}
    <a href={profile.links.cv} target="_blank" rel="noopener noreferrer">View CV ↗</a>
    {index === 2 && <div className="egg-wrap">
      <p>The road goes ever on.</p>
      <button type="button" className="egg-btn" aria-haspopup="dialog" onClick={() => openEgg("beacons")}>
        <FlameIcon /> Light the beacons
      </button>
      <button type="button" className="egg-riddle" onClick={() => openEgg("doors")}>or speak, friend, and enter</button>
    </div>}
  </>
}
