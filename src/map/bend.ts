import type { CustomLayerInterface } from 'maplibre-gl'

/** The layer must stay the last one, so it bends everything that is drawn on the map. */
export const BEND = 'bend'

/**
 * The glass that floats over the map and scrolls along with it. The button beside the title stays put, so it is left out.
 * So are panels that only open for a moment: they are frosted so much that nothing of it would show.
 */
const GLASS = '.stage-top > .glass:not(.panel), .map-buttons > .glass, .stage-panel'
/** How far the rounded rim of the glass reaches in, and how far it moves the picture at its very edge, in px. */
const RIM = 16
const PULL = 20
/** Glass swells under a finger and a calendar unfolds. The map follows for this long, in ms. */
const MOVEMENT = 500

const VERTEX = `#version 300 es
in vec2 spot;
uniform vec4 place;
uniform vec2 screen;
out vec2 at;
void main() {
  at = (spot - 0.5) * place.zw;
  gl_Position = vec4((place.xy + spot * place.zw) / screen * 2.0 - 1.0, 0.0, 1.0);
}`

// `at` counts from the middle of the glass. The rim is a quarter of a circle in profile: steep at the edge, flat inside.
// Red bends a little more than blue, which is the faint color that real glass shows at its edge.
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D picture;
uniform vec4 place;
uniform vec2 room;
uniform float corner, rim, pull;
in vec2 at;
out vec4 color;
float outside(vec2 p) {
  vec2 q = abs(p) - place.zw * 0.5 + corner;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
}
vec4 seen(vec2 p) { return texture(picture, clamp(p + place.zw * 0.5, vec2(0.5), place.zw - 0.5) / room); }
void main() {
  float inside = -outside(at);
  float slope = 1.0 - clamp(inside / rim, 0.0, 1.0);
  float bend = pull * (1.0 - sqrt(1.0 - slope * slope));
  vec2 away = vec2(outside(at + vec2(1.0, 0.0)) - outside(at - vec2(1.0, 0.0)), outside(at + vec2(0.0, 1.0)) - outside(at - vec2(0.0, 1.0)));
  vec2 shift = -normalize(away + 1e-5) * bend;
  float shown = smoothstep(-0.5, 0.5, inside);
  vec4 middle = seen(at + shift);
  color = vec4(seen(at + shift * 1.07).r, middle.g, seen(at + shift * 0.93).b, middle.a) * shown;
}`

function compile(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  return program
}

/** What the program on the graphics chip is told for each piece of glass. */
const UNIFORMS = ['screen', 'picture', 'place', 'room', 'corner', 'rim', 'pull'] as const

/**
 * Bends the map at the edges of the glass on top of it, as real glass does. Safari cannot bend what lies behind an
 * element, but the map is a picture of our own: this takes the part below each piece of glass and draws it again, bent.
 * Frost, tint and edge come from the styles, so without this the glass is only a little flatter.
 */
export function bendUnderGlass(): CustomLayerInterface {
  let program: WebGLProgram
  let corners: WebGLVertexArrayObject
  let picture: WebGLTexture
  /** How large the picture is. It only ever grows, to the largest piece of glass. */
  let room: [width: number, height: number] = [0, 0]
  const uniforms = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>
  let movesUntil = 0
  let stage: Element | null
  let redraw = () => {}
  const resized = new ResizeObserver(() => redraw())
  const changed = new MutationObserver(() => {
    watch()
    redraw()
  })
  const watch = () => stage?.querySelectorAll(GLASS).forEach(glass => resized.observe(glass))
  const moves = () => {
    movesUntil = performance.now() + MOVEMENT
    redraw()
  }
  const MOVES = ['transitionrun', 'animationstart'] as const
  const stop = () => {
    resized.disconnect()
    changed.disconnect()
    MOVES.forEach(name => stage?.removeEventListener(name, moves))
  }

  return {
    id: BEND,
    type: 'custom',
    onAdd(map, gl) {
      program = compile(gl)
      corners = gl.createVertexArray()!
      gl.bindVertexArray(corners)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
      const spot = gl.getAttribLocation(program, 'spot')
      gl.enableVertexAttribArray(spot)
      gl.vertexAttribPointer(spot, 2, gl.FLOAT, false, 0, 0)
      gl.bindVertexArray(null)
      picture = gl.createTexture()!
      room = [0, 0]
      for (const name of UNIFORMS) uniforms[name] = gl.getUniformLocation(program, name)

      redraw = () => map.triggerRepaint()
      stage = map.getContainer().closest('.stage')
      if (!stage) return
      watch()
      changed.observe(stage, { childList: true, subtree: true })
      MOVES.forEach(name => stage!.addEventListener(name, moves))
      // The library calls `onRemove` when it loses the graphics, but not when the whole map goes away.
      map.once('remove', stop)
    },
    onRemove: stop,
    render(gl) {
      const canvas = gl.canvas as HTMLCanvasElement
      const [width, height] = [gl.drawingBufferWidth, gl.drawingBufferHeight]
      const box = canvas.getBoundingClientRect()
      const scale = width / box.width

      gl.useProgram(program)
      gl.bindVertexArray(corners)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, picture)
      gl.disable(gl.DEPTH_TEST)
      gl.disable(gl.STENCIL_TEST)
      gl.disable(gl.CULL_FACE)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.uniform2f(uniforms.screen, width, height)
      gl.uniform1i(uniforms.picture, 0)

      stage?.querySelectorAll(GLASS).forEach(glass => {
        const r = glass.getBoundingClientRect()
        // Whole pixels inside the map, counted from the bottom, as WebGL does.
        const left = Math.max(0, Math.round((r.left - box.left) * scale))
        const bottom = Math.max(0, Math.round((box.bottom - r.bottom) * scale))
        const wide = Math.min(width - left, Math.round(r.width * scale))
        const high = Math.min(height - bottom, Math.round(r.height * scale))
        if (wide < 8 || high < 8) return
        if (wide > room[0] || high > room[1]) {
          room = [Math.max(wide, room[0]), Math.max(high, room[1])]
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, room[0], room[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
          for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value)
        }
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, left, bottom, wide, high)
        const round = Math.min(parseFloat(getComputedStyle(glass).borderTopLeftRadius) * scale || 0, Math.min(wide, high) / 2)
        gl.uniform4f(uniforms.place, left, bottom, wide, high)
        gl.uniform2f(uniforms.room, room[0], room[1])
        gl.uniform1f(uniforms.corner, round)
        gl.uniform1f(uniforms.rim, Math.min(RIM * scale, Math.min(wide, high) * 0.42))
        gl.uniform1f(uniforms.pull, PULL * scale)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      })
      gl.bindVertexArray(null)
      if (performance.now() < movesUntil) redraw()
    },
  }
}
