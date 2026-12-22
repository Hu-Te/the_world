import type { QualityTier } from '~/types/spatial'

export const PERFORMANCE_BUDGET = {
  maxWebglContexts: 1,
  dprDesktop: 1.5,
  dprMobile: 1.25,
  shadows: false,
  idleFps: 30,
  idleAfterMs: 1500,
  maxDelta: 0.05,
  particles: {
    1: { width: 128, height: 64, count: 8192 },
    2: { width: 256, height: 128, count: 32768 },
    3: { width: 400, height: 200, count: 80000 },
  },
} as const

export function particleGrid(tier: QualityTier): { width: number; height: number; count: number } {
  return PERFORMANCE_BUDGET.particles[tier]
}

export function resolveDpr(mobile: boolean): number {
  const cap = mobile ? PERFORMANCE_BUDGET.dprMobile : PERFORMANCE_BUDGET.dprDesktop
  if (typeof window === 'undefined') return 1
  return Math.min(window.devicePixelRatio || 1, cap)
}
