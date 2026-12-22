import assert from 'node:assert/strict'
import { applyDeadzone, GamepadController } from './src/gamepad.js'

const button = (isPressed = false, value = 0) => ({ pressed: isPressed, value })
const makePad = ({
  index = 0,
  mapping = 'standard',
  axes = [0, 0, 0, 0],
  buttons = {},
} = {}) => ({
  connected: true,
  index,
  id: 'Test Gamepad',
  mapping,
  axes,
  buttons: Array.from({ length: 18 }, (_, i) => button(false, 0)).map((item, i) => buttons[i] ?? item),
})

assert.equal(applyDeadzone(0.08), 0)
assert.equal(applyDeadzone(-0.16), 0)
assert.ok(Math.abs(applyDeadzone(0.58) - 0.5) < 1e-10)
assert.ok(Math.abs(applyDeadzone(-0.58) + 0.5) < 1e-10)
assert.equal(applyDeadzone(Number.NaN), 0)
assert.equal(applyDeadzone(0.5, Number.NaN), applyDeadzone(0.5))

let pad = makePad({
  axes: [0.58, -0.58, 0.58, -0.58],
  buttons: { 6: button(true, 1), 7: button(false, 0.8), 0: button(true, 1), 9: button(true, 1) },
})
const controller = new GamepadController({ getGamepads: () => (pad ? [pad] : []) })
const input = { dx: 0, dy: 0 }
const actions = []
const rewardChoices = []
let starts = 0
let inputEvents = 0
const handlers = {
  onInput: () => inputEvents++,
  onAction: (action, index) => actions.push([action, index]),
  onStart: () => starts++,
  onRewardChoice: choice => rewardChoices.push(choice),
}

assert.equal(controller.update(input, 1 / 60, handlers), true)
assert.equal(controller.connected, true)
assert.equal(controller.supported, true)
assert.ok(Math.abs(input.gamepadSide - 0.5) < 1e-10)
assert.ok(Math.abs(input.gamepadForward - 0.5) < 1e-10)
assert.ok(Math.abs(input.dx - 7.5) < 1e-10)
assert.ok(Math.abs(input.dy + 7.5) < 1e-10)
assert.equal(input.gamepadAim, true)
assert.equal(input.gamepadFire, true)
assert.deepEqual(actions, [['Space', 0]])
assert.equal(starts, 1)
assert.ok(inputEvents > 0)

// Holding a face or Start button must not repeat one-shot actions.
const previousInputEvents = inputEvents
controller.update(input, 1 / 60, handlers)
assert.equal(actions.length, 1)
assert.equal(starts, 1)
assert.ok(inputEvents > previousInputEvents)

// Releasing and pressing again creates a new edge.
pad = makePad()
controller.update(input, 1 / 60, handlers)
pad = makePad({ buttons: { 0: button(true, 1) } })
controller.update(input, 1 / 60, handlers)
assert.equal(actions.length, 2)
assert.deepEqual(actions[1], ['Space', 0])

// Standard View/Create and the optional Chromium touchpad button share Inspect.
pad = makePad({ buttons: { 8: button(true, 1), 17: button(true, 1) } })
controller.update(input, 1 / 60, handlers)
assert.deepEqual(actions.at(-1), ['KeyF', 8])

pad = makePad()
controller.update(input, 1 / 60, handlers)
pad = makePad({ buttons: { 17: button(true, 1) } })
controller.update(input, 1 / 60, handlers)
assert.deepEqual(actions.at(-1), ['KeyF', 17])

// D-pad choices map directly to the three reward cards.
pad = makePad({ buttons: { 12: button(true, 1), 15: button(true, 1), 13: button(true, 1) } })
controller.update(input, 1 / 60, handlers)
assert.deepEqual(rewardChoices, [0, 1, 2])

// Unknown layouts are not interpreted using standard indices.
pad = makePad({ mapping: '', axes: [1, 1, 1, 1], buttons: { 7: button(true, 1), 9: button(true, 1) } })
assert.equal(controller.update(input, 1 / 60, handlers), true)
assert.equal(controller.connected, true)
assert.equal(controller.supported, false)
assert.equal(input.gamepadSide, 0)
assert.equal(input.gamepadForward, 0)
assert.equal(input.gamepadAim, false)
assert.equal(input.gamepadFire, false)
assert.equal(starts, 1)

// Disconnects clear all held input and reset connection state.
pad = null
assert.equal(controller.update(input, 1 / 60, handlers), false)
assert.equal(controller.connected, false)
assert.equal(controller.supported, false)
assert.equal(input.gamepadSide, 0)
assert.equal(input.gamepadFire, false)

console.log('Gamepad mapping, deadzone, analog controls, button edges, touchpad, rewards and disconnect tests passed.')
