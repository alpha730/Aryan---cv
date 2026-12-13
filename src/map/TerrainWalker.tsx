import { useLayoutEffect, useRef, useState } from "react"
import HobbitTraveller from "./HobbitTraveller"
import { createWalker, type Stride } from "./walkerRenderer"

type Props = {
  stride: Stride
  yaw: number
  pitch: number
  opacity: number
  motion: boolean
  size: number
  x: number
  y: number
}

// A small transparent depth buffer keeps the articulated model above the SVG
// roads. Its origin is the same projected terrain sample as the route tip.
export default function TerrainWalker({stride,yaw,pitch,motion,size,x,y,opacity}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const model = useRef<ReturnType<typeof createWalker>>()
  const [fallback,setFallback] = useState(false)
  useLayoutEffect(()=>{
    const surface=canvas.current!
    const init=()=>{
      model.current=createWalker(surface)
      setFallback(!model.current)
    }
    const lost=(event:Event)=>{
      event.preventDefault()
      model.current=undefined
      setFallback(true)
    }
    init()
    surface.addEventListener("webglcontextlost",lost)
    surface.addEventListener("webglcontextrestored",init)
    return ()=>{
      surface.removeEventListener("webglcontextlost",lost)
      surface.removeEventListener("webglcontextrestored",init)
      model.current?.dispose()
      // Release the small depth buffer when the view actually unmounts.
      // StrictMode can replay effects without detaching the element.
      queueMicrotask(()=>{
        if(!surface.isConnected && model.current) surface.getContext("webgl")?.getExtension("WEBGL_lose_context")?.loseContext()
      })
    }
  },[])
  useLayoutEffect(()=>{
    if (fallback || !model.current) return
    const paint=()=>model.current?.paint(stride,yaw,pitch,motion?performance.now()/1000:0)
    paint()
    if (!motion || stride.weight || x < -size || y < -size || x > innerWidth+size || y > innerHeight+size) return
    const timer=window.setInterval(()=>{ if(!document.hidden) paint() }, 50)
    return ()=>clearInterval(timer)
  },[stride,yaw,pitch,motion,fallback,x,y,size])

  return <div className="terrain-walker" aria-hidden="true" style={{
    width:size, height:size, opacity, transform:`translate3d(${x-size*.5}px,${y-size*.8235}px,0)`
  }}>
    <canvas ref={canvas} width="288" height="288" hidden={fallback}/>
    {fallback && <svg viewBox="-34 -56 68 68">
      <HobbitTraveller walking={stride.weight>0} left={Math.cos(stride.heading+yaw)<0}/>
    </svg>}
  </div>
}
