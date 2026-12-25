import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { canvas, texture } from './cinema-kit.js'

const { sin, cos, PI } = Math
const gold = 0xcf9245,
  brass = 0x855422,
  oak = 0x462127,
  coal = 0x16141f,
  bulb = 0xffdd91,
  amber = 0xf38b37

// The secret reel uses two painted cels. Move the crowd independently of
// the mountains and roll the lunar shadow across the sun in the projector.
function premiere(clock) {
  const art = canvas(1024, 1024, c => {
    const ink = '#100d18'
    function shape(color, path) {
      c.fillStyle = color
      c.fill(new Path2D(path))
    }
    const sunset = c.createRadialGradient(512, 220, 100, 512, 220, 548)
    sunset.addColorStop(0, '#ff962d')
    sunset.addColorStop(0.52, '#ce2036')
    sunset.addColorStop(1, '#420e27')
    c.fillStyle = sunset
    c.fillRect(0, 0, 1024, 512)
    c.save()
    c.beginPath()
    c.rect(0, 0, 1024, 512)
    c.clip()
    c.translate(512, 220)
    for (let i = 0; i < 36; i++) {
      c.rotate(PI / 18)
      shape('#ffa45a47', 'M0 0 L600 -27 V11 Z')
    }
    for (const radius of [171, 177, 208]) {
      c.beginPath()
      c.arc(0, 0, radius, 0, PI * 2)
      c.strokeStyle = '#ffdb8d'
      c.lineWidth = radius === 171 ? 4 : 1
      c.stroke()
    }
    c.restore()
    shape('#fff2bd', 'M670 220 a158 158 0 1 1 -316 0 a158 158 0 1 1 316 0')
    for (const side of [-1, 1]) {
      c.save()
      c.translate(side < 0 ? 1024 : 0, side < 0 ? 14 : 0)
      c.scale(side, 1)
      shape('#7a132c', 'M0 211 L90 233 217 144 341 297 369 267 459 369 581 445 V495 H0Z')
      shape('#ff8141', 'M217 144 L341 297 251 222 259 241 221 202 212 214Z')
      shape('#361024', 'M0 144 L32 198 61 184 173 310 204 276 275 365 403 314 566 473 H0Z')
      c.restore()
    }
    c.translate(0, 512)
    for (let i = -4; i <= 4; i++) {
      c.save()
      const size = i === 0 ? 1.18 : 0.63 + 0.17 * cos(4 * i)
      c.translate(512 + i * 128, i === 0 ? 275 : 316 + 44 * sin(i * 5))
      c.scale(i % 2 ? -size : size, size)
      shape(ink, 'M-87 430 L-75 135 -101 94 -77 50 -30 36 27 38 79 53 89 98 68 87 85 146 73 135 77 430Z')
      if (i % 3 !== 2) {
        c.save()
        c.translate(-65, 75)
        c.rotate(-0.15 + 0.54 * sin(i * 7))
        shape(
          ink,
          'M8 33 L-53 -9 -60 -36 -45 -103 -48 -143 -42 -132 -34 -170 -23 -181 -31 -155 -30 -134 -12 -182 -4 -179 -19 -125 1 -155 9 -150 -15 -92 1 -103 12 -99 -14 -73 -7 -53 -21 -62 -9 -15 12 -18Z'
        )
        c.restore()
      }
      c.rotate(0.29 * cos(3 * i))
      shape(ink, 'M-20 58 L-20 26 -31 15 -38 -28 -20 -49 5 -51 26 -42 35 -19 28 9 18 20 21 54Z')
      shape('#ffdf97', 'M-26 -13 L-6 -8 -9 -3 -20 -3Z M7 -8 L26 -15 21 -4 10 -3Z')
      shape('#901e30', 'M-38 -28 L-20 -49 5 -51 -17 -42 -31 -24 -33 -11Z M-18 17 L14 13 -3 20Z')
      c.restore()
    }
    c.fillStyle = ink
    c.fillRect(0, 404, 1024, 108)
  })
  const material = new T.MeshBasicMaterial({ map: texture(art) })
  material.onBeforeCompile = shader => {
    shader.uniforms.reelTime = clock
    shader.fragmentShader =
      'uniform float reelTime;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      float frame = floor(reelTime * 18.);
      float t = frame / 18.;
      vec2 uv = clamp(vMapUv + vec2(sin(frame*31.),cos(frame*9.))*.002,.004,.996);
      vec3 sky = texture2D(map, vec2(uv.x, .5 + uv.y*.5)).rgb;
      vec2 p = (uv - vec2(.5,.57))*vec2(2.,1.);
      float shadow = length(p - vec2(.136*sin(t*.71),.024));
      sky = mix(vec3(.055,.005,.017),sky,smoothstep(.262,.267,shadow));
      float rise = .5 - .5*cos(t*.95);
      float sway = .009*sin(2.*t + uv.x*18.);
      vec2 front = vec2(uv.x + sway, (uv.y + .24 - .29*rise + sway)*.5);
      vec4 horde = texture2D(map, clamp(front,vec2(.004),vec2(.996,.496)));
      float scratch = step(.998,fract(uv.x*2.7 + .016*sin(frame*.42)));
      float dust = fract(sin(dot(floor(uv*420.), vec2(7.13,18.3))+frame)*1783.);
      diffuseColor.rgb *= mix(sky,horde.rgb,horde.a)*(.96+.06*sin(frame*1.1))
                        + vec3(.022*dust*dust*dust + .13*scratch);
      `
      )
  }
  return material
}

// Paint a scratched film leader once. Its lower strip holds all eight numbers
// so reel changes, gate weave and the rotating shutter need no texture uploads.
function projector({ image }) {
  const atlas = document.createElement('canvas')
  atlas.width = 1024
  atlas.height = 768
  const c = atlas.getContext('2d')
  const vignette = c.createRadialGradient(512, 265, 120, 512, 232, 565)
  vignette.addColorStop(0, '#fff6d7')
  vignette.addColorStop(0.55, '#d3ceac')
  vignette.addColorStop(1, '#476168')
  c.fillStyle = vignette
  c.fillRect(0, 0, 1024, 512)
  c.fillStyle = '#263237'
  c.fillRect(0, 255, 1024, 3)
  c.fillRect(510, 0, 4, 512)
  c.textAlign = 'center'
  for (const x of [20, 1004]) {
    for (let y = -8; y < 512; y += 32) c.fillRect(x - 13, y, 26, 19)
    for (let y = 36; y < 490; y += 12) c.fillRect(x < 512 ? 65 : 944, y, y % 60 ? 8 : 15, 2)
  }
  c.font = 'bold 28px monospace'
  c.fillText('35 MM', 180, 241)
  c.fillText('24 FPS', 844, 241)
  c.strokeStyle = '#fff9dd'
  c.lineWidth = 6
  for (const r of [182, 210]) {
    c.beginPath()
    c.arc(512, 256, r, 0, 2 * PI)
    c.stroke()
  }
  let seed = 273
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 6200; i++) {
    c.fillStyle = i % 2 ? '#18243272' : '#ffefc287'
    c.fillRect(random() * 1024, random() * 512, random() * 3, i < 125 ? random() * 220 : random() * 4)
  }
  c.fillStyle = 'black'
  c.fillRect(0, 512, 1024, 256)
  c.fillStyle = 'white'
  c.font = 'bold 194px Arial, sans-serif'
  for (let i = 0; i < 8; i++) c.fillText(String(8 - i), i * 128 + 64, 707, 106)
  const film = image(0, 4.28, -18.29, 11.68, 5.84, atlas)
  const clock = { value: 0 }
  film.material.onBeforeCompile = shader => {
    shader.uniforms.reelTime = clock
    shader.fragmentShader =
      'uniform float reelTime;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      float frame = floor(reelTime * 24.);
      vec2 shake = vec2(sin(351.14*frame), cos(11.1*frame)) * .002;
      vec2 p = (vMapUv-.5+shake) * vec2(1.96, .98);
      vec3 paper = texture2D(map, (p + vec2(1.,1.)) / vec2(2.,1.5)).rgb;
      vec2 crop = clamp(p * vec2(2.9,1.45)+.5,.01,.99);
      vec2 cell = vec2(mod(floor(reelTime), 8.),0.);
      float number = texture2D(map,(cell+crop)/vec2(8.,3.)).r;
      float turn = atan(p.x,p.y) / 6.283185 + 1.;
      float sweep = step(fract(turn),fract(reelTime));
      float splice = step(.987,fract(reelTime*0.25));
      diffuseColor.rgb *= paper*(1.-number*.985)*(1.-.46*sweep)*(1.-.7*splice);
      `
      )
  }
  const leader = film.material
  let feature
  return (time, powered, complete) => {
    if (complete && powered) {
      feature ??= premiere(clock)
      film.material = feature
      clock.value = time
      return
    }
    film.material = leader
    clock.value = powered ? time : 0.39
    const lamp = powered ? 1.15 + 0.045 * sin(65 * time) : 0.22
    film.material.color.setRGB(lamp, lamp * 0.96, lamp * 0.9)
  }
}

// Drape the fabric toward each tieback. Each pleat has a different, torn
// hemline, with a continuous strip of gold braid along the inner edge.
function curtains(scene) {
  const points = [],
    tint = [],
    triangles = []
  const color = new T.Color()
  function sheet(columns, rows, vertex) {
    const offset = points.length / 3
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const [x, y, z, dye, shade] = vertex(i / columns, j / rows)
        points.push(x, y, z)
        color.setHex(dye).multiplyScalar(shade)
        tint.push(color.r, color.g, color.b)
        if (!i || !j) continue
        const a = offset + j * (columns + 1) + i
        triangles.push(a, a - 1, a - columns - 2, a, a - columns - 2, a - columns - 1)
      }
    }
  }
  for (const side of [-1, 1]) {
    sheet(80, 21, (u, v) => {
      const fold = 41 * u + 0.65 * sin(u * 23 + v * 3.1)
      const draw = Math.sin(v * PI) ** 2
      const x = 5.49 + 2.91 * u + (1 - u) * (1.47 * draw + 0.33 * v)
      const rag = (0.4 + 0.3 * cos(61 * u + side)) * (0.5 + 0.5 * sin(u * 161))
      const y = 1 + 6.78 * v + rag * (1 - v) ** 14
      const z = -17.94 + 0.24 * sin(fold) + 0.12 * draw
      const shade = 0.18 + 0.74 * (0.5 + 0.5 * sin(fold - 1)) ** 2
      return [side * x, y, z, u < 0.024 ? gold : 0xcc1734, shade]
    })
  }
  // Scalloped velvet proscenium avoids a straight line across the top of the screen.
  sheet(192, 6, (u, v) => {
    const fall = sin(u * PI * 3) ** 2
    const fold = 0.5 + 0.5 * cos(216 * u + 4 * fall * v)
    return [
      (u - 0.5) * 16.6,
      7.38 + v * 0.52 - (1 - v) * fall * 0.51,
      -17.51 + 0.14 * fold,
      v === 0 ? gold : 0xac152f,
      0.19 + 0.74 * fold,
    ]
  })
  const cloth = new T.BufferGeometry()
  cloth.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  cloth.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  cloth.setIndex(triangles)
  scene.add(new T.Mesh(cloth, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })))
}

function seating({ scene, box }) {
  const upholstery = mergeGeometries([
    new RoundedBoxGeometry(0.632, 0.73, 0.21, 1, 0.096).rotateX(0.14).translate(0, 0.766, 0.286),
    new RoundedBoxGeometry(0.595, 0.17, 0.66, 1, 0.075).translate(0, 0.48, -0.15),
  ])
  const seats = new T.InstancedMesh(
    upholstery,
    new T.MeshPhongMaterial({ specular: 0x393335, shininess: 8 }),
    32
  )
  seats.castShadow = seats.receiveShadow = true
  const seat = new T.Object3D()
  let n = 0
  for (const x of [-5.5, 5.5]) {
    for (const z of [-2.4, -6]) {
      box(x, 0.176, z, 5.94, 0.08, 0.22, coal)
      for (let i = 0; i <= 8; i++) {
        const arm = x + (i - 4) * 0.735
        box(arm, 0.354, z, 0.072, 0.708, 0.302, coal)
        box(arm, 0.7, z - 0.126, 0.106, 0.094, 0.634, oak)
        if (!i || i === 8) box(arm, 0.626, z - 0.44, 0.077, 0.091, 0.012, amber, true)
        if (!i) continue
        seat.position.set(arm - 0.3675, 0, z)
        seat.rotation.z = n === 10 || n === 21 ? 0.17 : 0
        seat.updateMatrix()
        seats.setMatrixAt(n, seat.matrix)
        seats.setColorAt(n, new T.Color(0xb31f3c).multiplyScalar(0.64 + 0.32 * cos(n * 3.7)))
        n++
      }
    }
  }
  scene.add(seats)
}

function balconies({ box, rod }) {
  for (const side of [-1, 1]) {
    for (const z of [-12.25, -2.95]) {
      box(17.7 * side, 3.71, z, 2.6, 0.48, 8.48, oak)
      box(16.43 * side, 4.29, z, 0.35, 1.13, 8.5, coal)
      for (const y of [3.82, 4.78]) {
        box(16.24 * side, y, z, 0.17, 0.115, 8.55, brass)
        box(16.15 * side, y, z, 0.04, 0.036, 8.55, amber, true)
      }
      for (let k = -3; k <= 3; k++) {
        const mid = z + k * 1.161
        for (const dir of [-1, 1]) {
          rod(16.19 * side, 3.85, mid, 16.19 * side, 4.69, mid + 0.52 * dir, 0.035, gold)
        }
        box(16.19 * side, 4.34, mid, 0.058, 0.87, 0.048, brass)
      }
      for (const end of [-1, 1]) {
        const column = z + end * 3.92
        box(17 * side, 6.16, column, 0.59, 5.21, 0.59, oak)
        box(16.7 * side, 6.42, column, 0.075, 2.54, 0.18, bulb, true)
      }
      box(17.6 * side, 8.71, z, 2.79, 0.24, 8.68, coal)
      box(16.18 * side, 8.63, z, 0.12, 0.14, 8.74, gold)
    }
  }
}

export function auditorium(kit) {
  const { scene, box, rod, glow } = kit
  box(0, 0.5, -18, 22, 1, 2, oak)
  box(0, 0.93, -17.075, 22, 0.083, 0.162, gold)
  box(0, 0.19, -17.045, 22, 0.072, 0.11, brass)
  for (let i = -14; i <= 14; i++) {
    box(i * 0.75, 0.53, -17, 0.66, 0.47, 0.07, coal)
    box(i * 0.75, 0.53, -16.948, 0.108, 0.108, 0.06, i % 9 === 1 ? brass : bulb, true, 0, PI / 4)
  }
  box(0, 4.38, -18.51, 17, 6.76, 0.398, coal)
  box(0, 1.27, -18.24, 11.87, 0.069, 0.11, gold)
  box(0, 7.94, -17.98, 20.35, 0.31, 1.64, oak)
  box(0, 7.94, -17.14, 19.54, 0.049, 0.07, amber, true)
  for (const s of [-1, 1]) {
    // Fluted towers and vertical filament lights frame the projection.
    box(s * 9.54, 4.91, -18.16, 2.91, 7.82, 1.57, coal)
    for (let i = -3; i <= 3; i++) {
      const x = s * (9.54 + i * 0.39)
      const top = 9.69 - 0.46 * Math.abs(i)
      const z = -17.23 - Math.abs(i) * 0.09
      box(x, (top + 1) / 2, z, 0.356, top - 1, 0.35, i % 2 ? brass : gold)
      box(x, 5.21, z + 0.185, 0.153, 5.69, 0.04, coal)
      if (Math.abs(i) < 3) box(x, 5.31, z + 0.217, 0.054, 4.93, 0.036, i % 2 ? amber : bulb, true)
      box(x, top - 0.08, z + 0.17, 0.336, 0.066, 0.036, bulb, true)
    }
    glow(s * 9.54, 5.29, -16.92, 4.9, 9, amber, 0.26)
    for (const y of [1.7, 8.01]) box(s * 9.53, y, -17.46, 2.77, 0.142, 0.981, brass)
    rod(s * 7.74, 7.14, -17.78, s * 7.41, 6.94, -17.32, 0.38, coal)
    rod(s * 7.41, 6.94, -17.32, s * 7.38, 6.92, -17.28, 0.311, bulb, true)
    glow(s * 7.38, 6.92, -16.96, 2.5, 2.5, bulb, 0.87)
  }
  curtains(scene)
  seating(kit)
  balconies(kit)
  return projector(kit)
}
