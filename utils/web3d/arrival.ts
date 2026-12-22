import { Vector3 } from 'three'

export const ARRIVAL_SECONDS = 1.9
export const LOOK_LIFT = 0.15

const LOOK = new Vector3(0, LOOK_LIFT, 0)
const WORLD_UP = new Vector3(0, 1, 0)

export interface RigPose {
  yaw: number
  pitch: number
  radius: number
}

export interface StageSlot {
  x: number
  y: number
  z: number
  role: 'hero' | 'wing'
  scale: number
}

export function restPose(): RigPose {
  return { yaw: 0, pitch: 0.06, radius: 7.2 }
}

export function arrivalPose(t: number): RigPose {
  const launch = clamp01((clamp01(t) - 0.16) / 0.84)
  const ease = 1 - (1 - launch) ** 3
  const kick = Math.sin(launch * Math.PI)
  const rest = restPose()
  return {
    yaw: rest.yaw + (1 - ease) * -3.05,
    pitch: rest.pitch + (1 - ease) * 1.05,
    radius: rest.radius * ease + (1 - ease) * 0.28 + kick * 9.6,
  }
}

export function cameraPositionFromPose(pose: RigPose): Vector3 {
  const cosPitch = Math.cos(pose.pitch)
  return new Vector3(
    Math.sin(pose.yaw) * cosPitch * pose.radius,
    Math.sin(pose.pitch) * pose.radius + LOOK_LIFT,
    Math.cos(pose.yaw) * cosPitch * pose.radius,
  )
}

export function formAmount(t: number): number {
  const x = clamp01((t - 0.42) / 0.58)
  return x * x * (3 - 2 * x)
}

export function formKick(t: number): number {
  const formed = formAmount(t)
  return Math.sin(formed * Math.PI) * (1 - formed)
}

export function restVisibleWidth(fov: number, aspect: number): number {
  const cam = cameraPositionFromPose(restPose())
  const depth = cam.distanceTo(LOOK) * 0.63
  const vFov = (fov * Math.PI) / 180
  return 2 * depth * Math.tan(vFov / 2) * aspect
}

export function stageSlot(index: number, focus: number, count: number, fov: number, aspect: number): StageSlot {
  const cam = cameraPositionFromPose(restPose())
  const forward = LOOK.clone().sub(cam).normalize()
  const right = new Vector3().crossVectors(forward, WORLD_UP).normalize()
  const up = new Vector3().crossVectors(right, forward).normalize()
  const depth = cam.distanceTo(LOOK) * 0.63
  const hero = cam.clone().addScaledVector(forward, depth)
  const vFov = (fov * Math.PI) / 180
  const visibleHeight = 2 * depth * Math.tan(vFov / 2)
  const visibleWidth = visibleHeight * aspect
  const delta = (index - focus + count) % count
  if (delta === 0) return { x: hero.x, y: hero.y, z: hero.z, role: 'hero', scale: 1 }
  const side = delta === 1 ? 1 : -1
  const pos = hero.clone()
    .addScaledVector(right, side * visibleWidth * 0.52)
    .addScaledVector(forward, visibleWidth * 0.36)
    .addScaledVector(up, -visibleHeight * 0.08)
  return { x: pos.x, y: pos.y, z: pos.z, role: 'wing', scale: 0.45 }
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}
