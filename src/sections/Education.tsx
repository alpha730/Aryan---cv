import { education } from "../data/profile"

export default function Education({ index }: { index: number }) {
  const entry = education[index === 0 ? 1 : 0]
  return <>
    <h3>{index === 2 ? entry.degree : entry.school}</h3>
    <p>{index === 2 ? "CGPA " + entry.cgpa + " / 10" : entry.degree} · {entry.when}</p>
  </>
}
