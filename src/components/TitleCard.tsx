import { useRef } from "react"
import { CHAPTERS, type ChapterId } from "../map/chapters"
import { stories } from "../map/chapterStories"
import Education from "../sections/Education"
import Research from "../sections/Research"
import Projects from "../sections/Projects"
import Skills from "../sections/Skills"
import Experience from "../sections/Experience"
import Certifications from "../sections/Certifications"
import Contact from "../sections/Contact"
import "../map/project-atlas.css"

const chapters = {
  education: { intro: "I finished school in 2024 and began my AI and Data Science degree in Jaipur the following year.", Detail: Education },
  research: { intro: "I tested whether an AI agent answering satellite data questions would follow instructions hidden in its sources.", Detail: Research },
  projects: { intro: "Five projects, from AI shopping agents to an augmented reality game built for my campus.", Detail: Projects },
  skills: { intro: "My work spans machine learning, satellite data and web apps. See which tools I use for each.", Detail: Skills },
  experience: { intro: "I worked as an AI Engineer at Qualfocus on a virtual interior design app.", Detail: Experience },
  certifications: { intro: "I earned an IBM professional certificate through Coursera. Explore the credential and two examples from my work.", Detail: Certifications },
  contact: { intro: "I’m open to internships and research collaborations in AI, machine learning and Earth observation.", Detail: Contact },
}

interface TitleCardProps {
  chapter: ChapterId
  selected: number
  select: (index: number) => void
}

export default function TitleCard({ chapter, selected, select }: TitleCardProps) {
  const ref = useRef<HTMLElement>(null)
  const { intro, Detail } = chapters[chapter]
  const stops = stories[chapter]
  const stop = stops[selected]
  const index = CHAPTERS.findIndex(item => item.id === chapter)
  const { num, name, place } = CHAPTERS[index]
  const next = CHAPTERS[index + 1]
  const following = stops[selected + 1]
  const titleId = chapter + "-title"
  const topic = chapter === "projects" ? "project" : "topic"

  function overview() {
    select(-1)
    ref.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true })
  }

  return (
    <section ref={ref} id={chapter} className="world-page" aria-labelledby={titleId}
      onKeyDown={event => { if (event.key === "Escape" && stop) overview() }}>
      <header className="chapter-front project-atlas" data-reading={!!stop}>
        <div className="chapter-copy">
          <p className="realm-kicker"><span>{chapter === "contact" ? "Epilogue" : "Chapter " + num}</span><span className="tc-realm">{place}</span></p>
          {stop && <select className="project-picker" value={selected} aria-label={"Switch " + topic}
            onChange={event => select(Number(event.target.value))}>
            {stops.map((item, i) => <option key={item.name} value={i}>{item.name}</option>)}
          </select>}
          <h2 className="realm-title" id={titleId} tabIndex={-1}>{name}</h2>
          {!stop && <p className="realm-intro">{intro}</p>}
          <div className="project-index" role="group" aria-label={"Choose a " + topic}>
            {stops.map((item, i) => <button type="button" key={item.name} aria-pressed={selected === i}
              onClick={() => select(i)}>{item.name}</button>)}
          </div>
          <div className="story-actions">
            {stop && <button key="previous" type="button" onClick={() => select(selected - 1)} aria-label={"Previous " + topic}>←</button>}
            {following
              ? <button key="advance" type="button" onClick={() => select(selected + 1)}>
                  {stop ? "Next · " + following.name : "Explore " + name} <span aria-hidden="true">→</span>
                </button>
              : <a data-journey href={next ? "#" + next.id : "#top"}>
                  {next ? "On to " + next.place : "Return to atlas"} <span aria-hidden="true">→</span>
                </a>}
            {stop && <button className="story-reset" type="button" onClick={overview}>Overview</button>}
          </div>
          <div aria-live="polite" aria-atomic="true">
            {stop && <article key={selected} className="project-entry">
              <p>{stop.place ?? stop.name} · {selected + 1} / {stops.length}</p>
              <Detail index={selected} />
              {chapter !== "projects" && chapter !== "research" && <p className="detail-copy">{stop.story}</p>}
              {chapter !== "projects" && stop.link && <a href={stop.link.href}
                target={stop.link.href.startsWith("#") ? undefined : "_blank"} rel="noopener noreferrer">{stop.link.label}</a>}
            </article>}
          </div>
        </div>
      </header>
    </section>
  )
}
