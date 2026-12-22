import { getGPUTier } from 'detect-gpu'
import gsap from 'gsap'
import {
  Clock,
  Color,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js'
import { WebGPURenderer } from 'three/webgpu'
import { PORTFOLIO } from '~/data/portfolio'
import { createComputeVault, type ComputeVault } from '~/shaders/computeVault'
import { createWebglParticles, createWebgpuParticles, type ParticleField } from '~/shaders/particleField'
import { createFoundry, type Foundry } from '~/utils/web3d/foundry'
import type { GraphicsBackend, QualityTier, SpatialController, SpatialHudSnapshot } from '~/types/spatial'
import { createGallery, type Gallery } from '~/utils/web3d/galleryPanels'
import { ARRIVAL_SECONDS, arrivalPose, cameraPositionFromPose, LOOK_LIFT, restPose } from '~/utils/web3d/arrival'
import { particleGrid, PERFORMANCE_BUDGET, resolveDpr } from '~/utils/web3d/performanceBudget'
import { createProceduralScore, type ProceduralScore } from '~/utils/web3d/proceduralScore'
import { SpringScalar, SpringVec3 } from '~/utils/web3d/spring'

type GpuRenderer = WebGLRenderer | WebGPURenderer

interface MountTarget {
  stage: HTMLElement
  canvas: HTMLCanvasElement
  cssRoot: HTMLElement
  onHud: (snapshot: SpatialHudSnapshot) => void
  onOpen: (id: string) => void
}

const THEME_FREQUENCY: Record<string, number> = {
  twin: 0.9,
  bullion: 0.42,
  configurator: 1.15,
}


export async function mountSpatialEngine(target: MountTarget): Promise<SpatialController> {
  const detected = await getGPUTier()
  const mobile = detected.isMobile === true || window.matchMedia('(pointer: coarse)').matches
  const wide = target.stage.clientWidth >= 1000
  const tier = mapTier(detected.tier, mobile, wide)
  const grid = particleGrid(tier)
  const dpr = resolveDpr(mobile)
  const gpuLabel = detected.gpu ?? detected.device ?? 'unknown'

  if ('gpu' in navigator) {
    try {
      return await startEngine(target, 'webgpu', tier, grid, dpr, gpuLabel, mobile)
    } catch (error) {
      console.warn('[spatial] WebGPU unavailable, falling back to WebGL2', error)
    }
  }
  return startEngine(target, 'webgl2', tier, grid, dpr, gpuLabel, mobile)
}

async function startEngine(
  target: MountTarget,
  backend: GraphicsBackend,
  tier: QualityTier,
  grid: { width: number; height: number; count: number },
  dpr: number,
  gpuLabel: string,
  mobile: boolean,
): Promise<SpatialController> {
  const engine = new SpatialEngine(target, backend, tier, grid, dpr, gpuLabel, mobile)
  try {
    await engine.init()
    return engine.controller()
  } catch (error) {
    engine.controller().dispose()
    throw error
  }
}

function mapTier(tier: number | undefined, mobile: boolean, wide: boolean): QualityTier {
  if (mobile && !wide) return (tier ?? 0) >= 2 ? 2 : 1
  if (wide || (tier ?? 0) >= 2) return 3
  return 2
}

class SpatialEngine {
  private readonly scene = new Scene()
  private readonly camera: PerspectiveCamera
  private readonly raycaster = new Raycaster()
  private readonly pointer = new Vector2()
  private readonly plane = new Plane()
  private readonly mouse = new Vector3()
  private readonly clock = new Clock()
  private renderer: GpuRenderer | null = null
  private readonly cssRenderer = new CSS3DRenderer()
  private particles: ParticleField | null = null
  private score: ProceduralScore | null = null
  private fieldPhase = 0
  private vault: ComputeVault | null = null
  private gallery: Gallery | null = null
  private foundry: Foundry | null = null
  private stageId = 'twin'
  private birth = 0
  private readonly yaw: SpringScalar
  private readonly pitch: SpringScalar
  private readonly radius: SpringScalar
  private readonly eye = new SpringVec3(0, 0.8, 7.2, 24, 9)
  private readonly look = new SpringVec3(0, 0.2, 0, 24, 9)
  private readonly curvature = new SpringScalar(1.2, 8, 5)
  private mode: 'orbit' | 'focus' = 'orbit'
  private focusedId: string | null = null
  private wireframe = false
  private pressed = false
  private dragging = false
  private lastX = 0
  private lastY = 0
  private lastPointerAt = performance.now()
  private visible = true
  private lastRender = 0
  private frame = 0
  private fps = 0
  private fpsStamp = performance.now()
  private hudStamp = 0
  private ripple = 0
  private readonly primary = new Color('#F4F6FA')
  private readonly secondary = new Color('#7CFFF2')
  private readonly primaryTarget = new Color('#F4F6FA')
  private readonly secondaryTarget = new Color('#7CFFF2')
  private frequency = 0.65
  private frequencyTarget = 0.65
  private pending: (() => void) | null = null
  private pendingStarted = 0
  private disposed = false
  private readonly onTick: () => void
  private readonly onVisibility: () => void
  private resizeObserver: ResizeObserver | null = null
  private intersectionObserver: IntersectionObserver | null = null

  constructor(
    private readonly target: MountTarget,
    private readonly backend: GraphicsBackend,
    private readonly tier: QualityTier,
    private readonly grid: { width: number; height: number; count: number },
    private readonly dpr: number,
    private readonly gpuLabel: string,
    private readonly mobile: boolean,
  ) {
    const aspect = Math.max(target.stage.clientWidth, 1) / Math.max(target.stage.clientHeight, 1)
    this.camera = new PerspectiveCamera(46, aspect, 0.1, 80)
    const opened = arrivalPose(0)
    const rest = restPose()
    this.yaw = new SpringScalar(opened.yaw, 7, 6)
    this.pitch = new SpringScalar(opened.pitch, 7, 6)
    this.radius = new SpringScalar(opened.radius, 7, 6)
    this.yaw.target = rest.yaw
    this.pitch.target = rest.pitch
    this.radius.target = rest.radius
    this.camera.position.copy(cameraPositionFromPose(opened))
    this.curvature.target = 0.12
    this.cssRenderer.domElement.className = 'sp-css'
    this.cssRenderer.domElement.style.pointerEvents = 'none'
    target.cssRoot.appendChild(this.cssRenderer.domElement)
    this.onTick = () => {
      this.frameStep()
    }
    this.onVisibility = () => {
      this.visible = !document.hidden
      if (document.hidden) this.score?.suspend()
    }
    target.stage.addEventListener('pointerdown', this.onPointerDown)
    target.stage.addEventListener('pointermove', this.onPointerMove)
    window.addEventListener('pointerup', this.onPointerUp)
    target.stage.addEventListener('wheel', this.onWheel, { passive: false })
    document.addEventListener('visibilitychange', this.onVisibility)
  }

  async init(): Promise<void> {
    this.renderer = await this.createRenderer()
    this.score = createProceduralScore()
    this.particles =
      this.backend === 'webgpu'
        ? createWebgpuParticles(this.grid.count)
        : createWebglParticles(this.renderer as WebGLRenderer, this.grid.width, this.grid.height, this.dpr)
    this.vault = createComputeVault(this.backend)
    this.scene.add(this.camera)
    this.camera.add(this.vault.object)
    this.scene.add(this.particles.object)
    this.foundry = createFoundry(this.backend)
    this.gallery = createGallery(
      this.scene,
      PORTFOLIO,
      this.backend,
      (id) => {
        this.target.onOpen(id)
      },
      (id) => {
        this.present(id)
      },
    )
    this.present(this.stageId)
    this.resize()
    this.resizeObserver = new ResizeObserver(() => {
      this.resize()
    })
    this.resizeObserver.observe(this.target.stage)
    this.intersectionObserver = new IntersectionObserver((entries) => {
      this.visible = entries.some((entry) => entry.isIntersecting) && !document.hidden
    })
    this.intersectionObserver.observe(this.target.canvas)
    gsap.ticker.add(this.onTick)
    this.publish(true)
  }

  controller(): SpatialController {
    return {
      focusProject: (id) => this.focusProject(id),
      present: (id) => {
        this.present(id)
      },
      exitFocus: () => this.exitFocus(),
      setWireframe: (enabled) => {
        this.wireframe = enabled
        this.gallery?.setWireframe(enabled)
        this.publish(true)
      },
      armTransition: (projectId) => {
        this.gallery?.arm(projectId)
      },
      releaseTransition: (projectId) => {
        this.gallery?.release(projectId)
      },
      dispose: () => {
        this.dispose()
      },
    }
  }

  private async createRenderer(): Promise<GpuRenderer> {
    if (this.backend === 'webgpu') {
      const renderer = new WebGPURenderer({
        canvas: this.target.canvas,
        antialias: this.tier === 3 && !this.mobile,
        alpha: true,
      })
      renderer.setClearColor(0x000000, 0)
      renderer.shadowMap.enabled = PERFORMANCE_BUDGET.shadows
      await renderer.init()
      return renderer
    }
    const renderer = new WebGLRenderer({
      canvas: this.target.canvas,
      antialias: this.tier > 1,
      alpha: true,
      powerPreference: 'high-performance',
    })
    renderer.setClearColor(0x000000, 0)
    renderer.shadowMap.enabled = PERFORMANCE_BUDGET.shadows
    return renderer
  }

  private focusProject(id: string): Promise<void> {
    const anchor = this.gallery?.anchorOf(id)
    if (!anchor) return Promise.resolve()
    this.focusedId = id
    this.mode = 'focus'
    const outward = anchor.clone().normalize()
    outward.y *= 0.25
    const goal = anchor.clone().add(outward.multiplyScalar(2.05))
    gsap.to(this.eye.target, { x: goal.x, y: goal.y, z: goal.z, duration: 0.7, ease: 'power3.out' })
    gsap.to(this.look.target, { x: anchor.x, y: anchor.y, z: anchor.z, duration: 0.7, ease: 'power3.out' })
    this.curvature.target = 0
    this.applyTheme(id)
    this.publish(true)
    return this.waitUntil(() => this.curvature.resting() && this.eye.resting())
  }

  private present(id: string): void {
    if (!PORTFOLIO.some((project) => project.id === id)) return
    this.stageId = id
    if (this.mode !== 'focus') this.focusedId = id
    this.applyTheme(id)
    this.publish(true)
  }

  private exitFocus(): Promise<void> {
    this.mode = 'orbit'
    this.focusedId = this.stageId
    this.curvature.target = 0.12
    this.applyTheme(this.stageId)
    this.publish(true)
    return Promise.resolve()
  }

  private applyTheme(id: string | null): void {
    const project = PORTFOLIO.find((item) => item.id === id)
    this.primaryTarget.set(project?.themePrimary ?? '#F4F6FA')
    this.secondaryTarget.set(project?.themeSecondary ?? '#7CFFF2')
    this.frequencyTarget = id ? (THEME_FREQUENCY[id] ?? 0.65) : 0.65
    const tint = project?.themePrimary ?? '#F4F6FA'
    this.gallery?.setColor(tint)
    this.foundry?.setColor(tint)
  }

  private frameStep(): void {
    if (this.disposed) return
    const now = performance.now()
    if (!this.visible || document.hidden) return
    const idle = now - this.lastPointerAt > PERFORMANCE_BUDGET.idleAfterMs && this.mode === 'orbit' && this.springsResting()
    if (idle && now - this.lastRender < 1000 / PERFORMANCE_BUDGET.idleFps) return
    this.lastRender = now

    const dt = Math.min(this.clock.getDelta(), PERFORMANCE_BUDGET.maxDelta)
    this.ripple += dt * 3.2
    this.stepCamera(dt)
    this.stepTheme(dt)
    this.gallery?.setCurvature(this.curvature.value)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    this.gallery?.hover(this.raycaster, this.ripple)
    const direction = this.camera.getWorldDirection(new Vector3())
    this.plane.setFromNormalAndCoplanarPoint(direction.negate(), new Vector3())
    const hit = this.raycaster.ray.intersectPlane(this.plane, this.mouse)
    this.particles?.setPointer(hit ? this.mouse.x : 0, hit ? this.mouse.y : 0, hit ? this.mouse.z : 0, this.pressed)
    this.particles?.setBirth(this.birth)
    this.particles?.setTheme(`#${this.primary.getHexString()}`, `#${this.secondary.getHexString()}`, this.frequency)
    this.vault?.setRadius(this.radius.value)
    this.vault?.setColor(`#${this.secondary.getHexString()}`)
    this.fieldPhase += dt * Math.max(this.frequency, 0.35) * 2.4
    this.score?.drive(0.18 + 0.7 * Math.abs(Math.sin(this.fieldPhase)) + (this.pressed ? 0.2 : 0), this.frequency)
    if (this.renderer && this.particles) {
      try {
        this.particles.step(this.renderer)
        const hero = this.gallery?.stage(this.camera, this.stageId, dt, this.birth) ?? null
        if (hero) {
          this.foundry?.attach(hero)
          this.particles?.setHero(hero.position.x, hero.position.y, hero.position.z)
        }
        this.renderer.render(this.scene, this.camera)
        this.cssRenderer.render(this.scene, this.camera)
      } catch (error) {
        console.error(error)
        return
      }
    }
    this.frame += 1
    if (now - this.fpsStamp > 500) {
      this.fps = Math.round((this.frame * 1000) / (now - this.fpsStamp))
      this.frame = 0
      this.fpsStamp = now
    }
    this.pending?.()
    if (this.birth < 1) this.publish(true)
    else if (now - this.hudStamp > 200) this.publish(false)
  }

  private stepCamera(dt: number): void {
    this.curvature.step(dt)
    if (this.mode === 'focus') {
      this.eye.step(dt)
      this.look.step(dt)
      this.camera.position.set(this.eye.value.x, this.eye.value.y, this.eye.value.z)
      this.camera.lookAt(this.look.value.x, this.look.value.y, this.look.value.z)
      return
    }
    if (this.birth < 1) {
      this.birth = Math.min(1, this.birth + dt / ARRIVAL_SECONDS)
      const pose = arrivalPose(this.birth)
      this.yaw.value = pose.yaw
      this.pitch.value = pose.pitch
      this.radius.value = pose.radius
      this.yaw.velocity = 0
      this.pitch.velocity = 0
      this.radius.velocity = 0
      this.applyOrbit()
      return
    }
    this.yaw.step(dt)
    this.pitch.step(dt)
    this.radius.step(dt)
    this.applyOrbit()
  }

  private applyOrbit(): void {
    const cosPitch = Math.cos(this.pitch.value)
    this.camera.position.set(
      Math.sin(this.yaw.value) * cosPitch * this.radius.value,
      Math.sin(this.pitch.value) * this.radius.value + LOOK_LIFT,
      Math.cos(this.yaw.value) * cosPitch * this.radius.value,
    )
    this.camera.lookAt(0, LOOK_LIFT, 0)
    this.eye.value.x = this.camera.position.x
    this.eye.value.y = this.camera.position.y
    this.eye.value.z = this.camera.position.z
  }

  private stepTheme(dt: number): void {
    const blend = 1 - Math.exp(-dt * 2.4)
    this.primary.lerp(this.primaryTarget, blend)
    this.secondary.lerp(this.secondaryTarget, blend)
    this.frequency += (this.frequencyTarget - this.frequency) * blend
  }

  private springsResting(): boolean {
    return this.yaw.resting() && this.pitch.resting() && this.radius.resting() && this.curvature.resting()
  }

  private publish(force: boolean): void {
    const now = performance.now()
    if (!force && now - this.hudStamp < 200) return
    this.hudStamp = now
    const sphericalYaw = Math.atan2(this.camera.position.x, this.camera.position.z)
    this.target.onHud({
      fps: this.fps,
      backend: this.backend,
      tier: this.tier,
      particleCount: this.grid.count,
      gpuLabel: this.gpuLabel,
      focalLength: Math.round(this.camera.getFocalLength()),
      azimuth: Math.round(THREE_RAD_TO_DEG(sphericalYaw)),
      elevation: Math.round(THREE_RAD_TO_DEG(Math.asin(this.camera.position.y / Math.max(this.camera.position.length(), 0.001)))),
      focusedId: this.focusedId,
      wireframe: this.wireframe,
      themePrimary: `#${this.primaryTarget.getHexString()}`,
      ready: true,
      arrival: this.birth,
    })
  }

  private resize(): void {
    const width = Math.max(this.target.stage.clientWidth, 1)
    const height = Math.max(this.target.stage.clientHeight, 1)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer?.setPixelRatio(this.dpr)
    this.renderer?.setSize(width, height, false)
    this.cssRenderer.setSize(width, height)
  }

  private waitUntil(ready: () => boolean): Promise<void> {
    this.pendingStarted = performance.now()
    return new Promise((resolve) => {
      this.pending = () => {
        if (!ready() && performance.now() - this.pendingStarted < 1800) return
        this.pending = null
        resolve()
      }
    })
  }

  private dispose(): void {
    if (this.disposed) return
    this.disposed = true
    gsap.ticker.remove(this.onTick)
    gsap.killTweensOf(this.eye.target)
    gsap.killTweensOf(this.look.target)
    this.resizeObserver?.disconnect()
    this.intersectionObserver?.disconnect()
    this.target.stage.removeEventListener('pointerdown', this.onPointerDown)
    this.target.stage.removeEventListener('pointermove', this.onPointerMove)
    window.removeEventListener('pointerup', this.onPointerUp)
    this.target.stage.removeEventListener('wheel', this.onWheel)
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.gallery?.dispose()
    this.foundry?.dispose()
    this.particles?.dispose()
    this.score?.dispose()
    this.vault?.dispose()
    this.renderer?.dispose()
    this.cssRenderer.domElement.remove()
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    this.score?.resume()
    if (isInterfaceTarget(event.target) || this.mode === 'focus') return
    this.birth = 1
    this.pressed = true
    this.dragging = false
    this.lastX = event.clientX
    this.lastY = event.clientY
    this.lastPointerAt = performance.now()
  }

  private readonly onPointerMove = (event: PointerEvent): void => {
    const rect = this.target.stage.getBoundingClientRect()
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    this.lastPointerAt = performance.now()
    if (!this.pressed || this.mode === 'focus' || isInterfaceTarget(event.target)) return
    const dx = event.clientX - this.lastX
    const dy = event.clientY - this.lastY
    if (Math.abs(dx) + Math.abs(dy) > 2) this.dragging = true
    this.yaw.target -= dx * 0.006
    this.pitch.target = clamp(this.pitch.target - dy * 0.004, -0.35, 1.15)
    this.lastX = event.clientX
    this.lastY = event.clientY
  }

  private readonly onPointerUp = (): void => {
    this.pressed = false
    this.dragging = false
  }

  private readonly onWheel = (event: WheelEvent): void => {
    if (this.mode === 'focus' || isInterfaceTarget(event.target)) return
    this.birth = 1
    event.preventDefault()
    this.radius.target = clamp(this.radius.target + event.deltaY * 0.004, 3.6, 16)
    this.lastPointerAt = performance.now()
  }

}

function isInterfaceTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest('button, a, input, textarea, .sp-hud, .sp-live, .cabin'))
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function THREE_RAD_TO_DEG(radians: number): number {
  return (radians * 180) / Math.PI
}
