// Preserve the fractional frame at the end of a fire interval. Idle time
// must never count as credit for the first shot of the next burst.
export function nextShotDelay(interval, previous, dt, held) {
  const overlap = held && previous > 0 ? Math.max(0, dt - previous) : 0
  return interval - Math.min(overlap, interval)
}

// Analytic solution for a critically damped spring with an impulse at t=0.
// The requested displacement peaks at 1 / frequency, independent of frame rate.
export class Recoil {
  constructor() {
    this.reset()
  }

  reset() {
    this.lift = this.liftSpeed = this.side = this.sideSpeed = 0
  }

  fire(strength, ads, shake, lateral) {
    const kick = strength * (1 - 0.42 * ads)
    this.liftSpeed += Math.E * 28 * kick
    if (shake) this.sideSpeed += Math.E * 23 * kick * lateral * 0.26
  }

  step(dt) {
    const vertical = this.liftSpeed + 28 * this.lift
    const horizontal = this.sideSpeed + 23 * this.side
    const upDecay = Math.exp(-28 * dt)
    const sideDecay = Math.exp(-23 * dt)
    this.lift = (this.lift + dt * vertical) * upDecay
    this.side = (this.side + dt * horizontal) * sideDecay
    this.liftSpeed = (this.liftSpeed - dt * 28 * vertical) * upDecay
    this.sideSpeed = (this.sideSpeed - dt * 23 * horizontal) * sideDecay
  }
}

// A different rotation on every shell, one central pellet and a broken ring
// around it. Each pellet still uses the normal cover and headshot tests.
export function pelletOffset(index, rotation, radius, rng = Math.random) {
  const angle = rotation + (index - 1 + (rng() - 0.5) * 0.8) * (Math.PI / 4)
  const distance = radius * (index ? Math.sqrt(0.14 + rng() * 0.86) : rng() * 0.17)
  return [Math.sin(angle) * distance, Math.cos(angle) * distance]
}
