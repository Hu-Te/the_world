import { createApp, type App, type Component } from 'vue'
import { Group, Mesh, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, Vector3 } from 'three'
import { CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js'
import FinancialTerminalDemo from '~/components/live-demos/FinancialTerminalDemo.vue'
import IndustrialTelemetryDemo from '~/components/live-demos/IndustrialTelemetryDemo.vue'
import SpatialConfiguratorDemo from '~/components/live-demos/SpatialConfiguratorDemo.vue'
import { COPY } from '~/data/copy'
import type { PortfolioProject } from '~/types/portfolio'
import type { GraphicsBackend } from '~/types/spatial'
import { createGlassSurface, type GlassSurface } from '~/shaders/liquidGlass'
import { formAmount, formKick, restVisibleWidth, stageSlot } from '~/utils/web3d/arrival'
import { SpringScalar, SpringVec3 } from '~/utils/web3d/spring'

const LIVE_DEMOS: Record<string, Component> = {
  twin: IndustrialTelemetryDemo,
  bullion: FinancialTerminalDemo,
  configurator: SpatialConfiguratorDemo,
}

const CARD_WIDTH = 900
const CARD_HEIGHT = 560
const CARD_SCALE = 0.002

export interface Gallery {
  setCurvature: (value: number) => void
  setWireframe: (enabled: boolean) => void
  setColor: (hex: string) => void
  hover: (raycaster: Raycaster, ripple: number) => void
  stage: (camera: PerspectiveCamera, activeId: string, dt: number, arrival: number) => Group | null
  anchorOf: (id: string) => Vector3 | null
  arm: (id: string) => void
  release: (id: string) => void
  dispose: () => void
}

export function createGallery(
  scene: Scene,
  projects: readonly PortfolioProject[],
  backend: GraphicsBackend,
  onSelect: (id: string) => void,
  onPromote: (id: string) => void,
): Gallery {
  const geometry = new PlaneGeometry(CARD_WIDTH * CARD_SCALE, CARD_HEIGHT * CARD_SCALE, 32, 8)
  const panels = projects.map((project) => buildPanel(scene, geometry, project, backend, onSelect, onPromote))
  const motions = panels.map(() => new SpringVec3(0, 0, 0, 22, 11))
  const scales = panels.map(() => new SpringScalar(0.0001, 22, 11))

  return {
    setCurvature: (value) => {
      for (const panel of panels) panel.glass.setCurvature(value)
    },
    setWireframe: (enabled) => {
      for (const panel of panels) panel.glass.setWireframe(enabled)
    },
    setColor: (hex) => {
      for (const panel of panels) panel.glass.setColor(hex)
    },
    stage: (camera, activeId, dt, arrival) => {
      const focus = Math.max(
        0,
        panels.findIndex((panel) => panel.id === activeId),
      )
      const cardWidth = CARD_WIDTH * CARD_SCALE
      const heroScale = (restVisibleWidth(camera.fov, camera.aspect) * 0.45) / cardWidth
      const formed = formAmount(arrival)
      const kick = formKick(arrival)
      const placed = formed + kick * 0.28
      let hero: Group | null = null
      panels.forEach((panel, index) => {
        const slot = stageSlot(index, focus, panels.length, camera.fov, camera.aspect)
        const motion = motions[index]
        const scale = scales[index]
        if (!motion || !scale) return
        const spread = arrival < 1 ? placed : 1
        motion.setTarget(slot.x * spread, slot.y * spread, slot.z * spread)
        if (arrival < 1) {
          motion.value.x = slot.x * placed
          motion.value.y = slot.y * placed
          motion.value.z = slot.z * placed
          motion.velocity.x = 0
          motion.velocity.y = 0
          motion.velocity.z = 0
          scale.value = Math.max(heroScale * slot.scale * formed, 0.0001)
          scale.velocity = 0
        } else {
          motion.step(dt)
          scale.target = heroScale * slot.scale
          scale.step(dt)
        }
        panel.group.position.set(motion.value.x, motion.value.y, motion.value.z)
        panel.group.scale.setScalar(Math.max(scale.value, 0.0001))
        panel.group.lookAt(camera.position)
        if (slot.role === 'hero') panel.group.rotateX(-0.045)
        const fade = Math.min(1, Math.max(0, (arrival - 0.48) / 0.34))
        panel.card.style.opacity = String((slot.role === 'hero' ? 1 : 0.45) * fade)
        panel.card.style.pointerEvents = fade > 0.92 ? 'auto' : 'none'
        panel.card.dataset.role = slot.role
        panel.anchor.copy(panel.group.position)
        if (slot.role === 'hero') hero = panel.group
      })
      return hero
    },
    hover: (raycaster, ripple) => {
      const hits = raycaster.intersectObjects(panels.map((panel) => panel.mesh))
      const hit = hits[0]
      for (const panel of panels) {
        const uv = hit && hit.object === panel.mesh ? hit.uv : null
        panel.glass.setHover(uv?.x ?? 0.5, uv?.y ?? 0.5, uv ? ripple : 0)
      }
    },
    anchorOf: (id) => panels.find((panel) => panel.id === id)?.anchor ?? null,
    arm: (id) => {
      for (const panel of panels) {
        panel.card.style.viewTransitionName = panel.id === id ? 'project-focus' : ''
      }
    },
    release: (id) => {
      const panel = panels.find((item) => item.id === id)
      if (panel) panel.card.style.viewTransitionName = ''
    },
    dispose: () => {
      geometry.dispose()
      for (const panel of panels) {
        panel.glass.dispose()
        panel.app?.unmount()
        panel.card.remove()
        scene.remove(panel.group)
      }
    },
  }
}

interface PanelRecord {
  id: string
  group: Group
  mesh: Mesh
  glass: GlassSurface
  card: HTMLElement
  anchor: Vector3
  app: App | null
}

function buildPanel(
  scene: Scene,
  geometry: PlaneGeometry,
  project: PortfolioProject,
  backend: GraphicsBackend,
  onSelect: (id: string) => void,
  onPromote: (id: string) => void,
): PanelRecord {
  const anchor = new Vector3()
  const group = new Group()

  const glass = createGlassSurface(backend, project.themePrimary)
  const mesh = new Mesh(geometry, glass.material)
  mesh.name = project.id
  group.add(mesh)

  const card = document.createElement('article')
  card.className = 'sp-card'
  card.dataset.projectId = project.id
  card.style.setProperty('--accent', project.themePrimary)
  card.style.opacity = '0'
  card.style.pointerEvents = 'none'
  card.innerHTML = `
    <p class="sp-card__kicker"></p>
    <h2 class="sp-card__title"></h2>
    <div class="sp-live"></div>
    <button type="button" class="sp-enter"></button>
  `
  const kicker = card.querySelector('.sp-card__kicker')
  const title = card.querySelector('.sp-card__title')
  const enter = card.querySelector('.sp-enter')
  if (kicker) kicker.textContent = `${project.kicker}  ${project.year}`
  if (title) title.textContent = project.title
  if (enter) enter.textContent = COPY.immerse
  enter?.addEventListener('click', (event) => {
    event.stopPropagation()
    onSelect(project.id)
  })
  card.addEventListener('click', () => {
    if (card.dataset.role !== 'hero') onPromote(project.id)
  })
  card.addEventListener('wheel', (event) => {
    if (event.target instanceof Element && event.target.closest('.sp-live')) event.stopPropagation()
  })
  const host = card.querySelector('.sp-live')
  const demo = LIVE_DEMOS[project.id]
  const app = host instanceof HTMLElement && demo ? createApp(demo, { accent: project.themePrimary }) : null
  app?.mount(host as HTMLElement)

  const cssObject = new CSS3DObject(card)
  cssObject.scale.set(CARD_SCALE, CARD_SCALE, CARD_SCALE)
  cssObject.position.z = 0.02
  group.add(cssObject)
  scene.add(group)

  return { id: project.id, group, mesh, glass, card, anchor, app }
}
