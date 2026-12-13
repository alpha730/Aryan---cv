import { BEACONS } from "./eggs"

const clamp = (v: number) => Math.max(0, Math.min(1, v))
const random = (n: number) => {
  const a = Math.sin(n * 78.233 + 2.21) * 43758.5453
  return a - Math.floor(a)
}
const texture = Float32Array.from({ length: 65536 }, (_, i) => random(i))
function noise(x: number, y: number) {
  const a = Math.floor(x), b = Math.floor(y)
  const u = x - a, v = y - b
  const k = a + 256 * b
  return (texture[k & 65535] * (1-u) + texture[(k+1) & 65535] * u) * (1-v)
    + (texture[(k+256) & 65535] * (1-u) + texture[(k+257) & 65535] * u) * v
}

function surface(width: number, height: number) {
  const el = document.createElement("canvas")
  el.width = width
  el.height = height
  return el.getContext("2d")!
}

// Turbulent hot gas rises faster near the tips. The hottest region is
// yellow-white, with cooler, transparent red tongues at its edges.
function makeFlame() {
  const ctx = surface(56, 72)
  const pixels = ctx.createImageData(56,72)
  const data = pixels.data
  return (t: number, wind: number) => {
    for (let row = 0; row < 72; row++) {
      const h = 1 - row / 72
      const flow = h * (6 - h * 2) - t * 5
      const bend = h * (wind + .52 * (noise(2,flow) - .5))
      for (let col = 0; col < 56; col++) {
        const x = (col - 28) / 28 - bend
        const warp = noise(x * 3 + 7, flow) - .5
        const n = noise(12 + x * 8 + warp * 2, flow * 1.6)
        const grain = noise(x * 17 + warp * 5, flow * 3)
        const heat = 1.13 - h * 1.44 - Math.abs(x + warp * .28) * 1.68
          + warp * .66 + (n - .5) * .83 + (grain - .5) * .33
        const i = (row * 56 + col) * 4
        data[i] = 255
        data[i+1] = 40 + heat * 294
        data[i+2] = 12 + Math.max(0, heat - .46) * 370
        data[i+3] = 255 * clamp(heat * 4.6) * clamp((1-h)*6) * clamp((h + .054 * grain) * 12)
      }
    }
    ctx.putImageData(pixels,0,0)
    return ctx.canvas
  }
}

// Different framing for the narrow portrait crop. Each point sits on a
// separate crest of the same painted terrain used by the explorer.
const wide = [[1249,521],[1155,463],[1096,511],[995,445],[943,534],[857,464],[751,462]]
const tall = [[1096,511],[1048,562],[1000,516],[967,396],[924,490],[891,425],[848,363]]
const ignition = [.48,1.34,2.04,2.91,3.62,4.43,5.34]

export function lightRange(canvas: HTMLCanvasElement, still: boolean, report: (count: number) => void) {
  const ctx = canvas.getContext("2d")!
  const backdrop = canvas.previousElementSibling as HTMLCanvasElement
  const flame = makeFlame()
  const art = new Image()
  let w = 0, h = 0, frame = 0, last = 0, elapsed = still ? 12 : 0, count = 0
  let peaks: { x: number; y: number; size: number; rock: HTMLCanvasElement }[] = []

  function paintRange() {
    if (!art.naturalWidth || !canvas.clientWidth) return
    w = canvas.clientWidth
    h = canvas.clientHeight
    const ratio = Math.min(2, devicePixelRatio, 2100/w)
    canvas.width = Math.round(w*ratio)
    canvas.height = Math.round(h*ratio)
    ctx.setTransform(ratio,0,0,ratio,0,0)
    const portrait = w/h < 1.04
    const span = portrait ? 315 : 624
    const height = Math.min(portrait ? 870 : 565, Math.max(portrait ? 540 : 310, span*h/w))
    const left = portrait ? 814 : 687
    const top = (portrait ? 455 : 472) - height * .5
    backdrop.width = canvas.width
    backdrop.height = canvas.height
    const night = backdrop.getContext("2d")!
    night.drawImage(art,left*art.width/1440,top*art.height/1080,span*art.width/1440,height*art.height/1080,0,0,canvas.width,canvas.height)
    const raster = night.getImageData(0,0,canvas.width,canvas.height)
    const d = raster.data
    for (let i=0; i<d.length; i+=4) {
      const value = (d[i]*.28+d[i+1]*.57+d[i+2]*.15)/255
      const light = value * value
      d[i] = 5 + light * 124
      d[i+1] = 12 + light * 159
      d[i+2] = 22 + light * 187
    }
    night.putImageData(raster,0,0)
    peaks = (portrait ? tall : wide).map(([px,py],i) => {
      const x = (px-left)*w/span, y = (py-top)*h/height
      const size = Math.min(76,Math.max(34,Math.min(w*.067,h*.093))) * (.85 + .3*random(i))
      // Retain the highlights and shadows on the slopes in the firelight.
      const rock = surface(192,128)
      rock.drawImage(night.canvas,(x-2*size)*ratio,(y-size)*ratio,4*size*ratio,2.66*size*ratio,0,0,192,128)
      const field = rock.getImageData(0,0,192,128)
      for (let j=0;j<field.data.length;j+=4) {
        const dx = (j/4%192-96)/95, row = Math.floor(j/768)
        const dy = (row-48)/(row<48 ? 48 : 79)
        const l = field.data[j+1]
        field.data[j] = 255
        field.data[j+1] = 112
        field.data[j+2] = 30
        field.data[j+3] = (l*2.2+10)*Math.pow(clamp(1-Math.hypot(dx,dy)),2)
      }
      rock.putImageData(field,0,0)
      return { x,y,size,rock:rock.canvas }
    })
    draw()
  }

  function glow(x: number,y: number,r: number,color: string,alpha: number) {
    const g = ctx.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color)
    g.addColorStop(1,"transparent")
    ctx.fillStyle = g
    ctx.globalAlpha = clamp(alpha)
    ctx.fillRect(x-r,y-r,r*2,r*2)
  }

  function draw() {
    ctx.clearRect(0,0,w,h)
    const burning = ignition.filter(at => elapsed >= at).length
    if (count !== burning) { count = burning; report(count) }
    const wind = -.18 + .09*Math.sin(elapsed*1.6)
    peaks.forEach(({x,y,size,rock},i) => {
      const age = elapsed-ignition[i]
      if (age < 0) return
      const t = elapsed + 19.4*i
      const burst = Math.exp(-Math.pow((age-.29)/.21,2))
      const power = clamp(age*5) * (.86 + .4*burst + .25*noise(t*8,1) + .08*Math.sin(t*15))
      const s = size * power
      ctx.globalCompositeOperation = "lighter"
      ctx.globalAlpha = clamp(power*.87)
      ctx.drawImage(rock,x-size*2,y-size,4*size,2.66*size)
      glow(x,y-s*.22,s*1.37,"#ff5310",.24)
      glow(x,y-s*.12,s*.58,"#ff780e",.52)
      glow(x,y,s*.25,"#ffdb74",.84)
      for (let k=0;k<14;k++) {
        const life = (t*.38 + k/14)%1
        if (life*2.6 > age) continue
        const drift = life*(wind*3-.33) + .22*Math.sin(k*7+t)*life
        glow(x+s*drift,y-s*(.49+life*1.45),s*(.24+.52*life),"#a9afbd",.095*(1-life))
      }
      ctx.globalCompositeOperation = "source-over"
      ctx.globalAlpha = clamp(age*5)
      // The coals under the fire catch the light between the logs.
      ctx.save()
      ctx.translate(x,y)
      ctx.scale(size,size)
      ctx.fillStyle = "#35170f"
      ctx.beginPath()
      ctx.ellipse(0,.015,.32,.069,0,0,Math.PI*2)
      ctx.fill()
      for (let j=0;j<7;j++) {
        ctx.strokeStyle = j%2 ? "#522113" : "#241411"
        ctx.lineWidth = .047
        ctx.beginPath()
        const rise = random(j+i)*.17
        ctx.moveTo(-.29+j*.028,.04-rise)
        ctx.lineTo(.31-j*.032,rise*.5-.06)
        ctx.stroke()
        ctx.lineWidth = .012
        ctx.strokeStyle = j%2 ? "#ec6a24" : "#ae390f"
        ctx.stroke()
      }
      ctx.restore()
      ctx.globalCompositeOperation = "lighter"
      glow(x,y-s*.025,s*.24,"#ff8228",.96)
      ctx.globalCompositeOperation = "source-over"
      ctx.drawImage(flame(t,wind),x-s*.5,y-s*.985,s,s)
      ctx.globalCompositeOperation = "lighter"
      for (let k=0;k<44;k++) {
        const seed = k*13+i*71
        const duration = .52+random(seed)*1.66
        const f = (age/duration+random(seed+1))%1
        if (age < f*duration) continue
        const drift = (random(seed+2)-.5)*(.46+f*.48)+wind*f*2+.09*Math.sin(7*f+seed)
        const u=x+s*drift, v=y-s*(.12+f*(.63+random(seed+3)*1.39))
        ctx.globalAlpha = (1-f)*.95
        ctx.strokeStyle = k%3 ? "#ff9c31" : "#ffe6a5"
        ctx.lineWidth = .55+random(seed+5)*.94
        ctx.beginPath()
        ctx.moveTo(u,v)
        ctx.lineTo(u-wind*3,v+1+random(seed+4)*2)
        ctx.stroke()
      }
      ctx.globalCompositeOperation = "source-over"
      if (w>=820 && h>=540) {
        ctx.globalAlpha = clamp((age-.15)*3)
        ctx.font = "italic 600 " + Math.min(19,w*.014) + "px Georgia,serif"
        ctx.textAlign = "center"
        ctx.shadowColor = "#000"
        ctx.shadowBlur = 5
        ctx.fillStyle = "#ffebc5"
        ctx.fillText(BEACONS[i].name,x,y+25)
        ctx.shadowBlur = 0
      }
      ctx.globalAlpha = 1
    })
  }
  function tick(now: number) {
    if (!document.hidden && now-last>=30) {
      elapsed += last ? Math.min(.1,(now-last)/1000) : 0
      last=now
      draw()
    }
    frame=requestAnimationFrame(tick)
  }
  const observer = new ResizeObserver(paintRange)
  art.onerror = () => report(BEACONS.length)
  art.onload = () => {
    observer.observe(canvas)
    if (!still) frame=requestAnimationFrame(tick)
  }
  art.src = `${import.meta.env.BASE_URL}map/middle-earth-painted.webp`
  return () => {
    art.onload = art.onerror = null
    observer.disconnect()
    cancelAnimationFrame(frame)
  }
}
