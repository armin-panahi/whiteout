import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import './navigation.test.mjs'
import './gunplay.test.mjs'
import './mystery.test.mjs'
import './forge.test.mjs'
import './gamepad.test.mjs'
import harborSave from './progression.test.mjs'

const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 960, height: 540 } })
  const failures = []
  page.on('pageerror', err => failures.push(err.message))
  page.on('console', m => {
    if (m.type() === 'error') failures.push(m.text().slice(0, 200))
  })
  page.on('request', req => {
    if (/^https?:/.test(req.url())) failures.push(req.url())
  })
  await page.goto(new URL('./index.html', import.meta.url).href)
  assert.match(await page.title(), /WHITEOUT/)
  const brand = await page.evaluate(async () => {
    const logo = document.querySelector('h1 img')
    const icon = new Image()
    const touch = new Image()
    icon.src = document.querySelector('link[rel=icon]').href
    touch.src = document.querySelector('link[rel=apple-touch-icon]').href
    return Promise.all(
      [logo, icon, touch].map(async image => {
        await image.decode()
        return [image.src.startsWith('data:image/'), image.naturalWidth, image.naturalHeight]
      })
    )
  })
  assert.deepEqual(brand, [
    [true, 1520, 620],
    [true, 512, 512],
    [true, 180, 180],
  ])
  const expectText = async (id, txt) =>
    page.waitForFunction(([id, txt]) => document.getElementById(id).textContent === txt, [id, txt])
  await page.click('#front [data-panel=help]')
  await page.click('#back')
  await page.click('#front [data-panel=settings]')
  await page.selectOption('#finish', 'rose')
  await page.selectOption('#optic', 'scope')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('whiteout-v1')).optic), 'scope')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('whiteout-v1')).finish), 'rose')
  await page.selectOption('#quality', '0')
  await page.click('#back')
  await page.click('#start')
  await page.waitForSelector('#hud:visible')
  await expectText('name', 'P15')
  await expectText('grenades', '0')
  assert.equal(await page.isHidden('#fragIcon'), true)
  await page.keyboard.press('f')
  await page.waitForFunction(() => document.getElementById('cross').style.opacity === '0')
  await page.mouse.click(480, 270)
  await expectText('ammo', '14')
  await page.waitForFunction(() => document.getElementById('cross').style.opacity === '1')
  await page.keyboard.press('r')
  await page.waitForSelector('#reloadRing:visible')
  await expectText('reserve', '89')
  assert.equal(await page.isHidden('#reloadRing'), true)
  await expectText('ammo', '15')
  await page.keyboard.press('g')
  await expectText('grenades', '0')
  await page.keyboard.press('2')
  await page.keyboard.press('q')
  await page.keyboard.press('v')
  await page.waitForFunction(() => document.getElementById('cross').style.opacity === '0')
  await page.waitForFunction(() => document.getElementById('cross').style.opacity === '1')
  await expectText('name', 'P15')
  await page.keyboard.press('p')
  await page.waitForSelector('#pause:visible')
  await page.click('#resume')
  await page.waitForSelector('#results:visible', { timeout: 95000 })
  await page.click('#restart')
  await page.waitForSelector('#hud:visible')
  await expectText('hp', '100')
  await expectText('ammo', '15')
  await expectText('reserve', '90')
  await expectText('kills', '0')
  await page.keyboard.press('p')
  await page.click('#pause .quit')
  await page.waitForSelector('#front:visible')
  // Restore a pistol-only run and approach the real box using movement keys.
  await page.evaluate(saved => {
    localStorage.setItem(
      'whiteout-run-v1-alpine',
      JSON.stringify({
        ...saved,
        wave: 2,
        points: 950,
        gun: 'pistol',
        power: 0,
        perks: [],
        inventory: { pistol: saved.inventory.pistol },
      })
    )
  }, harborSave)
  await page.click('#start')
  await expectText('wave', '02')
  await page.keyboard.down('d')
  await page.keyboard.down('w')
  await page.waitForSelector('#mystery:visible')
  await page.keyboard.up('d')
  await page.keyboard.up('w')
  await page.keyboard.press('e')
  await expectText('points', '0')
  await page.keyboard.press('e')
  await expectText('name', 'P15')
  await page.waitForSelector('#mystery[data-phase=ready]')
  const prize = (await page.textContent('#boxName')).split('·')[0].trim()
  await page.keyboard.press('e')
  await expectText('name', prize)
  await expectText('points', '0')
  await page.keyboard.press('p')
  await page.click('#pause .quit')
  // A prize pending at a wave boundary keeps its identity and price on reload.
  await page.evaluate(() => {
    const slot = 'whiteout-run-v1-alpine'
    const saved = JSON.parse(localStorage.getItem(slot))
    saved.points = 0
    saved.box = { weapon: 'plasma', remaining: 9 }
    localStorage.setItem(slot, JSON.stringify(saved))
  })
  await page.click('#start')
  await page.waitForSelector('#mystery[data-phase=ready]:visible')
  assert.match(await page.textContent('#boxName'), /Aurora/)
  await expectText('points', '0')
  await expectText('name', 'P15')
  await page.keyboard.press('p')
  await page.click('#pause .quit')
  console.log('Pistol-only checkpoint, paid roll, claim and equipped reward passed.')
  // Walk up the central lane with enough points to detect a double charge.
  await page.evaluate(saved => {
    localStorage.setItem(
      'whiteout-run-v1-alpine',
      JSON.stringify({ ...saved, wave: 2, points: 10000, gun: 'pistol', power: 0, perks: [] })
    )
  }, harborSave)
  await page.click('#start')
  await page.waitForSelector('#hud:visible')
  await page.keyboard.down('w')
  await page.waitForSelector('#forge:visible')
  await page.keyboard.up('w')
  await page.keyboard.press('e')
  await page.waitForSelector('#forge[data-phase=charging]:visible')
  await page.keyboard.press('e')
  await page.keyboard.press('q')
  await expectText('points', '5,000')
  await expectText('name', 'Ember')
  await expectText('ammo', '23')
  await expectText('reserve', '135')
  await page.waitForFunction(() => document.getElementById('cross').style.opacity === '1')
  await page.keyboard.press('e')
  await page.keyboard.press('q')
  await expectText('name', 'K-30')
  await expectText('ammo', '21')
  assert.equal(await page.isVisible('#name.forged'), false)
  await page.waitForFunction(() => document.getElementById('cross').style.opacity === '1')
  await page.keyboard.press('q')
  await expectText('name', 'Ember')
  await expectText('points', '5,000')
  await page.keyboard.press('p')
  await page.click('#pause .quit')
  console.log('Forge purchase, input lock, single payment and independent weapon upgrades passed.')
  await page.click('#front [data-panel=settings]')
  await page.selectOption('#optic', 'reflex')
  await page.click('#back')
  // A checkpoint from the harbor must not replace the alpine run.
  await page.evaluate(saved => {
    localStorage.setItem('whiteout-run-v1-harbor', JSON.stringify(saved))
    localStorage.setItem('whiteout-run-v1-alpine', '{broken')
  }, harborSave)
  await page.reload()
  await page.waitForSelector('#front:visible')
  assert.equal(await page.textContent('#start span'), 'شروع بازی')
  await page.click('#mapSelect')
  await page.click('[data-arena=harbor]')
  assert.match(await page.textContent('#start span'), /۱۰/)
  await page.click('#mapSelect')
  await page.click('#practice')
  await page.waitForSelector('#drill:visible')
  await expectText('reserve', '∞')
  await page.mouse.down({ button: 'right' })
  await page.waitForFunction(() => document.getElementById('cross').style.opacity === '0')
  // Keep the initial sight line. A synthetic mouse move under pointer lock
  // would turn the camera by the distance from the menu button.
  await page.mouse.down()
  await page.mouse.up()
  await expectText('points', '100')
  await page.mouse.up({ button: 'right' })
  await page.keyboard.press('3')
  await expectText('name', 'H-8')
  for (const [key, weapon] of [
    ['4', 'V-40'],
    ['5', 'Atlas 75'],
    ['6', 'Frostline'],
    ['7', 'Iron Six'],
    ['8', 'Aurora'],
  ]) {
    await page.waitForFunction(() => document.getElementById('cross').style.opacity === '1')
    await page.keyboard.press(key)
    await expectText('name', weapon)
  }
  await page.keyboard.press('p')
  await page.click('#pause .quit')
  assert.match(await page.textContent('#start span'), /۱۰/)
  await page.click('#start')
  await page.waitForSelector('#hud:visible')
  await expectText('wave', '10')
  assert.equal(await page.isHidden('#drill'), true)
  await expectText('ammo', '21')
  await expectText('grenades', '3')
  await page.waitForSelector('#enemyBar:visible')
  await page.waitForSelector('#objective:visible')
  await page.keyboard.press('p')
  await page.waitForSelector('#pause:visible')
  assert.equal(await page.locator('#traits svg').count(), 2)
  const restored = await page.evaluate(() => JSON.parse(localStorage.getItem('whiteout-run-v1-harbor')))
  assert.deepEqual(restored, harborSave)
  await page.click('#pause .quit')
  await page.click('#mapSelect')
  await page.click('#fresh')
  await page.click('#confirm .return')
  assert.equal(await page.isVisible('#maps'), true)
  await page.click('#fresh')
  await page.click('#newRun')
  await page.waitForSelector('#hud:visible')
  await expectText('wave', '01')
  await expectText('kills', '0')
  assert.equal(await page.evaluate(() => localStorage.getItem('whiteout-run-v1-harbor')), null)
  assert.equal(await page.evaluate(() => localStorage.getItem('whiteout-run-v1-alpine')), '{broken')
  console.log('Harbor selection, checkpoint recovery, abilities, Warden, beacon and reset passed.')
  assert.deepEqual(failures, [])
  console.log('Offline play, starter pistol, knife, reload, swap, pause, defeat and restart passed.')

  const gamepadPage = await browser.newPage({
    offline: true,
    viewport: { width: 960, height: 540 },
  })
  const gamepadFailures = []
  gamepadPage.on('pageerror', error => gamepadFailures.push(error.message))
  gamepadPage.on('console', message => {
    if (message.type() === 'error') gamepadFailures.push(message.text().slice(0, 200))
  })
  gamepadPage.on('request', request => {
    if (/^https?:/.test(request.url())) gamepadFailures.push(request.url())
  })
  await gamepadPage.addInitScript(() => {
    Object.defineProperty(document, 'hasFocus', { configurable: true, value: () => true })
    const button = () => ({ pressed: false, touched: false, value: 0 })
    window.__whiteoutPad = {
      connected: true,
      index: 0,
      id: 'WHITEOUT test controller',
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, button),
      timestamp: 0,
    }
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => [window.__whiteoutPad],
    })
  })
  await gamepadPage.goto(new URL('./index.html', import.meta.url).href)
  await gamepadPage.bringToFront()
  await gamepadPage.mouse.click(10, 10)
  await gamepadPage.evaluate(() => {
    window.__whiteoutPad.buttons[9] = { pressed: true, touched: true, value: 1 }
  })
  await gamepadPage.waitForFunction(
    () => document.documentElement.dataset.gameState === 'playing',
    null,
    { timeout: 10000 }
  )
  assert.equal(await gamepadPage.locator('#hud').evaluate(element => element.hidden), false)
  await gamepadPage.evaluate(() => {
    window.__whiteoutPad.buttons[9] = { pressed: false, touched: false, value: 0 }
    window.__whiteoutPad.buttons[7] = { pressed: true, touched: true, value: 1 }
  })
  await gamepadPage.waitForFunction(() => Number(document.getElementById('ammo').textContent) < 15)
  await gamepadPage.evaluate(() => {
    window.__whiteoutPad.buttons[7] = { pressed: false, touched: false, value: 0 }
  })
  await gamepadPage.evaluate(() => {
    window.__whiteoutPad.buttons[9] = { pressed: true, touched: true, value: 1 }
  })
  await gamepadPage.waitForFunction(
    () => document.documentElement.dataset.gameState === 'paused',
    null,
    { timeout: 10000 }
  )
  await gamepadPage.evaluate(() => {
    window.__whiteoutPad.buttons[9] = { pressed: false, touched: false, value: 0 }
  })
  await gamepadPage.evaluate(
    () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  )
  await gamepadPage.evaluate(() => {
    window.__whiteoutPad.buttons[9] = { pressed: true, touched: true, value: 1 }
  })
  await gamepadPage.waitForFunction(
    () => document.documentElement.dataset.gameState === 'playing',
    null,
    { timeout: 10000 }
  )
  assert.deepEqual(gamepadFailures, [])
  await gamepadPage.close()
  console.log('Gamepad menu start, trigger fire, pause and resume passed.')
} finally {
  await browser.close()
}
