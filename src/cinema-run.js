// Shared geometry for the scene, the radar, spawn selection and collision.
export const doors = [
  { id: 'west', x: -9, z: 3, w: 4, d: 0.5, h: 3.6 },
  { id: 'east', x: 9, z: 3, w: 4, d: 0.5, h: 3.6 },
  { id: 'powered', x: 0, z: 3, w: 6, d: 0.5, h: 3.6 },
]
export const windows = [
  [-18.1, 7.2],
  [18.1, 7.2],
  [-8, 18.1],
  [8, 18.1],
]
// Only the player is stopped by the recess. The horde climbs through the
// opening after the last plank falls, and shots can pass between planks.
export const windowSills = windows.map(([x, z]) =>
  z < 10 ? { x: Math.sign(x) * 18.3, z, w: 1.4, d: 2.7, h: 3 } : { x, z: 18.3, w: 2.7, d: 1.4, h: 3 }
)

// The attack pose reaches full extension a little over halfway into a swing.
export function strikeWindow(s, enemy, dt) {
  const previous = enemy.breach
  enemy.breach = (previous + dt / 0.85) % 1
  if (previous >= 0.56 || enemy.breach < 0.56 || !s.boards[enemy.window]) return false
  s.boards[enemy.window]--
  return true
}
export const portals = [
  [14, 14],
  [14, -13],
]
export const reels = [
  [3.4, 15],
  [-11.5, -3],
  [12, -6],
]
export const generator = [-14, -10.5]
export const lobbyGates = [...windows, [-17.8, 15.6], [17.8, 16.8], [-1, 18], [0, 4.3]]
export const allGates = [...lobbyGates, [-17.7, -16], [-18, -1], [18, -9], [18, 0], [-5, -15.9], [5, -15.9]]
export const fixtures = [
  { id: 'ammo', x: -3.6, z: 15, color: '#60f3fd', label: 'AMMO' },
  { id: 'shotgun', x: 11, z: 8.4, color: '#e5b2ff', label: 'H–8' },
  { id: 'health', x: -16.8, z: -4.8, color: '#5bffab', label: '+ MED +' },
  { id: 'power', x: 9.3, z: -15.9, color: '#ff9441', label: 'POWER' },
  { id: 'generator', x: generator[0], z: generator[1], color: '#ffe36a', label: 'MAINS' },
  { id: 'trap', x: 4.3, z: 4, color: '#ff5444', label: 'ARC' },
  { id: 'quick', x: -8, z: -15.9, color: '#ffc35e', label: 'QUICK' },
  { id: 'revive', x: 16, z: -1.5, color: '#73d7ff', label: 'REVIVE' },
  { id: 'rifle', x: -12.5, z: 17.8, color: '#ffa663', label: 'K–30' },
]
export const cacheSite = [-13, 9.5]
export const forgeSite = [0, -16]
export const cinemaWalls = [
  ...[-1, 1].flatMap(s => [
    { x: 15 * s, z: 3, w: 8, d: 0.5, h: 7.5 },
    { x: 5 * s, z: 3, w: 4, d: 0.5, h: 7.5 },
    { x: 6 * s, z: 10.2, w: 2, d: 2, h: 3.6 },
    ...[-2.4, -6].map(z => ({ x: s * 5.5, z, w: 6, d: 1, h: 1.15 })),
  ]),
  { x: 0, z: -18, w: 22, d: 2, h: 1 },
  ...fixtures.map(({ id, x, z }) => ({ x, z, w: 1.4, d: 1, h: id === 'trap' ? 1.24 : 1.85 })),
  ...reels.map(([x, z]) => ({ x, z, w: 0.76, d: 0.76, h: 1 })),
]
export const doorCost = 750
const trapDuration = 10
const trapCycle = 38
const warpCycle = 25

export function newCinemaRun() {
  return {
    west: false,
    east: false,
    powered: false,
    films: 0,
    boards: windows.map(() => 3),
    trap: 0,
    warp: 0,
  }
}

export function validCinemaRun(s) {
  const within = (n, max) => Number.isFinite(n) && n >= 0 && n <= max
  return (
    !!s &&
    doors.every(({ id }) => typeof s[id] === 'boolean') &&
    (!s.powered || s.west || s.east) &&
    (s.powered || (!s.trap && !s.warp)) &&
    Number.isInteger(s.films) &&
    within(s.films, 7) &&
    Array.isArray(s.boards) &&
    s.boards.length === windows.length &&
    s.boards.every(n => Number.isInteger(n) && within(n, 3)) &&
    within(s.trap, trapCycle) &&
    within(s.warp, warpCycle)
  )
}

export function filmCount(s) {
  return reels.reduce((n, _, i) => n + ((s.films >> i) & 1), 0)
}

export function trapLive(s) {
  return s.trap > trapCycle - trapDuration
}

export function inArc(pos) {
  return Math.abs(pos.x) < 3 && Math.abs(pos.z - 3) <= 0.85
}

export function activeStation(s, { id, index }) {
  if (!s) return true
  if (id === 'window') return s.boards[index] < 3
  if (id === 'reel') return !(s.films & (1 << index))
  if (id === 'west' || id === 'east' || id === 'powered') return !s[id]
  return true
}

export function cinemaOffer(s, station, perks) {
  if (!activeStation(s, station)) return null
  const { id, index } = station
  if (id === 'east' || id === 'west') return ['باز کردن ورودی ' + (id === 'west' ? 'غربی' : 'شرقی'), doorCost]
  if (id === 'powered') return ['در مرکزی · برق سالن قطع است']
  if (id === 'generator') {
    if (!s.west && !s.east) return ['اول ورودی سالن را باز کن']
    return s.powered ? ['برق وصل است'] : ['روشن کردن ژنراتور', 0]
  }
  if (id === 'window') return ['تعمیر پنجره · ۱۰+ امتیاز', 0]
  if (id === 'reel') return ['برداشتن حلقهٔ فیلم', 0]
  if (!s.powered) return ['ابتدا ژنراتور را روشن کن']
  const wait = t => ['در حال شارژ · ' + Math.ceil(t).toLocaleString('fa-IR') + ' ثانیه']
  if (id === 'trap') {
    if (trapLive(s)) return ['تلهٔ برقی فعال است']
    return s.trap ? wait(s.trap) : ['تلهٔ برقی دروازهٔ مرکزی', 1000]
  }
  if (id === 'warp') return s.warp ? wait(s.warp) : [index ? 'انتقال به لابی' : 'انتقال به پشت صحنه', 0]
  if (perks.has(id)) return ['توانایی دریافت شده']
  if (id === 'quick') return ['دست سریع · تعویض سریع‌تر', 1500]
  if (id === 'revive') return ['فرصت دوم · احیای خودکار', 2500]
  return null
}

// Apply the purchase and return a single cue. A missing price is a locked
// prompt, while price zero is a free action, e.g. a reel or generator.
export function useCinema(player, station) {
  const s = player.cinema
  const { id, index } = station
  const price = cinemaOffer(s, station, player.perks)?.[1]
  if (price === undefined || player.points < price) return 'fail'
  player.points -= price
  if (id === 'west' || id === 'east') {
    s[id] = true
    return 'gate'
  }
  if (id === 'generator') {
    s.powered = true
    return 'generator'
  }
  if (id === 'trap') s.trap = trapCycle
  if (id === 'warp') {
    s.warp = warpCycle
    const [x, z] = portals[1 - index]
    player.p.set(x, 0, z)
    player.yaw = Math.atan2(x, z)
    player.pitch = player.vy = 0
    player.invincible = Math.max(player.invincible, 1.5)
  }
  if (id === 'window') {
    s.boards[index]++
    player.points += 10
    return 'rack'
  }
  if (id === 'reel') {
    s.films |= 1 << index
    if (s.films === 7) {
      player.points += 1500
      player.restock()
      return 'premiere'
    }
  }
  if (id === 'quick' || id === 'revive') {
    player.perks.add(id)
    return 'choose'
  }
  return id
}
