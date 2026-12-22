const DEFAULT_DEADZONE = 0.16
const TURN_SPEED = 900

const ACTION_BUTTONS = [
  [0, 'Space'],
  [1, 'KeyV'],
  [2, 'KeyR'],
  [3, 'KeyQ'],
  [4, 'KeyG'],
  [5, 'KeyE'],
]

const REWARD_BUTTONS = [
  [12, 0],
  [15, 1],
  [13, 2],
]

const pressed = button => Boolean(button && (button.pressed || Number(button.value) > 0.5))

export function applyDeadzone(value, deadzone = DEFAULT_DEADZONE) {
  if (!Number.isFinite(value)) return 0
  const limit = Number.isFinite(deadzone) ? Math.max(0, Math.min(0.99, deadzone)) : DEFAULT_DEADZONE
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
    this.supported = false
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
      onInput = () => {},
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
      this.supported = false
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
    this.supported = pad.mapping === 'standard'

    // Raw, vendor-specific layouts cannot safely use standard button/axis indices.
    if (!this.supported) {
      this.previousButtons = []
      this.clear(input)
      return true
    }

    const axes = pad.axes || []
    const buttons = Array.from(pad.buttons || [], pressed)
    const hasAxisInput = axes.slice(0, 4).some(value => Math.abs(applyDeadzone(value, this.deadzone)) > 0)
    const hasButtonInput = buttons.some(Boolean)
    if (hasAxisInput || hasButtonInput) onInput()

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

    const justPressed = index => Boolean(buttons[index] && !this.previousButtons[index])

    for (const [index, action] of ACTION_BUTTONS) {
      if (justPressed(index)) onAction(action, index)
    }

    // Button 8 is the standard View/Create control. Chromium may additionally
    // expose a DualShock/DualSense touchpad click at the non-standard index 17.
    if (justPressed(8) || justPressed(17)) onAction('KeyF', justPressed(8) ? 8 : 17)

    if (justPressed(9)) onStart()
    for (const [button, choice] of REWARD_BUTTONS) {
      if (justPressed(button)) onRewardChoice(choice)
    }

    this.previousButtons = buttons
    return true
  }
}
