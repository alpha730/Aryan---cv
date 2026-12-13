import { detailLevel, tiles, tileUrl } from "./worldDetail"

// Keep the same geographic registration if the device has no WebGL context.
export default function DetailFallback({ zoom }: { zoom: number }) {
  const opacity = detailLevel(zoom)
  if (!opacity) return null
  return <g opacity={opacity} pointerEvents="none" aria-hidden="true">
    <defs>
      <linearGradient id="detail-width">
        <stop stopColor="white" stopOpacity="0" />
        <stop offset=".10" stopColor="white" />
        <stop offset=".90" stopColor="white" />
        <stop offset="1" stopColor="white" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="detail-height" x1="0" x2="0" y1="0" y2="1" href="#detail-width" />
      <mask id="detail-horizontal"><rect width="480" height="360" fill="url(#detail-width)" /></mask>
    </defs>
    {tiles.map(({id, x, y, top, bottom}) => (
      <g key={id} transform={`translate(${x} ${y})`} mask="url(#detail-horizontal)">
        <mask id={`soft-${id}`}>
          <rect width="480" y={top} height={bottom - top} fill="url(#detail-height)" />
        </mask>
        <image href={tileUrl(id)} width="480" height="360" mask={`url(#soft-${id})`} />
      </g>
    ))}
  </g>
}
