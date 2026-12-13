import type { ChapterId } from "./chapters"
import { ATLAS_STOPS } from "./atlasGeography"
import type { Point } from "./terrainGeometry"
import { certifications, profile, projects } from "../data/profile"

type Discovery = {
  point: Point
  name: string
  place?: string
  story: string
  link?: { href: string; label: string }
}

function project(id: typeof projects[number]["id"], name: string, place: string, point: Point, story: string): Discovery {
  return { point, name, place, story, link: { href: "#" + id, label: "View " + name + " ↓" } }
}

export const stories: Record<ChapterId, Discovery[]> = {
  education: [
    { point: ATLAS_STOPS.education.pin, name: "St. Xavier’s", place: "Bag End", story: "I finished Class XII at St. Xavier’s School in 2024. My next step after the ISC exams took me to Jaipur." },
    { point: [404, 105], name: "JECRC", place: "The Hill Path", story: "In 2025 I started my B.Tech at Jaipur Engineering College and Research Centre Foundation. I chose Artificial Intelligence and Data Science." },
    { point: [522, 178], name: "AI & Data Science", place: "The Riverbed", story: "My current CGPA is 8.3 out of 10, and I expect to graduate in 2029. One question I’ve taken into my research is how AI can read changes in water coverage from orbit." },
  ],
  research: [
    { point: ATLAS_STOPS.research.pin, name: "Satellite data", story: "I built a LangGraph agent to answer questions about six regions in India. It reads vegetation from Sentinel-2, water extent from Sentinel-1 and rainfall from ERA5." },
    { point: [765, 69], name: "Test design", story: "I hid instructions in the data my agent had to read. I tested five styles of prompt injection, including Hindi, in two different places across 20 tasks." },
    { point: [854, 174], name: "Results", story: "I checked both safety and answer quality. Across 600 runs with injected instructions, the agent took no harmful action. Task success ranged from 96.5% to 100%." },
  ],
  projects: [
    project("cherry", "Cherry", "The Forges", ATLAS_STOPS.projects.pin, "I built Cherry so Indian sellers could see how eight AI shoppers rank their products. It checks suggested changes against Amazon’s own guidelines."),
    project("drishti", "Drishti", "The Lookout", [397, 258], "I built Drishti to track people and vehicles in live video and trained a custom model to spot fire and smoke."),
    project("remote-sensing", "Remote sensing", "The Aqueduct", [509, 286], "I combined PyTorch, Rasterio and GeoPandas so people could ask questions about radar and multispectral satellite images."),
    project("voice-agent", "Voice agent", "The Bell Tower", [565, 233], "I built a voice agent that turns home visits into structured records. ASHA and Anganwadi workers can dictate their notes in Hindi, English or Marwari."),
    project("decade-hunt", "Decade Hunt", "The Courtyard", [531, 356], "I built an AR game with Duolingo’s Mumbai team. On 22 October 2026, JECRC students scanned posters to catch Lingos on campus."),
  ],
  skills: [
    { point: ATLAS_STOPS.skills.pin, name: "ML & vision", story: "I use Python, PyTorch and scikit-learn for machine learning. For Drishti, I trained a custom YOLO model and ran it alongside the base detector." },
    { point: [710, 247], name: "Geospatial", story: "I use Rasterio and GDAL to read satellite imagery and GeoPandas to work with geographic features. That’s how I connect a grid of pixels to places on Earth." },
    { point: [623, 166], name: "Agents & web", story: "I use LangGraph to coordinate agents and React and TypeScript to build interfaces. For my health worker app, I used Next.js and stored visit records in Supabase." },
  ],
  experience: [
    { point: ATLAS_STOPS.experience.pin, name: "Qualfocus", story: "In April 2026, during my first year at JECRC, I joined Qualfocus as an AI Engineer. I worked there through June." },
    { point: [365, 174], name: "Interior design", story: "At Qualfocus I worked on an interior design app. The starting point for a design was a room that already existed, with its own shape and layout." },
    { point: [446, 128], name: "Virtual spaces", story: "The app brought real spaces into a virtual environment. I’ve also worked in the other direction, placing digital characters on real campus posters in Decade Hunt.", link: { href: "#decade-hunt", label: "View Decade Hunt ↑" } },
  ],
  certifications: [
    { point: ATLAS_STOPS.certifications.pin, name: "IBM certificate", story: "I earned the IBM RAG and Agentic AI Professional Certificate through Coursera. Two ideas from that field show up in my work on shopping and satellite imagery.", link: { href: certifications[0].url, label: "View certificate ↗" } },
    { point: [764, 157], name: "Retrieval", story: "For Cherry, I used retrieval-augmented generation to look up Amazon’s listing guidelines before suggesting edits to sellers.", link: { href: "#cherry", label: "View Cherry ↑" } },
    { point: [843, 104], name: "Agentic AI", story: "In my independent research, I gave a language model tools to answer Earth observation questions. I tested whether it could use them safely when the data contained hidden instructions.", link: { href: "#research", label: "Read the research ↑" } },
  ],
  contact: [
    { point: ATLAS_STOPS.contact.pin, name: "Email", story: "I’m open to research collaborations on Earth observation and AI safety. Email me at " + profile.email + " with a question you’re working on.", link: { href: profile.links.gmail, label: "Write an email ↗" } },
    { point: [312, 102], name: "LinkedIn", story: "I’m studying AI and Data Science in Jaipur and looking for internship opportunities. You can reach me on LinkedIn in Hindi or English.", link: { href: profile.links.linkedin, label: "Connect on LinkedIn ↗" } },
    { point: [235, 222], name: "GitHub", story: "I published the code and run traces from my prompt injection experiments. You can follow an individual test on GitHub and see what the agent did.", link: { href: profile.links.github, label: "Visit GitHub ↗" } },
  ],
}
