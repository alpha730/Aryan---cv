import { CHAPTERS, type ChapterId } from "../map/chapters"

const departures: Record<ChapterId, string> = {
  education: "Across the river, a council gathers.",
  research: "Carry the council’s questions to the forges.",
  projects: "Beyond the last forge, the West-gate waits.",
  skills: "Leave the mountain by the eastern road.",
  experience: "The beacon fires lead to the White City.",
  certifications: "Follow the road west to the last ship.",
  contact: "Every road has a first step. Walk this one again.",
}

export default function ChapterExit({ chapter }: { chapter: ChapterId }) {
  const next = CHAPTERS[CHAPTERS.findIndex(item => item.id === chapter) + 1]
  return (
    <div className="chapter-exit">
      <p>{departures[chapter]}</p>
      <a href={next ? "#" + next.id : "#top"}>
        {next ? next.place + " · " + next.name : "Return to the atlas"} <span aria-hidden="true">→</span>
      </a>
    </div>
  )
}
