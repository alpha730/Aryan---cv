import { memo, useEffect, useLayoutEffect, useRef } from "react"
import gsap from "gsap"
import { SplitWords } from "../components/Split"
import { Arrow } from "../components/icons"
import { ProfileLinks } from "../components/Profiles"
import { profile } from "../data/profile"

const TITLE_WORDS = ".hero-h1 .split-w"
const DETAILS = [".hero-eyebrow", ".hero-accent", ".hero-body", ".hero-ctas", ".hero-hint"]

function Hero({ revealed, introSkipped }: { revealed: boolean; introSkipped: boolean }) {
  const ref = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.set(TITLE_WORDS, { opacity: 0, yPercent: 32 })
      gsap.set(DETAILS, { opacity: 0, y: 9 })
    }, ref)
    return () => ctx.revert()
  }, [])

  useEffect(() => {
    if (!revealed) return
    const root = ref.current
    const mm = gsap.matchMedia(root ?? undefined)
    mm.add(
      { motion: "(prefers-reduced-motion: no-preference)", still: "(prefers-reduced-motion: reduce)" },
      (context) => {
        const still = context.conditions?.still
        const fadeOnScroll = () => {
          gsap.to([".hero-title-block", ".hero-aside", ".hero-hint"], {
            opacity: 0,
            y: -26,
            ease: "none",
            scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: 0.6 },
          })
        }

        if (still || introSkipped) {
          gsap.set(TITLE_WORDS, { opacity: 1, yPercent: 0 })
          gsap.set(DETAILS, { opacity: 1, y: 0 })
          if (!still) fadeOnScroll()
          return
        }
        gsap
          .timeline({ delay: 0.45, onComplete: () => context.add(fadeOnScroll) })
          .to(".hero-eyebrow", { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" }, 0)
          .to(TITLE_WORDS, { opacity: 1, yPercent: 0, duration: 0.54, ease: "power3.out", stagger: 0.1 }, 0.08)
          .to(DETAILS.slice(1), { opacity: 1, y: 0, duration: 0.46, ease: "power2.out", stagger: 0.08 }, 0.34)
      }
    )
    return () => mm.revert()
  }, [revealed, introSkipped])

  return (
    <section ref={ref} className="hero" id="top" aria-label="Introduction">
      <p className="hero-hint" aria-hidden="true">Scroll to follow the road</p>
      <div className="hero-copy">
        <div className="hero-title-block">
          <p className="hero-eyebrow">B.Tech · Jaipur, India</p>
          <h1 className="hero-h1" id="hero-title" tabIndex={-1}>
            <SplitWords text={profile.name} />
          </h1>
          <p className="hero-accent">Earth observation &amp; AI security</p>
        </div>
        <div className="hero-aside">
          <p className="hero-body">
            I build LLM agents that read the Earth from orbit and study how they hold up against indirect prompt injection.
          </p>
          <div className="hero-ctas">
            <a className="btn" href="#education">
              Begin the journey <Arrow />
            </a>
            <ProfileLinks className="hero-links" />
          </div>
        </div>
      </div>
    </section>
  )
}

export default memo(Hero)
