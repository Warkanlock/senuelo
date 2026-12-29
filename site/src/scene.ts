import { fragment, plateMesh, vertex } from "./plate"
import { positions } from "./slot-grid"
import type { Sample } from "./fixture"
import type { Stage } from "./weave"

type Frame = {slots: Sample["slots"], stage: Stage, selected: number}
const layers = [0,1,2,3]
const view = {
  field:  {yaw:0, slope:.50, gap:73, spread:0},
  stored: {yaw:.24, slope:.41, gap:36, spread:0},
  lookup: {yaw:-.19, slope:.47, gap:75, spread:22}
}

function material(gl:WebGL2RenderingContext) {
  const program = gl.createProgram()!
  function attach(type:number, source:string) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  attach(gl.VERTEX_SHADER, vertex)
  attach(gl.FRAGMENT_SHADER, fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program)
    gl.deleteProgram(program)
    throw Error("Plate shader: "+log)
  }
  gl.useProgram(program)
  const mesh = plateMesh()
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW)
  for (const index of [0,1,2]) {
    gl.enableVertexAttribArray(index)
    gl.vertexAttribPointer(index,index===2 ? 1 : 3,gl.FLOAT,false,28,index*12)
  }
  const atlas = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,atlas)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
  gl.enable(gl.DEPTH_TEST)
  const location = (name:string) => gl.getUniformLocation(program,name)
  const projection = location("projection"), center = location("center")
  const layer = location("layer"), selected = location("selected"), sweep = location("sweep")
  const gap = location("gap"), light = location("light")
  return {
    upload(slots:Sample["slots"]) {
      const texels = new Uint8Array(18*18*4)
      for (const {index,ciphertext} of slots) {
        positions.forEach((offset,cell)=>{
          texels[18*18*index+cell] = parseInt(ciphertext.slice(offset*2,offset*2+2),16)
        })
      }
      gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,18,72,0,gl.RED,gl.UNSIGNED_BYTE,texels)
    },
    begin(dx:number,dy:number,spacing:number) {
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(light,dx,dy)
      gl.uniform1f(gap,spacing)
    },
    plate(i:number, matrix:number[], x:number, y:number, focus:number, pass:number) {
      // Plates are ordered back to front. Resolve the badge and bevels
      // against their own plate without clipping the plates behind it.
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.uniform1i(layer,i)
      gl.uniformMatrix3fv(projection,false,matrix)
      gl.uniform2f(center,x,y)
      gl.uniform1f(selected,focus)
      gl.uniform1f(sweep,pass)
      gl.drawArrays(gl.TRIANGLES,0,mesh.length/7)
    },
    dispose() {
      gl.deleteTexture(atlas)
      gl.deleteBuffer(buffer)
      gl.useProgram(null)
      gl.deleteProgram(program)
    }
  }
}

// Orthographic projection of a square viewed from above. Its first two
// columns also define the exact hit plane for the SVG byte controls.
function camera(yaw:number, slope:number) {
  const a = Math.PI/4 + yaw
  const c = Math.SQRT2*Math.cos(a), s = Math.SQRT2*Math.sin(a)
  const h = Math.sqrt(1-slope*slope)
  return [c,s*slope,s*h, -s,c*slope,c*h, 0,-Math.SQRT2*h,Math.SQRT2*slope]
}

function align(svg:SVGSVGElement, lead:SVGPathElement, i:number, matrix:number[], x:number, y:number) {
  // Compose with the inverse of the fallback's (x-y, (x+y)/2) projection.
  const [u,v,,p,q] = matrix
  const a=(u-p)/2, b=(v-q)/2, c=u+p, d=v+q
  const det = a*d-b*c
  const dx=x-290, dy=y-154-73*i
  svg.style.setProperty("--pose-"+i,`matrix(${a},${b},${c},${d},${dx},${dy})`)
  svg.style.setProperty("--counter-"+i,`matrix(${d/det},${-b/det},${-c/det},${a/det},0,0)`)
  // Keep the controls fixed. The leader points to the rotating corner.
  const sx=dx+228*a, sy=dy+228*b+5
  lead.setAttribute("d",`M${sx} ${sy}h6L273 -6H289`)
}

const clamp = (t:number) => Math.max(0, Math.min(1,t))
const lerp = (a:number,b:number,t:number) => a+(b-a)*t

function animate(gl:WebGL2RenderingContext,canvas:HTMLCanvasElement,svg:SVGSVGElement,
                 frame:Frame, settled:()=>void) {
  const paint = material(gl)
  const root = canvas.parentElement!
  const leads = layers.map(i=>svg.querySelector<SVGPathElement>(`[data-layer="${i}"] .lead`)!)
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
  let visible = true, request = 0, last = 0, started = performance.now()
  let dx=0, dy=0, targetX=0, targetY=0
  let pose = {...view.stored, focus:layers.map(i=>Number(i===frame.selected))}
  let from = pose

  function schedule() {
    if (!request && visible && !document.hidden) request=requestAnimationFrame(draw)
  }
  function draw(now:number) {
    request = 0
    const t = reduced.matches ? 1 : clamp((now-started)/1050)
    const ease = 1-Math.pow(1-t,4)
    const to = view[frame.stage]
    pose = {
      yaw:lerp(from.yaw,to.yaw,ease), slope:lerp(from.slope,to.slope,ease),
      gap:lerp(from.gap,to.gap,ease), spread:lerp(from.spread,to.spread,ease),
      focus:layers.map(i=>lerp(from.focus[i],Number(frame.selected===i),ease))
    }
    const damping = 1 - Math.exp(-Math.min(64,now-last)/75)
    last=now
    dx = reduced.matches ? 0 : lerp(dx,targetX,damping)
    dy = reduced.matches ? 0 : lerp(dy,targetY,damping)
    const moving = !reduced.matches && Math.abs(dx-targetX)+Math.abs(dy-targetY)>.001
    paint.begin(dx*.55,dy*.4,pose.gap)
    for (let i=3; i>=0; i--) {
      const progress=clamp((t-i*.11)/.67)
      const flash=Math.sin(Math.PI*progress)**2
      const read=frame.stage==="lookup" ? flash : 0
      const yaw=pose.yaw+dx*.16+read*.12
      const slope=pose.slope+dy*.048
      const matrix=camera(yaw,slope)
      const x=290+(i-1.5)*pose.spread-12*pose.focus[i]-18*read
      const y=263.5+(i-1.5)*pose.gap-12*pose.focus[i]-6*flash
      if (i===3) {
        const [u,v,,p,q] = matrix
        root.style.setProperty("--floor",`matrix(${(u-p)/2},${(v-q)/2},${u+p},${v+q},${x},${y+34})`)
      }
      paint.plate(i,matrix,x,y,pose.focus[i],progress*5-2.5)
      align(svg,leads[i],i,matrix,x,y)
    }
    if (!root.dataset.renderer) root.dataset.renderer="webgl"
    if (t<1 || moving) schedule()
    else settled()
  }
  function pointer(e:PointerEvent) {
    if (e.pointerType!=="mouse" || reduced.matches) return
    const r=svg.getBoundingClientRect()
    targetX=clamp((e.clientX-r.left)/r.width)*2-1
    targetY=clamp((e.clientY-r.top)/r.height)*2-1
    schedule()
  }
  function reset() {
    targetX=targetY=0
    schedule()
  }
  function resize() {
    const ratio=Math.min(2,window.devicePixelRatio || 1)
    const width=Math.round(canvas.clientWidth*ratio)
    if (width<1) return
    if (canvas.width!==width) {
      canvas.width=width
      canvas.height=Math.round(width*544/640)
    }
    gl.viewport(0,0,width,canvas.height)
    schedule()
  }
  paint.upload(frame.slots)
  const size = new ResizeObserver(resize)
  const viewport = new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    if (visible) schedule()
    else if (request) { cancelAnimationFrame(request); request=0 }
  })
  svg.addEventListener("pointermove",pointer)
  svg.addEventListener("pointerleave",reset)
  reduced.addEventListener("change",reset)
  document.addEventListener("visibilitychange",schedule)
  size.observe(canvas)
  viewport.observe(canvas)
  resize()
  return {
    update(next:Frame) {
      if (next.slots===frame.slots && next.stage===frame.stage && next.selected===frame.selected) return
      if (next.slots!==frame.slots) paint.upload(next.slots)
      from=pose
      frame=next
      started=performance.now()
      schedule()
    },
    dispose() {
      delete root.dataset.renderer
      cancelAnimationFrame(request)
      size.disconnect()
      viewport.disconnect()
      svg.removeEventListener("pointermove",pointer)
      svg.removeEventListener("pointerleave",reset)
      reduced.removeEventListener("change",reset)
      document.removeEventListener("visibilitychange",schedule)
      paint.dispose()
    }
  }
}

export function mountScene(canvas:HTMLCanvasElement,svg:SVGSVGElement,frame:Frame,settled:()=>void) {
  if (!window.WebGL2RenderingContext || !window.ResizeObserver || !window.IntersectionObserver) return
  let scene:ReturnType<typeof animate> | undefined
  function start() {
    try {
      const gl=canvas.getContext("webgl2",{alpha:true,antialias:true})
      if (gl && !gl.isContextLost()) scene=animate(gl,canvas,svg,frame,settled)
    } catch (error) {
      console.warn("Using SVG for the record",error)
    }
  }
  function lost(e:Event) {
    e.preventDefault()
    scene?.dispose()
    scene=undefined
  }
  canvas.addEventListener("webglcontextlost",lost)
  canvas.addEventListener("webglcontextrestored",start)
  start()
  return {
    update(next:Frame) { frame=next; scene?.update(next) },
    dispose() {
      canvas.removeEventListener("webglcontextlost",lost)
      canvas.removeEventListener("webglcontextrestored",start)
      scene?.dispose()
    }
  }
}
