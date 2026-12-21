export const guns = {
  rifle: {
    name: 'K-30',
    mag: 30,
    reserve: 150,
    dmg: 38,
    delay: 0.103,
    reload: 1.75,
    spread: 0.006,
    recoil: 0.012,
  },
  pistol: {
    name: 'P15',
    mag: 15,
    reserve: 90,
    dmg: 53,
    delay: 0.23,
    reload: 1.26,
    spread: 0.004,
    recoil: 0.021,
  },
  shotgun: {
    name: 'H-8',
    mag: 8,
    reserve: 48,
    dmg: 31,
    delay: 0.76,
    reload: 2.16,
    spread: 0.071,
    recoil: 0.047,
  },
  smg: {
    name: 'V-40',
    mag: 40,
    reserve: 200,
    dmg: 32,
    delay: 0.074,
    reload: 1.45,
    spread: 0.014,
    recoil: 0.011,
  },
  lmg: {
    name: 'Atlas 75',
    mag: 75,
    reserve: 225,
    dmg: 59,
    delay: 0.119,
    reload: 3.4,
    spread: 0.012,
    recoil: 0.022,
  },
  sniper: {
    name: 'Frostline',
    mag: 5,
    reserve: 40,
    dmg: 365,
    delay: 0.96,
    reload: 2.45,
    spread: 0.032,
    recoil: 0.057,
  },
  revolver: {
    name: 'Iron Six',
    mag: 6,
    reserve: 72,
    dmg: 165,
    delay: 0.41,
    reload: 1.95,
    spread: 0.005,
    recoil: 0.039,
  },
  plasma: {
    name: 'Aurora',
    arcDamage: 145,
    mag: 20,
    reserve: 100,
    dmg: 285,
    delay: 0.32,
    reload: 2.35,
    spread: 0.003,
    recoil: 0.017,
  },
}

// Only an inventory entry owns the upgrade. Replacing a gun and finding
// another of the same type must never carry the upgrade over.
const forgeNames = {
  pistol: 'Ember',
  rifle: 'Tempest',
  shotgun: 'Hellstorm',
  smg: 'Frenzy',
  lmg: 'Avalanche',
  sniper: 'Eclipse',
  revolver: 'Red Six',
  plasma: 'Supernova',
}
const upgraded = {}
for (const [id, base] of Object.entries(guns)) {
  upgraded[id] = {
    ...base,
    name: forgeNames[id],
    dmg: base.dmg * 2,
    ...(base.arcDamage && { arcDamage: base.arcDamage * 2 }),
    mag: Math.ceil(base.mag * 1.5),
    reserve: Math.ceil(base.reserve * 1.5),
  }
}

export function weaponStats(id, entry) {
  return entry.forged ? upgraded[id] : guns[id]
}
