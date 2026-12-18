import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import drifter from '../assets/drifter.glb'
import foreman from '../assets/foreman.glb'
import specter from '../assets/specter.glb'

const { sin, cos, atan2, acos, hypot, PI, max, min } = Math
const tau = PI * 2
const saturate = x => Math.min(1, Math.max(0, x))
const smooth = (a, b, t) => {
  const x = saturate((t - a) / (b - a))
  return x * x * (3 - 2 * x)
}
const mix = (a, b, w) => a + (b - a) * w
const templates = []
let loading, grit

function noiseTexture() {
  // All material variants share the same small, tileable noise texture.
  const n = new Uint8Array(256 * 256)
  let s = 1941
  for (let i = 0; i < n.length; i++) {
    s = (Math.imul(1664525, s) + 1013904223) | 0
    n[i] = s >>> 24
  }
  const tex = new THREE.DataTexture(n, 256, 256, THREE.RedFormat)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}

// Use rest coordinates so the finish follows the garment through deformation.
// The stains and patches vary per instance without duplicating texture memory.
function weather(material, seed, shade) {
  material.onBeforeCompile = shader => {
    shader.uniforms.grit = { value: grit }
    shader.uniforms.offset = { value: seed }
    shader.uniforms.cloth = { value: new THREE.Color(shade) }
    shader.vertexShader =
      'varying vec3 vBind;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBind = position;')
    shader.fragmentShader =
      `
            varying vec3 vBind;
            uniform sampler2D grit;
            uniform float offset;
            uniform vec3 cloth;
        ` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
            #include <map_fragment>
            vec2 cut = vBind.xy + vec2(0.61, -0.75) * vBind.z + vec2(offset);
            vec2 run = cut * vec2(.37,.105);
            float coarse = texture2D(grit,cut * .069).r;
            float patina = texture2D(grit,cut * .325).r;
            float scratch = texture2D(grit,cut * 1.53).r;
            float grime = coarse * .34 + patina * .30 + scratch * .36;
            float drip = texture2D(grit,run).r;
            float h = vBind.y;
            float raw = smoothstep(1.43,1.56,h);
            float x = abs(vBind.x);
            float hands = smoothstep(.30,.39,x);
            float feed = 1.-smoothstep(.0,.13,abs(h-1.544)+x*.46);
            float stain = grime + drip * .27 + max(feed*.20,hands*.15)
                + .10*smoothstep(1.13,1.36,h)*(1.-raw);
            float blood = smoothstep(.792,.935,stain);
            vec3 c = diffuseColor.rgb;
            float value = dot(c,vec3(.23,.63,.14));
            c = mix(c,vec3(value),.38);
            c *= mix(cloth,vec3(.86,1.,.98),max(raw,hands));
            vec3 rust = vec3(.136,.008,.004) * (.2+value*2.7);
            c = mix(c,rust,blood*.94);
            c *= clamp(.28+grime*1.10,.32,1.) * mix(.86,1.15,raw);
            diffuseColor.rgb=c;
        `
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
            #include <emissivemap_fragment>
            totalEmissiveRadiance += diffuseColor.rgb * .062;
        `
        )
  }
}

export function prepareUndead() {
  if (loading) return loading
  grit = noiseTexture()
  const loader = new GLTFLoader()
  loading = Promise.all(
    [drifter, foreman, specter].map(async (url, i) => {
      const { scene } = await loader.loadAsync(url)
      const mesh = scene.getObjectByName('Body')
      mesh.castShadow = true
      mesh.receiveShadow = true
      // Conservative bound covers strikes and falls, avoiding CPU skinning during culling.
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.82, 0), 1.58)
      mesh.material.roughness = 0.83
      // Avoid pulling normals from adjacent islands on the packed UV atlas.
      mesh.material.normalMap.generateMipmaps = false
      mesh.material.normalMap.minFilter = THREE.LinearFilter
      templates[i] = scene
    })
  )
  return loading
}

// Two glowing cores and their soft bloom drawn on a single head-local plane.
const eyePlane = new THREE.PlaneGeometry(0.245, 0.144)
