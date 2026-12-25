import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Navigation } from './src/nav.js'
import {
  allGates,
  cacheSite,
  cinemaWalls,
  doorCost,
  doors,
  filmCount,
  forgeSite,
  inArc,
  lobbyGates,
  newCinemaRun,
  portals,
  strikeWindow,
  trapLive,
  useCinema,
  validCinemaRun,
  windows,
  windowSills,
} from './src/cinema-run.js'

const cinema = newCinemaRun()
assert.ok(validCinemaRun(cinema))
for (const invalid of [
  { powered: true },
  { boards: [0] },
  { boards: [1, 2, 3, 4] },
  { films: 8 },
  { west: 1 },
  { west: true, powered: true, trap: -1 },
  { warp: 1 },
])
  assert.equal(validCinemaRun({ ...cinema, ...invalid }), false)

let refills = 0
const player = {
  cinema,
  points: doorCost - 1,
  perks: new Set(),
  p: new Vector3(),
  invincible: 0,
  restock() {
    refills++
  },
}
const use = (id, index) => useCinema(player, { id, index })
assert.equal(use('west'), 'fail')
assert.equal(player.points, doorCost - 1)
cinema.boards[0]--
assert.equal(use('window', 0), 'rack')
assert.equal(use('window', 0), 'fail')
assert.equal(player.points, doorCost + 9)
assert.equal(use('west'), 'gate')
assert.equal(player.points, 9)
assert.ok(cinema.west && !cinema.east && !cinema.powered)

player.points = 6000
for (const id of ['west', 'trap', 'quick', 'warp']) assert.equal(use(id, 0), 'fail')
assert.equal(use('generator'), 'generator')
assert.ok(cinema.powered)
assert.equal(player.points, 6000)
assert.equal(use('trap'), 'trap')
assert.ok(trapLive(cinema))
assert.ok(inArc({ x: 0, z: 3 }))
assert.ok(!inArc({ x: -9, z: 3 }))
cinema.trap -= 10
assert.ok(!trapLive(cinema))
assert.equal(use('trap'), 'fail')
assert.equal(use('warp', 0), 'warp')
assert.deepEqual([player.p.x, player.p.z], portals[1])
assert.equal(use('warp', 1), 'fail')
cinema.warp = 0
assert.equal(use('warp', 1), 'warp')
assert.deepEqual([player.p.x, player.p.z], portals[0])
for (const id of ['quick', 'revive']) {
  assert.equal(use(id), 'choose')
  assert.ok(player.perks.has(id))
  assert.equal(use(id), 'fail')
}
assert.equal(player.points, 1000)
assert.equal(use('reel', 2), 'reel')
assert.equal(use('reel', 0), 'reel')
assert.equal(filmCount(cinema), 2)
assert.equal(use('reel', 1), 'premiere')
assert.equal(use('reel', 1), 'fail')
assert.equal(refills, 1)
assert.equal(player.points, 2500)
assert.ok(validCinemaRun(JSON.parse(JSON.stringify(cinema))))

// The player can get into repair range but cannot enter the recess.
const foyer = new Navigation(windowSills)
for (const [index, [x, z]] of windows.entries()) {
  const pos = z < 10 ? { x: x * 0.8, z } : { x, z: z * 0.8 }
  foyer.move(pos, x - pos.x, z - pos.z, 0.34)
  const gap = Math.hypot(pos.x - x, pos.z - z)
  assert.ok(gap > 0.8 && gap < 2.35)
  for (const fps of [15, 30, 60, 144]) {
    const s = newCinemaRun()
    const enemy = { window: index, breach: 0 }
    let hits = 0
    for (let frame = 0; frame < 4 * fps; frame++) {
      if (strikeWindow(s, enemy, 1 / fps)) hits++
      if (frame < 0.4 * fps) assert.equal(hits, 0)
    }
    assert.equal(hits, 3)
    assert.equal(s.boards[index], 0)
  }
}

// Follow real steering around both kiosks, the seats and the two weapon stations.
const solids = [
  ...cinemaWalls,
  { x: cacheSite[0], z: cacheSite[1], w: 1.85, d: 0.95, h: 0.96 },
  { x: forgeSite[0], z: forgeSite[1], w: 2, d: 1.35, h: 2.45 },
]
const spawn = { x: 0, z: 10.7 }
for (const west of [false, true])
  for (const east of [false, true]) {
    const open = west || east
    for (const powered of open ? [false, true] : [false]) {
      const state = { west, east, powered }
      const nav = new Navigation([...solids, ...doors.filter(door => !state[door.id])])
      assert.equal(nav.clear(spawn, { x: 0, z: -12 }, 0.32), powered)
      const gates = open ? [...allGates, [0, -12], ...portals] : lobbyGates
      for (const [x, z] of gates) {
        const enemy = { x, z }
        assert.ok(nav.clear(enemy, enemy, 0.37), 'Blocked cinema gate at ' + [x, z])
        const distance = () => Math.hypot(enemy.x - spawn.x, enemy.z - spawn.z)
        for (let i = 0; i < 1600 && distance() > 0.5; i++) {
          const dir = nav.steer(enemy, spawn)
          nav.move(enemy, dir.x * 0.05, dir.z * 0.05, 0.32)
        }
        assert.ok(distance() <= 0.5, 'Unreachable cinema spawn from ' + [x, z] + JSON.stringify(state))
      }
    }
  }
