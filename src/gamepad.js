const DEFAULT_DEADZONE = 0.16
const TURN_SPEED = 900

const ACTION_BUTTONS = [
  [0, 'Space'],
  [1, 'KeyV'],
  [2, 'KeyR'],
  [3, 'KeyQ'],
  [4, 'KeyG'],
  [5, 'KeyE'],
  [8, 'KeyF'],
]

const REWARD_BUTTONS = [
  [12, 0],
  [15, 1],
  [13, 2],
]

const pressed = button => Boolean(button && (button.pressed || Number(button.value) > 0.5))

export function applyDeadzone(value, deadzone = DEFAULT_DEADZONE) {
  if (!Number.isFinite(value)) return 0
  const limit = Math.max(0, Math.min(0.99, deadzone))
  const axis = Math.max(-1, Math.min(1, value))
  const magnitude = Math.abs(axis)
  if (magnitude <= limit) return 0
  return Math.sign(axis) * ((magnitude - limit) / (1 - limit))
}

export class GamepadController {
  constructor({
    getGamepads = () => globalThis.navigator?.getGamepads?.() ?? [],
    deadzone = DEFAULT_DEADZONE,
    turnSpeed = TURN_SPEED,
  } = {}) {
    this.getGamepads = getGamepads
    this.deadzone = deadzone
    this.turnSpeed = turnSpeed
    this.index = null
    this.previousButtons = []
    this.connected = false
  }

  clear(input) {
    input.gamepadSide = 0
    input.gamepadForward = 0
    input.gamepadAim = false
    input.gamepadFire = false
  }

  update(
    input,
    dt,
    {
      enabled = true,
      onAction = () => {},
      onStart = () => {},
      onRewardChoice = () => {},
    } = {}
  ) {
    let pads = []
    try {
      pads = Array.from(this.getGamepads() || [])
    } catch {
      // A browser may temporarily reject access while a controller disconnects.
    }

    const pad =
      pads.find(item => item?.connected && item.index === this.index) ||
      pads.find(item => item?.connected)

    if (!pad) {
      this.connected = false
      this.index = null
      this.previousButtons = []
      this.clear(input)
      return false
    }

    if (this.index !== pad.index) {
      this.index = pad.index
      this.previousButtons = []
    }
    this.connected = true

    const axes = pad.axes || []
    if (enabled) {
      input.gamepadSide = applyDeadzone(axes[0] || 0, this.deadzone)
      input.gamepadForward = -applyDeadzone(axes[1] || 0, this.deadzone)
      input.dx += applyDeadzone(axes[2] || 0, this.deadzone) * this.turnSpeed * dt
      input.dy += applyDeadzone(axes[3] || 0, this.deadzone) * this.turnSpeed * dt
      input.gamepadAim = pressed(pad.buttons?.[6])
      input.gamepadFire = pressed(pad.buttons?.[7])
    } else {
      this.clear(input)
    }

    const buttons = Array.from(pad.buttons || [], pressed)
    const justPressed = index => Boolean(buttons[index] && !this.previousButtons[index])

    for (const [index, action] of ACTION_BUTTONS) {
      if (justPressed(index)) onAction(action, index)
    }
    if (justPressed(9)) onStart()
    for (const [button, choice] of REWARD_BUTTONS) {
      if (justPressed(button)) onRewardChoice(choice)
    }

    this.previousButtons = buttons
    return true
  }
}
