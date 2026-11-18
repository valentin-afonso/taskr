import { useEffect, useRef } from 'react'

import { cn } from '#/lib/utils'

// Background of the landing hero (2026-11-18): a contribution grid that never ends, drawn by a fragment shader.
// Same cells as the grids of the app (11 px, 2 px apart) and the same grey ramp, so the page opens on the product's
// own artifact rather than on a decoration. Activity drifts slowly across the days, is dense away from the text and
// fades out towards it and the edges; a mouse lights up the days under it. Decorative only (aria-hidden).
//
// No WebGL: the canvas stays empty (white). Reduced motion: one still frame, no pointer effect. Off screen: no frame.

const cellPx = 11
const gapPx = 2
// About 30 frames a second: the grid changes in steps, more would only cost battery.
const frameMs = 1000 / 30

const vertexSource = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`

// Everything is in device pixels, origin at the top left. The color is black with an alpha (premultiplied), over the
// white page: alpha 0.04 to 0.44 gives the greys of the ramp, lighter than in the app.
const fragmentSource = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_step;
uniform float u_cell;
uniform vec2 u_focus;
uniform float u_radius;
uniform float u_top;
uniform vec2 u_pointer;
uniform float u_pointerAmount;
// Box around the text of the hero (left, top, right, bottom): no activity under it, whatever the screen.
uniform vec4 u_shield;
uniform float u_soft;
// Phone and portrait tablet: no activity behind the header, fading in from x to y (device pixels from the top).
// Wide screen: (-2, -1), which leaves everything as it is.
uniform vec2 u_header;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec2 pos = vec2(gl_FragCoord.x, u_resolution.y - gl_FragCoord.y);
  vec2 id = floor(pos / u_step);
  vec2 local = pos - id * u_step;
  if (local.x >= u_cell || local.y >= u_cell) {
    gl_FragColor = vec4(0.0);
    return;
  }
  vec2 center = (id + 0.5) * u_step;

  // Dense around the focus, empty towards the text; faded under the top edge and towards the bottom.
  float field = 1.0 - smoothstep(0.0, u_radius, distance(center, u_focus));
  float away = length(max(max(u_shield.xy - center, center - u_shield.zw), 0.0));
  float clear = smoothstep(0.0, u_soft, away) * smoothstep(u_header.x, u_header.y, center.y);
  field *= clear;
  float fade = smoothstep(0.0, u_top, center.y)
    * (1.0 - smoothstep(u_resolution.y * 0.72, u_resolution.y, center.y));

  // Activity drifting slowly across the days, dithered per day so that it reads as scattered days rather than
  // smooth blobs.
  float t = u_time * 0.035;
  vec2 q = id * 0.11;
  float n = noise(q + vec2(t, -t * 0.6)) * 0.65 + noise(q * 2.3 - vec2(t * 0.7, t * 0.4)) * 0.35;
  float v = n * field * 1.15 + (hash(id) - 0.5) * 0.3;

  // The days under the mouse, within about 8 cells (not under the text).
  float d = distance(center, u_pointer) / u_step;
  v += u_pointerAmount * (1.0 - smoothstep(0.0, 8.0, d)) * 0.4 * clear;

  float alpha = 0.04 * mix(0.5, 1.0, field);
  if (v > 0.45) alpha = 0.1;
  if (v > 0.56) alpha = 0.18;
  if (v > 0.66) alpha = 0.3;
  if (v > 0.76) alpha = 0.44;
  alpha *= fade;
  gl_FragColor = vec4(0.0, 0.0, 0.0, alpha);
}
`

export function HeroGrid({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const area = canvas?.parentElement
    if (!canvas || !area) return
    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    })
    if (!gl) return
    const program = createProgram(gl)
    if (!program) return

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    // One triangle that covers the whole viewport.
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const position = gl.getAttribLocation(program, 'a_position')
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
    // biome-ignore lint/correctness/useHookAtTopLevel: a WebGL call, not a React hook.
    gl.useProgram(program)

    const uniform = (name: string) => gl.getUniformLocation(program, name)
    const u = {
      resolution: uniform('u_resolution'),
      time: uniform('u_time'),
      step: uniform('u_step'),
      cell: uniform('u_cell'),
      focus: uniform('u_focus'),
      radius: uniform('u_radius'),
      top: uniform('u_top'),
      pointer: uniform('u_pointer'),
      pointerAmount: uniform('u_pointerAmount'),
      shield: uniform('u_shield'),
      soft: uniform('u_soft'),
      header: uniform('u_header'),
    }
    const text = area.querySelector<HTMLElement>('[data-hero-text]')
    const header = area.querySelector<HTMLElement>('header')
    // The page around the hero, safe areas included: a phone in landscape pads them on its sides, so the canvas is
    // narrower than the screen, while the layout's md: breakpoint is on the screen (2026-11-18). On a desktop the
    // safe areas are 0 and both have the same width.
    const page = area.parentElement ?? area

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const start = performance.now()
    // The mouse, in CSS pixels from the top left of the canvas: where it is, and where the light is (it follows).
    const pointer = { x: 0, y: 0, shownX: 0, shownY: 0, inside: false, amount: 0 }
    let dpr = 1
    let wide = true
    let frame = 0
    let last = 0
    let visible = false

    function resize() {
      if (!canvas || !gl) return
      // Up to 3: the cells stay sharp on a phone, which has a small screen.
      dpr = Math.min(window.devicePixelRatio || 1, 3)
      const width = Math.round(canvas.clientWidth * dpr)
      const height = Math.round(canvas.clientHeight * dpr)
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      gl.viewport(0, 0, width, height)
      // Whole device pixels, so that every cell has the same size.
      const step = Math.round((cellPx + gapPx) * dpr)
      gl.uniform2f(u.resolution, width, height)
      gl.uniform1f(u.step, step)
      gl.uniform1f(u.cell, step - Math.max(1, Math.round(gapPx * dpr)))
      // Wide landscape screen: the text is on the left, the activity gathers on the right. Phone and portrait
      // tablet: the text fills the width at the bottom of the first screen, the activity sits between it and the
      // header (focus set by shield(), which measures both). Same rule as the layout (md:landscape: in
      // landing-page.tsx).
      wide = page.clientWidth >= 768 && page.clientWidth > canvas.clientHeight
      gl.uniform1f(u.top, (wide ? 48 : 80) * dpr)
      if (wide) {
        gl.uniform2f(u.focus, width * 0.82, height * 0.4)
        gl.uniform2f(u.header, -2, -1)
      }
      gl.uniform1f(u.radius, wide ? Math.max(width * 0.5, 520 * dpr) : height * 0.5)
      gl.uniform1f(u.soft, 72 * dpr)
      shield()
    }

    // The box of the text actually drawn (its lines, its buttons), not of its blocks, which are as wide as the page.
    function shield() {
      if (!canvas || !gl) return
      const origin = canvas.getBoundingClientRect()
      const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
      const add = (r: DOMRect) => {
        if (r.width === 0 || r.height === 0) return
        box.left = Math.min(box.left, r.left)
        box.top = Math.min(box.top, r.top)
        box.right = Math.max(box.right, r.right)
        box.bottom = Math.max(box.bottom, r.bottom)
      }
      if (text) {
        const lines = document.createRange()
        const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!node.textContent?.trim()) continue
          lines.selectNodeContents(node)
          for (const r of lines.getClientRects()) add(r)
        }
        for (const el of text.querySelectorAll('a, button, iframe')) add(el.getBoundingClientRect())
      }
      if (!wide) {
        // Phone and portrait tablet (2026-11-18): the header's buttons stay on calm cells, and the activity is
        // centered in the band left between the header and the text (under the notch on a phone, the header is
        // taller by the safe area).
        const headerBottom = header ? header.getBoundingClientRect().bottom - origin.top : 0
        const textTop = box.top === Infinity ? origin.height : box.top - origin.top
        gl.uniform2f(u.header, headerBottom * dpr, (headerBottom + 24) * dpr)
        gl.uniform2f(u.focus, canvas.width * 0.62, ((headerBottom + textTop) / 2) * dpr)
      }
      if (box.left === Infinity) {
        gl.uniform4f(u.shield, -1e5, -1e5, -1e5, -1e5)
        return
      }
      const pad = 16
      gl.uniform4f(
        u.shield,
        (box.left - origin.left - pad) * dpr,
        (box.top - origin.top - pad) * dpr,
        (box.right - origin.left + pad) * dpr,
        (box.bottom - origin.top + pad) * dpr,
      )
    }

    function draw(now: number) {
      if (!canvas || !gl) return
      pointer.amount += ((pointer.inside ? 1 : 0) - pointer.amount) * 0.08
      pointer.shownX += (pointer.x - pointer.shownX) * 0.18
      pointer.shownY += (pointer.y - pointer.shownY) * 0.18
      gl.uniform1f(u.time, still ? 0 : ((now - start) / 1000) % 10000)
      gl.uniform2f(u.pointer, pointer.shownX * dpr, pointer.shownY * dpr)
      gl.uniform1f(u.pointerAmount, still ? 0 : pointer.amount)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      if (!canvas.hasAttribute('data-ready')) canvas.setAttribute('data-ready', '')
    }

    function loop(now: number) {
      frame = requestAnimationFrame(loop)
      if (now - last < frameMs) return
      last = now
      draw(now)
    }

    function play() {
      if (still) {
        draw(performance.now())
      } else if (!frame) {
        frame = requestAnimationFrame(loop)
      }
    }

    function pause() {
      cancelAnimationFrame(frame)
      frame = 0
    }

    let disposed = false
    function relayout() {
      if (disposed) return
      resize()
      if (still || !visible) draw(performance.now())
    }
    const sizes = new ResizeObserver(relayout)
    sizes.observe(canvas)
    // The text changes size when the web font arrives, or when the captcha of the demo opens.
    if (text) sizes.observe(text)
    document.fonts?.ready.then(relayout)

    const screen = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false
      if (visible) play()
      else pause()
    })
    screen.observe(canvas)

    function onPointerMove(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || !canvas) return
      const box = canvas.getBoundingClientRect()
      pointer.x = event.clientX - box.left
      pointer.y = event.clientY - box.top
      if (!pointer.inside) {
        // The light starts where the mouse comes in, instead of sliding from the last place it left.
        pointer.shownX = pointer.x
        pointer.shownY = pointer.y
        pointer.inside = true
      }
    }
    function onPointerLeave() {
      pointer.inside = false
    }
    area.addEventListener('pointermove', onPointerMove)
    area.addEventListener('pointerleave', onPointerLeave)

    return () => {
      disposed = true
      pause()
      sizes.disconnect()
      screen.disconnect()
      area.removeEventListener('pointermove', onPointerMove)
      area.removeEventListener('pointerleave', onPointerLeave)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    }
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={cn(
        'pointer-events-none size-full opacity-0 transition-opacity duration-700 ease-out data-ready:opacity-100',
        className,
      )}
    />
  )
}

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource)
  const program = gl.createProgram()
  if (!vertex || !fragment || !program) return null
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }
  return program
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}
