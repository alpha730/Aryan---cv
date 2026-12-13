import { skills } from "../data/profile"
import { Chips } from "../components/Chips"

const groups = [[0, 1, 6], [3], [2, 4, 5]]

export default function Skills({ index }: { index: number }) {
  return groups[index].map(i => (
    <div key={skills[i].label}>
      <strong>{skills[i].label}</strong>
      <Chips items={skills[i].items} />
    </div>
  ))
}
