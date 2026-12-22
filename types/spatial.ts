export type GraphicsBackend = 'webgpu' | 'webgl2'
export type QualityTier = 1 | 2 | 3

export interface SpatialHudSnapshot {
  fps: number
  backend: GraphicsBackend
  tier: QualityTier
  particleCount: number
  gpuLabel: string
  focalLength: number
  azimuth: number
  elevation: number
  focusedId: string | null
  wireframe: boolean
  themePrimary: string
  ready: boolean
  arrival: number
}

export interface SpatialController {
  focusProject: (id: string) => Promise<void>
  present: (id: string) => void
  exitFocus: () => Promise<void>
  setWireframe: (enabled: boolean) => void
  armTransition: (projectId: string) => void
  releaseTransition: (projectId: string) => void
  dispose: () => void
}
