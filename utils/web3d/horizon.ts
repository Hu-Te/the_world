/// <reference types="@webgpu/types" />
import { glsl, wgsl } from '~/shaders/horizon'

async function gpu(canvas: HTMLCanvasElement) {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })
  if (!adapter) return
  const device = await adapter.requestDevice()
  try {
    const format = navigator.gpu.getPreferredCanvasFormat()
    const module = device.createShaderModule({ code: wgsl })
    const pipeline = await device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: { module, entryPoint: 'vertex' },
      fragment: { module, entryPoint: 'fragment', targets: [{ format }] },
    })
    const buffer = device.createBuffer({ size: 80, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer } }],
    })
    const context = canvas.getContext('webgpu')
    if (!context) throw Error('WebGPU canvas unavailable')
    context.configure({ device, format })
    return {
      draw(data: Float32Array<ArrayBuffer>) {
        device.queue.writeBuffer(buffer, 0, data)
        const encoder = device.createCommandEncoder()
        const pass = encoder.beginRenderPass({
          colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' }],
        })
        pass.setPipeline(pipeline)
        pass.setBindGroup(0, group)
        pass.draw(3)
        pass.end()
        device.queue.submit([encoder.finish()])
      },
      dispose() {
        context.unconfigure()
        device.destroy()
      },
    }
  } catch (error) {
    device.destroy()
    throw error
  }
}

function webgl(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false })
  if (!gl) return
  const program = gl.createProgram()!
  function attach(type: number, source: string) {
    const shader = gl!.createShader(type)!
    gl!.shaderSource(shader, source)
    gl!.compileShader(shader)
    if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS))
      throw Error(gl!.getShaderInfoLog(shader) || 'Shader failed')
    gl!.attachShader(program, shader)
    gl!.deleteShader(shader)
  }
  attach(
    gl.VERTEX_SHADER,
    `#version 300 es
 void main(){gl_Position=vec4(float(gl_VertexID&1)*4.-1.,float(gl_VertexID>>1)*4.-1.,0.,1.);}`,
  )
  attach(gl.FRAGMENT_SHADER, glsl)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program) || 'Link failed')
  gl.useProgram(program)
  const frame = gl.getUniformLocation(program, 'uFrame')
  const pointer = gl.getUniformLocation(program, 'uPointer')
  const scenes = gl.getUniformLocation(program, 'uScenes')
  const flight = gl.getUniformLocation(program, 'uFlight')
  const motion = gl.getUniformLocation(program, 'uMotion')
  return {
    draw(data: Float32Array<ArrayBuffer>) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform4fv(frame, data, 0, 4)
      gl.uniform4fv(motion, data, 4, 4)
      gl.uniform4fv(flight, data, 8, 4)
      gl.uniform4fv(pointer, data, 12, 4)
      gl.uniform4fv(scenes, data, 16, 4)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      gl.deleteProgram(program)
    },
  }
}

export interface Controls {
  x: number
  y: number
  zoom: number
  index: number
  scenes: number[]
  project: number
  slide: number
  paused: boolean
  focus: boolean
  choice: number
  level: number
  rotation: number
  pitch: number
  u: number
  v: number
  atlas: import('./atlas').Atlas
  prices: number[][]
  event: number
  previews: Array<import('./previewModel').PreviewSpec | null>
}

export async function renderHorizon(
  canvas: HTMLCanvasElement,
  foreground: HTMLCanvasElement,
  control: Controls,
  signal: AbortSignal,
  ready: () => void,
) {
  const orbitPromise = import('./orbits').then((m) => m.createOrbits(foreground)).catch(console.warn)
  const native = await gpu(canvas).catch(console.warn)
  const orbits = await orbitPromise
  if (signal.aborted) {
    native?.dispose()
    orbits?.dispose()
    return
  }
  const renderer = native || webgl(canvas)
  canvas.dataset.renderer = native ? 'WebGPU' : renderer ? 'WebGL2' : 'CSS'
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const data = new Float32Array(20)
  let project = control.project,
    shift = 0
  let last = 0,
    count = 0,
    total = 0,
    quality = 1,
    raf = 0
  let elapsed = 0,
    transition = -5,
    travel = 0,
    lastEvent = 0,
    lastState = '',
    rotation = 0,
    pitch = 0
  let detail = control.focus
  let active = control.index,
    focus = Number(control.focus),
    startFocus = focus,
    startMode = active,
    started = false
  data[3] = active
  const smooth = (n: number) => {
    const v = Math.min(1, Math.max(0, n))
    return v * v * (3 - 2 * v)
  }
  function tick(now: number) {
    raf = requestAnimationFrame(tick)
    if (document.hidden || control.paused) {
      last = 0
      return
    }
    const dt = last ? Math.min(80, now - last) : 16
    last = now
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    total += dt
    if (++count === 45) {
      const ms = total / count
      if (ms > 23) quality = Math.max(0.48, quality * 0.84)
      if (ms < 17.6) quality = Math.min(1, quality * 1.08)
      total = count = 0
    }
    const state = reduced.matches
      ? [
          w,
          h,
          foreground.dataset.harbour,
          control.atlas.revision,
          control.project,
          control.focus,
          control.event,
          control.level,
          control.x,
          control.y,
          control.zoom,
          control.rotation,
          control.pitch,
        ].join(',')
      : ''
    if (reduced.matches && lastState === state) return
    if (control.project !== project || control.focus !== detail) {
      shift = !detail && !reduced.matches ? control.slide : 0
      project = control.project
      detail = control.focus
      transition = !detail && focus === 0 ? -5 : elapsed
      startFocus = focus
      startMode = data[3]
    }
    lastState = state
    elapsed += dt * 0.001
    const progress = reduced.matches ? 1 : Math.min(1, (elapsed - transition) / 1.15)
    const intro = reduced.matches ? 0 : 1 - smooth((elapsed - 0.15) / 1.7)
    const warp = Math.max(intro, Math.sin(progress * Math.PI) ** 3)
    const blend = smooth((progress - 0.24) / 0.52)
    focus = startFocus + (Number(control.focus) - startFocus) * blend
    if (progress >= 0.5) active = control.index
    if (control.event !== lastEvent) {
      data[10] = reduced.matches ? 0 : 1
      lastEvent = control.event
    }
    data[10] = Math.max(0, data[10] - dt * 0.00135)
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(3600000 / (w * h))) * quality
    const width = Math.round(w * scale),
      height = Math.round(h * scale)
    const lerp = reduced.matches ? 1 : 1 - Math.exp(-dt * 0.008)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    data[0] = width
    data[1] = height
    if (!reduced.matches) {
      data[2] += dt * 0.001 * (1 + warp * 3 + control.zoom * 1.5)
      travel += dt * 0.001 * (0.18 + warp * 25 + control.zoom * 2)
    }
    data[3] = startMode + (control.index - startMode) * blend
    data[4] += (control.x - data[4]) * lerp
    data[5] += (control.y - data[5]) * lerp
    data[6] += (control.zoom - data[6]) * lerp
    data[7] = w / h < 0.92 ? 1 : 0
    if (shift !== 0) {
      shift *= Math.exp(-dt * 0.011)
      if (Math.abs(shift) < 0.001) shift = 0
      canvas.parentElement?.style.setProperty('--shift', String(shift))
    } else if (data[15] !== 0) canvas.parentElement?.style.setProperty('--shift', '0')
    data[15] = shift
    data.set(control.scenes, 16)
    data[8] = warp
    data[9] = focus
    data[11] = travel
    if (control.u >= 0) {
      data[12] = control.u
      data[13] = control.v
    }
    data[14] += ((control.u >= 0 && !reduced.matches ? 1 : 0) - data[14]) * lerp
    rotation += (control.rotation - rotation) * lerp
    pitch += (control.pitch - pitch) * lerp
    renderer?.draw(data)
    orbits?.draw(
      {
        u: data[12],
        v: data[13],
        force: data[14],
        time: data[2],
        mode: data[3],
        index: active,
        generic: control.scenes[1] >= 3,
        x: data[4],
        y: data[5],
        zoom: data[6],
        pulse: data[10],
        warp,
        focus,
        travel,
        rotation,
        pitch,
        previews: control.previews,
        choice: control.choice,
        level: control.level,
        atlas: control.atlas,
        prices: control.prices,
      },
      w,
      h,
      quality,
    )
    if (!started) {
      started = true
      ready()
    }
  }
  raf = requestAnimationFrame(tick)
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(raf)
      renderer?.dispose()
      orbits?.dispose()
    },
    { once: true },
  )
}
