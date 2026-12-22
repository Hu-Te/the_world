const REST_POS = 0.0008
const REST_VEL = 0.0008

export class SpringScalar {
  value: number
  velocity = 0
  target: number

  constructor(
    value: number,
    readonly stiffness = 36,
    readonly damping = 11,
  ) {
    this.value = value
    this.target = value
  }

  step(dt: number): void {
    const accel = -this.stiffness * (this.value - this.target) - this.damping * this.velocity
    this.velocity += accel * dt
    this.value += this.velocity * dt
  }

  resting(): boolean {
    return Math.abs(this.value - this.target) < REST_POS && Math.abs(this.velocity) < REST_VEL
  }
}

export class SpringVec3 {
  readonly value = { x: 0, y: 0, z: 0 }
  readonly velocity = { x: 0, y: 0, z: 0 }
  readonly target = { x: 0, y: 0, z: 0 }

  constructor(
    x: number,
    y: number,
    z: number,
    readonly stiffness = 28,
    readonly damping = 10,
  ) {
    this.value.x = x
    this.value.y = y
    this.value.z = z
    this.target.x = x
    this.target.y = y
    this.target.z = z
  }

  setTarget(x: number, y: number, z: number): void {
    this.target.x = x
    this.target.y = y
    this.target.z = z
  }

  step(dt: number): void {
    this.integrate('x', dt)
    this.integrate('y', dt)
    this.integrate('z', dt)
  }

  resting(): boolean {
    return (
      Math.abs(this.value.x - this.target.x) < REST_POS &&
      Math.abs(this.value.y - this.target.y) < REST_POS &&
      Math.abs(this.value.z - this.target.z) < REST_POS &&
      Math.abs(this.velocity.x) < REST_VEL &&
      Math.abs(this.velocity.y) < REST_VEL &&
      Math.abs(this.velocity.z) < REST_VEL
    )
  }

  private integrate(axis: 'x' | 'y' | 'z', dt: number): void {
    const accel = -this.stiffness * (this.value[axis] - this.target[axis]) - this.damping * this.velocity[axis]
    this.velocity[axis] += accel * dt
    this.value[axis] += this.velocity[axis] * dt
  }
}
