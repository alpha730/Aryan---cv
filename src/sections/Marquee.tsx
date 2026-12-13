const ROWS = [
  ["From the Shire", "to Rivendell", "through Eregion and Moria", "by Rohan and Gondor", "to the Grey Havens"],
  ["LLM agents", "Earth observation", "Prompt-injection research", "LangGraph", "RAG", "Sentinel-1 & 2", "Voice AI", "PyTorch"],
]

export default function Marquee() {
  return (
    <div className="atlas-index" aria-hidden="true">
      {ROWS.map((row, index) => (
        <ul key={index}>
          {row.map(word => <li key={word}>{word}</li>)}
        </ul>
      ))}
    </div>
  )
}
