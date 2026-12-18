import assert from 'node:assert/strict'
import { choices, perks, snapshot } from './src/progression.js'

const owned = new Set()
assert.deepEqual(choices(owned, 1), ['surge', 'drain', 'quick'])
for (let wave = 1; owned.size < Object.keys(perks).length; wave += 2) {
  const options = choices(owned, wave)
  assert.equal(options.length, Math.min(3, Object.keys(perks).length - owned.size))
  assert.equal(new Set(options).size, options.length)
  assert.ok(options.every(key => Object.hasOwn(perks, key) && !owned.has(key)))
  owned.add(options[0])
}
assert.deepEqual(choices(owned, 19), [])

const game = {
  wave: 10,
  points: 4750,
  health: 126,
  maxHealth: 150,
  kills: 171,
  heads: 80,
  power: 1,
  gun: 'rifle',
  grenades: 3,
  usedRevive: true,
  time: 287.8,
  rescue: 0.45,
  instant: 9.6,
  arcHits: 11,
  inventory: { rifle: { rounds: 21, stock: 65 }, pistol: { rounds: 15, stock: 60 } },
  perks: new Set(['surge', 'revive', 'armor']),
}
const saved = snapshot(game)
game.inventory.rifle.rounds = 0
game.perks.clear()
assert.equal(saved.inventory.rifle.rounds, 21)
assert.equal(saved.arcHits, 3)
assert.equal(saved.instant, 9.6)
assert.equal(saved.health, 126)
assert.deepEqual(saved.perks, ['surge', 'revive', 'armor'])
assert.deepEqual(JSON.parse(JSON.stringify(saved)), saved)
export default saved
