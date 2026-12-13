import { research } from "../data/profile"

export default function Research({ index }: { index: number }) {
  const study = research[0]
  return <>
    <h3>{study.title}</h3>
    <p>{study.kind} · {study.when}</p>
    <p className="detail-copy">{study.points[index]}</p>
    <a href={study.github} target="_blank" rel="noopener noreferrer">Research on GitHub ↗</a>
  </>
}
