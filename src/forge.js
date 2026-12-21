import { weaponStats } from './arsenal.js'

export const forgeCost = 5000
export const forgeDuration = 2.4

// While the feed rollers are running, switching or trading the held gun
// is locked. Movement and the knife stay available.
export function startForge(player) {
  if (player.forgeTime || player.swapping || player.melee || player.throwTime) return 'busy'
  if (player.inventory[player.gun].forged) return 'upgraded'
  if (player.points < forgeCost) return 'poor'
  player.points -= forgeCost
  player.forgeTime = forgeDuration
  player.reload = player.inspect = player.ads = 0
  return 'started'
}

export function advanceForge(player, dt) {
  if (!player.forgeTime) return false
  player.forgeTime = Math.max(0, player.forgeTime - dt)
  if (player.forgeTime) return false

  const entry = player.inventory[player.gun]
  entry.forged = true
  const stats = weaponStats(player.gun, entry)
  entry.rounds = stats.mag
  entry.stock = stats.reserve
  return true
}
