import { memo } from "react"

// The origin is the point between the traveller's feet on the projected road.
// Keep the silhouette upright and legible even with a steep orbit camera.
function HobbitTraveller({ walking, left }: { walking: boolean; left: boolean }) {
  return <g className="hobbit" aria-hidden="true" data-walking={walking}
    transform={left ? "scale(-1 1)" : undefined} stroke="#301e15" strokeWidth="1.15"
    strokeLinejoin="round" strokeLinecap="round">
    <defs>
      <linearGradient id="cloak" x2="1" y2=".4">
        <stop stopColor="#a8bf59"/><stop offset=".44" stopColor="#4e793a"/><stop offset="1" stopColor="#173e32"/>
      </linearGradient>
      <radialGradient id="curls" cx=".34" cy=".13" r=".85">
        <stop stopColor="#d78d45"/><stop offset=".56" stopColor="#80401e"/><stop offset="1" stopColor="#391e17"/>
      </radialGradient>
      <linearGradient id="skin" x2="0" y2="1">
        <stop stopColor="#ffc081"/><stop offset="1" stopColor="#dc8144"/>
      </linearGradient>
    </defs>
    <ellipse cy=".2" rx="13.5" ry="3" fill="#261407" opacity=".55" stroke="none"/>
    <g className="hobbit-stride">
      <g className="hobbit-foot">
        <path fill="url(#skin)" d="M-8-11h6v6Q5-4 2-1Q0 1-8 0Q-10-3-8-11Z"/>
        <path fill="#62402b" d="M-8-16H1L-1-7L-9-8Z"/>
      </g>
      <g className="hobbit-foot hobbit-front">
        <path fill="url(#skin)" d="M1-11h6l.2 6Q15-4 12-1Q10 1 1 0Z"/>
        <path fill="#89502c" d="M-1-15H8V-8L1-7Z"/>
        <path stroke="#7d421f" strokeWidth=".8" d="M9-4l-1 1m3-1l-1 1"/>
      </g>
    </g>
    <g className="hobbit-body">
      <path fill="url(#cloak)" d="M-6-30C-13-25-9-17-19-11Q-9-6 6-11L7-24Z"/>
      <path fill="#203c22" stroke="none" d="M-13-11Q-7-15-7-23L-3-12Z"/>
      <path fill="#bf772e" d="M-4-27L5-28Q11-19 8-11H-4Z"/>
      <path stroke="#ffe2a1" strokeWidth="2" d="M5-24L6-16"/>
      <path fill="#54311b" d="M-3-16L9-17V-14L-3-13Z"/>
      <rect x="4" y="-17" width="4" height="3" rx=".65" fill="#ffcf68"/>
      <path fill="#83381e" d="M-12-24Q-17-23-16-15L-7-14L-6-23Z"/>
      <rect x="-17" y="-26" width="11" height="6" rx="2.8" fill="#ddac61"/>
      <circle cx="-14" cy="-23" r="2.4" fill="#875128"/>
      <path stroke="#ffdf95" d="M-11-18V-16M-14-23h1"/>
      <path fill="url(#cloak)" d="M-11-30Q-6-33 4-27L-1-11L-10-10Q-5-18-11-30Z"/>
      <path fill="#9a331c" d="M-8-29L8-30L8-26Q0-23-8-26Z"/>
      <circle cx="3" cy="-25" r="1.8" fill="#ffe18a"/>
      <g className="hobbit-head">
        <path fill="url(#skin)" d="M-6-39L9-42L10-36L13-34L10-33Q10-25 1-27Q-9-28-6-39Z"/>
        <path fill="url(#curls)" d="M-9-33Q-14-35-11-40Q-13-45-7-45Q-6-50-1-48Q3-52 7-48Q12-49 12-44
          Q16-41 11-39Q8-38 7-41Q6-37 2-38Q3-34-2-34Q0-29-5-29Q-11-26-9-33Z"/>
        <path fill="none" stroke="#f4b761" strokeWidth="1.15" d="M-9-41Q-8-44-5-43M-4-45Q-2-48 0-45M2-46Q5-48 6-45M8-45Q11-46 11-43M-5-40Q-4-43-1-41"/>
        <path fill="url(#skin)" d="M-1-35Q-4-37-7-36Q-5-30-1-31"/>
        <ellipse cx="6.7" cy="-34.4" rx="1.25" ry="1.85" stroke="none" fill="#321c0d"/>
        <circle cx="7" cy="-35" r=".45" fill="ivory" stroke="none"/>
        <path d="M5-30q1.5 1.5 3 0" fill="none" strokeWidth=".9"/>
        <ellipse cx="3.5" cy="-31.8" rx="1.9" ry="1.1" stroke="none" fill="#dc7447"/>
      </g>
      <g className="hobbit-stick">
        <path strokeWidth="3.2" fill="none" d="M14-2L16-23L15-28L18-31"/>
        <path stroke="#e1a457" strokeWidth="1.45" fill="none" d="M14-2L16-23L15-28L18-31"/>
        <path fill="url(#skin)" d="M10-21Q15-24 17-22Q19-18 11-17Z"/>
        <path fill="#5d863e" d="M0-24Q3-20 10-22L12-17Q3-13-2-20Z"/>
        <path stroke="#e9ca7e" strokeWidth="1.6" d="M9-21L10-17"/>
      </g>
    </g>
  </g>
}

export default memo(HobbitTraveller)
