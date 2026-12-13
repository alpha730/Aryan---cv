import { experience } from "../data/profile"

export default function Experience() {
  const job = experience[0]
  return <>
    <h3>{job.role} · {job.org}</h3>
    <p>{job.when}</p>
  </>
}
