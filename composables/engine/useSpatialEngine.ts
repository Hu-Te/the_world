import { nextTick, onUnmounted, ref } from 'vue'
import { destroyLanguageSession, executeUtterance, languageAvailability, type LanguageAvailability } from '~/ai/useSpatialCommander'
import { COPY } from '~/data/copy'
import type { SpatialController, SpatialHudSnapshot } from '~/types/spatial'
import { mountSpatialEngine } from '~/utils/web3d/SpatialEngineManager'

const EMPTY_HUD: SpatialHudSnapshot = {
  fps: 0,
  backend: 'webgl2',
  tier: 1,
  particleCount: 0,
  gpuLabel: '',
  focalLength: 0,
  azimuth: 0,
  elevation: 0,
  focusedId: null,
  wireframe: false,
  themePrimary: '#F4F6FA',
  ready: false,
  arrival: 0,
}

export function useSpatialEngine() {
  const hud = ref<SpatialHudSnapshot>({ ...EMPTY_HUD })
  const immersiveId = ref<string | null>(null)
  const message = ref<string>(COPY.boot)
  const aiMode = ref<LanguageAvailability>('fallback')
  let controller: SpatialController | null = null
  let starting = false

  async function attach(stage: HTMLElement, canvas: HTMLCanvasElement, cssRoot: HTMLElement): Promise<void> {
    if (starting || controller) return
    starting = true
    aiMode.value = await languageAvailability()
    message.value = aiMode.value === 'ready' ? COPY.aiReady : COPY.aiFallback
    controller = await mountSpatialEngine({
      stage,
      canvas,
      cssRoot,
      onHud: (snapshot) => {
        hud.value = snapshot
      },
      onOpen: (id) => {
        void open(id)
      },
    })
  }

  async function open(id: string): Promise<void> {
    if (!controller || immersiveId.value === id) return
    await controller.focusProject(id)
    controller.armTransition(id)
    await runViewTransition(async () => {
      immersiveId.value = id
      controller?.releaseTransition(id)
      await nextTick()
    })
  }

  async function close(): Promise<void> {
    const id = immersiveId.value
    if (!controller || !id) return
    void controller.exitFocus()
    await runViewTransition(async () => {
      immersiveId.value = null
      controller?.armTransition(id)
      await nextTick()
    })
    controller.releaseTransition(id)
  }

  async function ask(utterance: string): Promise<void> {
    if (!controller) return
    message.value = await executeUtterance(utterance, {
      focusedId: () => hud.value.focusedId,
      wireframe: () => hud.value.wireframe,
      focus: async (id) => {
        controller?.present(id)
      },
      setWireframe: (enabled) => {
        controller?.setWireframe(enabled)
      },
    })
  }

  function aim(id: string): void {
    controller?.present(id)
  }

  function present(id: string): void {
    controller?.present(id)
  }

  function toggleWire(): void {
    controller?.setWireframe(!hud.value.wireframe)
  }

  onUnmounted(() => {
    controller?.dispose()
    controller = null
    destroyLanguageSession()
  })

  return { hud, immersiveId, message, aiMode, attach, open, aim, present, close, ask, toggleWire }
}

async function runViewTransition(update: () => Promise<void>): Promise<void> {
  const documentWithTransition = document as Document & {
    startViewTransition?: (callback: () => Promise<void>) => { finished: Promise<void> }
  }
  if (!documentWithTransition.startViewTransition) {
    await update()
    return
  }
  await documentWithTransition.startViewTransition(update).finished
}
