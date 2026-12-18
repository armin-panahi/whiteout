import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { haze } from './world.js'
import panorama from '../assets/harbor-sky.webp'
import pavement from '../assets/terrain.webp'
import metal from '../assets/metal.webp'
import red from '../assets/red.webp'
import cement from '../assets/cement.webp'

const { sin, cos, PI } = Math,
  half = PI / 2,
  V = T.Vector3
const mirrorLayer = 3
const iron = 0x253040,
  black = 0x0d1523,
  zinc = 0x768ca1
const orange = 0xf09924,
  alarm = 0xff412a,
  cyan = 0x5ff6ff,
  light = 0xe8ffff
const signs = { blue: '#7afcff', red: '#ff694e', yellow: '#ffbc49', white: '#e6edf2' }

function canvas(size, paint) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  paint(c.getContext('2d'), size)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// Glossy patches reveal a low-resolution planar reflection. Only static scenery
// and its light sources get a second pass. Skinned actors, rain and effects do not.
function rainFilm(scene, paving) {
  const film = new Reflector(new T.PlaneGeometry(39.9, 39.9), {
    textureWidth: 480,
    textureHeight: 270,
    multisample: 0,
    clipBias: 0.001,
  })
  film.rotation.x = -half
  film.position.y = 0.004
  film.camera.layers.set(mirrorLayer)
  const target = film.getRenderTarget()
  target.texture.type = T.UnsignedByteType
  const mat = film.material
  mat.transparent = true
  mat.depthWrite = false
  mat.uniforms.asphalt = { value: paving }
  mat.uniforms.clock = { value: 0 }
  mat.vertexShader = `
    uniform mat4 textureMatrix;
    varying vec4 projected;
    varying vec2 floorUV;
    void main() {
      projected=textureMatrix*vec4(position,1.);
      floorUV=position.xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`
  mat.fragmentShader = `
    uniform sampler2D tDiffuse,asphalt;
    uniform float clock;
    varying vec2 floorUV;
    varying vec4 projected;
    void main() {
      vec2 uv=projected.xy/projected.w;
      vec2 stone=texture2D(asphalt,floorUV*.18).rg;
      float wet=texture2D(asphalt,floorUV*.067+.17).g;
      vec2 irregular=texture2D(asphalt,floorUV*.47+clock*vec2(.031,.017)).rg;
      vec2 ripple=vec2(0.);
      // Scattered annular ripples spreading over a wet surface.
      vec2 cell=floorUV*2.35;
      float phase=fract(sin(dot(floor(cell),vec2(1.43,17.92)))*587.13);
      float t=fract(phase+clock*1.39);
      vec2 local=fract(cell)-.5+(phase-.5)*.11;
      float radial=length(local)-.42*t;
      ripple=local*exp(-abs(radial)*38.)*(1.-t);
      float puddle=1.-smoothstep(.017,.125,wet);
      float spread=mix(.046,.012,puddle);
      vec2 warp=((stone-.12)*.82+(irregular-.08)*.52+ripple*4.)*vec2(.31,1.)*spread;
      vec2 center=uv+warp;
      vec2 smudge=vec2(.0009,spread*.23);
      vec3 reflection=texture2D(tDiffuse,center).rgb*.38;
      reflection+=texture2D(tDiffuse,center+smudge).rgb*.22;
      reflection+=texture2D(tDiffuse,center-smudge).rgb*.22;
      reflection+=texture2D(tDiffuse,center+smudge*2.).rgb*.09;
      reflection+=texture2D(tDiffuse,center-smudge*2.).rgb*.09;
      float grazing=smoothstep(.8,8.,projected.w);
      float coverage=.21+.28*puddle+.21*grazing;
      coverage*=1.-smoothstep(27.,48.,projected.w);
      gl_FragColor=vec4(reflection*1.32,coverage);
      #include <colorspace_fragment>
    }`
  const draw = film.onBeforeRender
  let last = -1,
    oldYaw = 0
  film.onBeforeRender = (renderer, scene, camera) => {
    const t = mat.uniforms.clock.value
    const frequency = film.userData.refreshRate
    if (t >= last && t - last < 1 / frequency && Math.abs(camera.rotation.y - oldYaw) < 0.11) return
    oldYaw = camera.rotation.y
    last = t
    draw.call(film, renderer, scene, camera)
  }
  scene.add(film)
  return (time, quality) => {
    mat.uniforms.clock.value = time
    film.userData.refreshRate = quality === 2 ? 60 : 25
    film.visible = quality !== 0
  }
}
