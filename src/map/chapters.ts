export const CHAPTERS = [
  { id: "education", num: "I", place: "Hobbiton", name: "Education" },
  { id: "research", num: "II", place: "Rivendell", name: "Research" },
  { id: "projects", num: "III", place: "Eregion", name: "Projects" },
  { id: "skills", num: "IV", place: "Moria", name: "Skills" },
  { id: "experience", num: "V", place: "Edoras", name: "Experience" },
  { id: "certifications", num: "VI", place: "Minas Tirith", name: "Certifications" },
  { id: "contact", num: "✦", place: "Grey Havens", name: "Contact" },
] as const

export type ChapterId = (typeof CHAPTERS)[number]["id"]
