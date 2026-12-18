export const arenas = { alpine: 'پایگاه برفی', harbor: 'بندر طوفانی' }
export const fa = n => n.toLocaleString('fa-IR')
export function snapshot(game) {
  const { wave, points, maxHealth, kills, heads, power, gun, grenades, inventory, time } = game
  return {
    wave,
    points,
    maxHealth,
    kills,
    heads,
    power,
    gun,
    grenades,
    time,
    inventory: JSON.parse(JSON.stringify(inventory)),
  }
}
const slot = arena => 'whiteout-run-v1-' + arena
export function checkpoint(arena, data) {
  try {
    if (data === null) localStorage.removeItem(slot(arena))
    else localStorage.setItem(slot(arena), JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
export function readCheckpoint(arena) {
  try {
    const c = JSON.parse(localStorage.getItem(slot(arena)))
    const valid = n => Number.isSafeInteger(n) && n >= 0
    if (
      !c ||
      !valid(c.wave) ||
      c.wave < 2 ||
      c.wave > 100000 ||
      ![100, 150].includes(c.maxHealth) ||
      ![c.kills, c.points, c.heads, c.power, c.grenades].every(valid) ||
      c.power > 3 ||
      c.grenades > 4 ||
      !c.inventory.rifle ||
      !c.inventory.pistol ||
      !Object.hasOwn(c.inventory, c.gun)
    )
      return null
    for (const [key, a] of Object.entries(c.inventory)) {
      if (!['rifle', 'pistol', 'shotgun'].includes(key) || !valid(a.rounds) || !valid(a.stock)) return null
    }
    return c
  } catch {
    return null
  }
}
