import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import skyURL from '../assets/sky.webp'
import pavement from '../assets/terrain.webp'
import red from '../assets/red.webp'
import metal from '../assets/metal.webp'
import cement from '../assets/cement.webp'
import snow from '../assets/snow.webp'

const { PI, sin, cos, random } = Math,
  V = T.Vector3,
  half = PI / 2
function canvas(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
export function haze(color = '#ffffff', hard = false) {
  return canvas(128, 128, c => {
    let g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, color)
    g.addColorStop(0.24, color + (hard ? 'ed' : '62'))
    g.addColorStop(0.58, color + (hard ? '82' : '1c'))
    g.addColorStop(1, color + '00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}
export async function buildWorld(scene) {
  let seed = 814
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const loader = new T.TextureLoader()
  const [skyMap, road, rust, sheet, concrete, powder] = await Promise.all(
    [skyURL, pavement, red, metal, cement, snow].map(async url => {
      const t = await loader.loadAsync(url)
      t.colorSpace = T.SRGBColorSpace
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 4
      return t
    })
  )
  skyMap.wrapT = T.ClampToEdgeWrapping
  const skyGeo = new T.SphereGeometry(102, 80, 54)
  const uv = skyGeo.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i)
    // Keep a single sunset and give the forward vista more texels.
    const angle = (u - 0.75) * 2 * PI
    const azimuth = u + 0.53 + 0.094 * sin(angle) + 0.026 * sin(2 * angle)
    uv.setXY(i, azimuth, Math.min(0.997, 0.211 + (v - 0.5) * (1.55 + 0.24 * cos(angle))))
  }
  const sky = new T.Mesh(
    skyGeo,
    new T.MeshBasicMaterial({ map: skyMap, side: T.BackSide, depthWrite: false, fog: false })
  )
  // Feather the panorama join. Sampling with explicit derivatives avoids a
  // mip-level jump where the wrapped longitude goes through zero.
  sky.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec2 uv0=vec2(fract(vMapUv.x),vMapUv.y);
      vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
      vec4 col=textureGrad(map,uv0,dx,dy);
      if (uv0.x<.065 || uv0.x>.935) {
        float u=uv0.x<.5 ? uv0.x : uv0.x-1.;
        float t=smoothstep(-.065,.065,u);
        float fade=1.-smoothstep(.0,.065,abs(u));
        float x0=1.+min(0.,u)-fade*.035;
        float x1=max(0.,u)+fade*.035;
        col=mix(textureGrad(map,vec2(x0,uv0.y),dx,dy),
                textureGrad(map,vec2(x1,uv0.y),dx,dy),t);
      }
      diffuseColor*=col;
    `
    )
  }
  sky.renderOrder = -10
  scene.add(sky)
  const ambient = new T.HemisphereLight(0xc5deff, 0x8997b4, 1.63)
  const sun = new T.DirectionalLight(0xffc398, 2.1)
  sun.position.set(-11, 14, -25)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -29, right: 29, bottom: -26, top: 26, near: 0.1, far: 74 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.027
  sun.shadow.bias = -0.00032
  sun.shadow.autoUpdate = false
  sun.shadow.needsUpdate = true
  scene.fog = new T.FogExp2(0x7793b3, 0.023)
  scene.add(ambient, sun)
  const boxes = [],
    stations = [],
    lights = [],
    fires = [],
    batches = new Map()
  const dark = 0x293643,
    steel = 0x697b87,
    ice = 0xe6f4ff,
    carbon = 0x141d2a,
    redPaint = 0xbd2d23
  const surface = (map, shininess = 12, specular = 0x161b22) =>
    new T.MeshPhongMaterial({ map, shininess, specular, vertexColors: true })
  const plain = surface(null),
    wall = surface(concrete),
    cargo = surface(rust),
    plate = surface(sheet, 26, 0x343b48),
    frost = surface(powder)
  const emissive = new T.MeshBasicMaterial({ vertexColors: true })
  const shine = haze(),
    shade = haze('#000000', true)
  const transform = new T.Matrix4(),
    normal = new T.Vector3(0, 1, 0)
  function local(x, z, a, fn) {
    const old = transform.clone()
    transform.multiply(new T.Matrix4().makeRotationY(a).setPosition(x, 0, z))
    fn()
    transform.copy(old)
  }
  function batch(g, color, mat = plain) {
    g.applyMatrix4(transform)
    const n = g.attributes.position.count,
      arr = new Float32Array(3 * n),
      tint = new T.Color(color)
    for (let i = 0; i < n; i++) tint.toArray(arr, i * 3)
    g.setAttribute('color', new T.BufferAttribute(arr, 3))
    if (!batches.has(mat)) batches.set(mat, [])
    batches.get(mat).push(g.index ? g : g.toNonIndexed())
  }
  function box(x, y, z, w, h, d, c, mat = plain, r = 0, repeat = 0) {
    const g = new T.BoxGeometry(w, h, d)
    if (repeat) {
      let a = g.attributes.uv
      for (let i = 0; i < a.count; i++) {
        const side = i < 8,
          top = i >= 8 && i < 16
        a.setXY(i, (a.getX(i) * (side ? d : w)) / repeat, (a.getY(i) * (top ? d : h)) / repeat)
      }
    }
    batch(g.rotateY(r).translate(x, y, z), c, mat)
  }
  function pipe(x, y, z, X, Y, Z, r, c, mat = plain, n = 8) {
    const p = new V(x, y, z),
      d = new V(X, Y, Z).sub(p)
    const g = new T.CylinderGeometry(r, r, d.length(), n)
    p.addScaledVector(d, 0.5)
    batch(
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(normal, d.normalize())).translate(...p),
      c,
      mat
    )
  }
  function block(x, z, w, d, h) {
    const p = new V(x, 0, z).applyMatrix4(transform)
    const side = Math.abs(transform.elements[0]) < 0.5
    boxes.push({ x: p.x, z: p.z, w: side ? d : w, d: side ? w : d, h })
  }
  function glow(x, y, z, c, size, pulse = false) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: shine,
        color: c,
        blending: T.AdditiveBlending,
        opacity: 0.67,
        transparent: true,
        depthWrite: false,
      })
    )
    s.position.set(x, y, z).applyMatrix4(transform)
    s.scale.setScalar(size)
    scene.add(s)
    if (pulse) lights.push(s)
    return s
  }
  function sign(x, y, z, w, h, str, color = '#f2f1e8', bg = '', rot = 0) {
    const tex = canvas(Math.round((180 * w) / h), 180, (ctx, W, H) => {
      if (bg) {
        ctx.fillStyle = bg
        ctx.fillRect(0, 0, W, H)
      }
      ctx.fillStyle = color
      ctx.font = '900 158px Impact, Arial Black, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(str, W / 2, 152, W * 0.95)
      ctx.globalCompositeOperation = 'destination-out'
      for (let i = 0; i < W * 1.25; i++) ctx.fillRect(rand() * W, rand() * H, rand() * 3, rand() * 6)
    })
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
    )
    mesh.position.set(x, y, z)
    mesh.rotation.y = rot
    mesh.applyMatrix4(transform)
    scene.add(mesh)
  }
  function cable(x, y, z, X, Y, Z, bend, r = 0.033) {
    const points = []
    for (let i = 0; i < 13; i++) {
      const t = i / 12
      points.push(new V(x + (X - x) * t, y + (Y - y) * t - 4 * t * (1 - t) * bend, z + (Z - z) * t))
    }
    batch(new T.TubeGeometry(new T.CatmullRomCurve3(points), 16, r, 5), carbon)
  }
  function bank(x, z, w, h, d) {
    const g = new T.SphereGeometry(1, 14, 9),
      p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (0.85 + 0.25 * rand()))
    g.computeVertexNormals()
    batch(g.scale(w, h, d).translate(x, -0.06, z), 0xdeebf7, frost)
  }
  // Ground graphics and baked contact occlusion
  road.repeat.set(7, 7)
  const floor = new T.Mesh(
    new T.PlaneGeometry(44, 44),
    new T.MeshPhongMaterial({
      map: road,
      bumpMap: road,
      bumpScale: 0.053,
      shininess: 24,
      specular: 0x5b6573,
      color: 0xc2d1e2,
    })
  )
  floor.rotation.x = -half
  floor.receiveShadow = true
  scene.add(floor)
  const paint = canvas(2048, 2048, c => {
    c.scale(2048 / 40, 2048 / 40)
    c.translate(20, 20)
    c.fillStyle = '#ffcb65'
    for (let j of [-1, 1]) {
      c.fillRect(j * 2.35, -19, 0.09, 38)
      for (let i = -19; i < 19; i += 2.6) c.fillRect(j * 2.62, i, 0.1, 1.3)
    }
    c.fillStyle = '#f7f5eb'
    c.font = 'bold 2.4px Impact, sans-serif'
    c.textAlign = 'center'
    for (let j of [-13, -3, 8]) {
      c.fillText('07', 0, j, 2.7)
      c.beginPath()
      c.moveTo(0, j - 3)
      c.lineTo(1.05, j - 2.28)
      c.lineTo(0, j - 2.54)
      c.lineTo(-1.05, j - 2.28)
      c.fill()
    }
    c.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 19000; i++) c.fillRect(rand() * 6 - 3, rand() * 40 - 20, rand() * 0.07, rand() * 0.19)
    c.globalCompositeOperation = 'source-over'
    c.fillStyle = '#041120'
    for (let b of boxes) {
      c.shadowColor = '#030a17'
      c.shadowBlur = 41
      c.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d)
      c.shadowBlur = 11
      c.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d)
    }
  })
  const decal = new T.Mesh(
    new T.PlaneGeometry(40, 40),
    new T.MeshBasicMaterial({
      map: paint,
      transparent: true,
      opacity: 0.77,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  )
  decal.rotation.x = -half
  decal.position.y = 0.006
  scene.add(decal)
  for (const [mat, list] of batches) {
    const combined = mergeGeometries(list)
    const mesh = new T.Mesh(combined, mat)
    mesh.castShadow = mesh.receiveShadow = mat !== emissive
    scene.add(mesh)
    list.forEach(g => g.dispose())
  }
  batches.clear()
  const flakeGeo = new T.BufferGeometry(),
    positions = new Float32Array(2250 * 3)
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = rand() * 45 - 22.5
    positions[i + 1] = rand() * 14
    positions[i + 2] = rand() * 45 - 22.5
  }
  flakeGeo.setAttribute('position', new T.BufferAttribute(positions, 3))
  const flakes = new T.Points(
    flakeGeo,
    new T.PointsMaterial({ map: shine, transparent: true, depthWrite: false, size: 0.105, opacity: 0.8 })
  )
  scene.add(flakes)
  let flash = 0,
    next = 13
  function update(dt, t, camera, audio) {
    sky.position.copy(camera.position)
    for (let i = 0; i < positions.length; i += 3) {
      positions[i] += dt * (0.97 + 0.39 * sin(t + i))
      positions[i + 1] -= dt * (1.59 + 0.69 * sin(i))
      if (positions[i] > 22.5) positions[i] -= 45
      if (positions[i + 1] < 0) positions[i + 1] = 14
    }
    flakeGeo.attributes.position.needsUpdate = true
    for (const l of lights) l.material.opacity = 0.41 + 0.55 * Math.pow(0.5 + 0.5 * sin(t * 4.7), 3)
    for (const { lamp, x, z, sparks, flame } of fires) {
      const f = rand()
      lamp.intensity = 17 + f * 10
      flame.material.opacity = 0.65 + f * 0.23
      sparks.forEach((s, i) => {
        const k = (i * 0.382 + t * (i < 7 ? 1.31 : 0.56)) % 1
        const w = i < 7 ? 0.74 - 0.48 * k : 0.089 - 0.05 * k
        s.position.set(
          x + 0.29 * cos(i * 72 + k * 2) + k * 0.38,
          1.17 + k * (i < 7 ? 1.08 : 3.4),
          z + 0.23 * sin(i * 13 + k * 4)
        )
        s.scale.set(w, w * 2.4, 1)
        s.material.opacity = 1 - k * k
      })
    }
    next -= dt
    if (next < 0) {
      flash = 0.71
      next = 16 + random() * 15
    }
    if (flash > 0.38 && flash - dt <= 0.38) audio.play('thunder', -0.32, 0.45)
    flash = Math.max(0, flash - dt)
    const lightning = flash > 0.55 || (flash > 0.32 && flash < 0.4)
    ambient.intensity = lightning ? 2.54 : 1.63
    sky.material.color.setScalar(lightning ? 1.65 : 1)
  }
  return { boxes, stations, shade, shine, update, sun }
}
