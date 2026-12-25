import { guns, weaponStats } from './arsenal.js'
import { forgeDuration } from './forge.js'
import { validCinemaRun } from './cinema-run.js'
import { validOffer } from './mystery.js'

// Between-wave rewards persist for a single run. On disk we only store data,
// never renderer objects, input state or the live enemy simulation.
export const arenas = { alpine: 'پایگاه برفی', harbor: 'بندر طوفانی', cinema: 'سینما شفق' }
export const perks = {
  surge: ['صاعقه', 'هر چهارمین اصابت، به دو زامبی نزدیک هم آسیب می‌زند.', 'volt', '#79ddff'],
  drain: ['خون تازه', 'هر کشتار ۶ واحد از جانت را برمی‌گرداند.', 'drop', '#ff745f'],
  quick: ['دست سریع', 'زمان تعویض خشاب و سلاح ۳۵٪ کمتر می‌شود.', 'fast', '#fdd682'],
  armor: ['زره سبک', 'هر ضربه ۲۵٪ آسیب کمتری می‌زند.', 'shield', '#94bdff'],
  marksman: ['تیر دقیق', 'با هر هدشاتِ مرگبار، دو فشنگ به خشاب برمی‌گردد.', 'aim', '#b9f1a4'],
  stride: ['گام بلند', 'سرعت حرکت ۱۸٪ و ارتفاع پرش ۲۵٪ بیشتر می‌شود.', 'shoe', '#ffce78'],
  frost: ['سرمازدگی', 'اصابت گلوله، زامبی‌های عادی را دو ثانیه کند می‌کند.', 'ice', '#88eff5'],
  revive: ['فرصت دوم', 'یک بار پس از ضربهٔ مرگبار، با جان کامل برمی‌گردی.', 'heart', '#ff8972'],
  impact: ['موج انفجار', 'شعاع و قدرت انفجار نارنجک‌ها ۳۰٪ بیشتر می‌شود.', 'frag', '#fea574'],
}
export const fa = n => n.toLocaleString('fa-IR')
export function choices(owned, wave) {
  const pool = Object.keys(perks).filter(key => !owned.has(key))
  if (wave === 1) return pool.slice(0, 3)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, 3)
}
export function snapshot(game) {
  const { wave, points, maxHealth, kills, heads, power, gun, grenades, inventory, usedRevive, time, rescue } =
    game
  return {
    wave,
    points,
    maxHealth,
    kills,
    heads,
    power,
    gun,
    grenades,
    usedRevive,
    time,
    rescue,
    health: game.health,
    instant: game.instant,
    arcHits: game.arcHits % 4,
    inventory: JSON.parse(JSON.stringify(inventory)),
    ...(game.cinema && { cinema: { ...game.cinema, boards: [...game.cinema.boards] } }),
    ...(game.forgeTime && { forgeTime: game.forgeTime }),
    ...(game.box?.weapon && { box: { weapon: game.box.weapon, remaining: game.box.remaining } }),
    perks: [...game.perks],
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
      !Array.isArray(c.perks) ||
      !c.perks.every(p => Object.hasOwn(perks, p)) ||
      !c.inventory ||
      (arena === 'cinema' && !validCinemaRun(c.cinema)) ||
      Object.keys(c.inventory).length > 3 ||
      (c.box != null && !validOffer(c.box, c.inventory)) ||
      !Object.hasOwn(c.inventory, c.gun)
    )
      return null
    for (const [key, a] of Object.entries(c.inventory)) {
      if (!Object.hasOwn(guns, key) || !valid(a.rounds) || !valid(a.stock)) return null
      if (a.forged !== undefined && typeof a.forged !== 'boolean') return null
      const stats = weaponStats(key, a)
      if (a.rounds > stats.mag || a.stock > stats.reserve) return null
    }
    if (
      c.forgeTime !== undefined &&
      (!Number.isFinite(c.forgeTime) ||
        c.forgeTime <= 0 ||
        c.forgeTime > forgeDuration ||
        c.inventory[c.gun].forged)
    )
      return null
    return c
  } catch {
    return null
  }
}
