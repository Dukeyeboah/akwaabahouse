import { swatches, makeFinish, sampleMaps, targets } from './finishes.js'
import { createViewDetail, WallOccluder } from './view-detail.js'
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { WebGLPathTracer } from 'three-gpu-pathtracer/src/core/WebGLPathTracer.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js'
import assets from './house-assets.json'
const loadingMessage = (text) => {
  if (window.parent !== window) window.parent.postMessage({ progress: text }, location.origin)
}
loadingMessage('Loading garden and house materials…')
const pics = assets.pics,
  $ = (id) => document.getElementById(id),
  S = new T.Scene(),
  C = new T.PerspectiveCamera(68, 1, 0.025, 130),
  R = new T.WebGLRenderer({ antialias: true }),
  pi = Math.PI,
  s = Math.sin,
  c = Math.cos,
  V = T.Vector3
document.body.append(R.domElement)
R.setPixelRatio(Math.min(devicePixelRatio, 1.45, 2200 / innerWidth))
R.shadowMap.enabled = true
R.shadowMap.autoUpdate = false
R.shadowMap.needsUpdate = true
R.shadowMap.type = T.PCFSoftShadowMap
onresize = () => {
  C.aspect = innerWidth / innerHeight
  C.updateProjectionMatrix()
  R.setSize(innerWidth, innerHeight)
}
onresize()
function tex(type) {
  let a = document.createElement('canvas')
  a.width = a.height = 512
  let g = a.getContext('2d'),
    p = g.createImageData(512, 512)
  for (let i = 0; i < 262144; i++) {
    let x = i % 512,
      y = i >> 9,
      v = 230 + Math.random() * 23
    if (type == 1) v -= 15 * s(y * 0.6 + s(x * 0.03)) + 9 * s(y * 2 + x * 0.04) + (y % 64 < 3 ? 48 : 0)
    if (type == 2) v -= 24 * (s(x) * s(y) + 1)
    if (type == 3) v -= 45 * Math.random()
    p.data.set([v, v, v, 255], 4 * i)
  }
  g.putImageData(p, 0, 0)
  let t = new T.CanvasTexture(a)
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}
const loader = new GLTFLoader()
const modelLoad = Promise.all(assets.models.map(async (g) => (await loader.parseAsync(g, '')).scene))
let atlas = new T.TextureLoader().load(pics[6])
await atlas.image?.decode?.()
let im = new Image()
im.src = pics[6]
await im.decode()
let textures = [0, 1, 2, 3].map((i) => {
    let a = document.createElement('canvas')
    a.width = a.height = 600
    let g = a.getContext('2d')
    g.drawImage(im, 10 + (i % 2) * 627, 10 + Math.floor(i / 2) * 627, 605, 605, 0, 0, 600, 600)
    let t = new T.CanvasTexture(a)
    t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.MirroredRepeatWrapping
    t.anisotropy = 4
    t.repeat.setScalar([1, 1, 3, 4][i])
    return t
  }),
  mat = (color, i = 0, more = {}) =>
    new T.MeshStandardMaterial({
      color,
      map: textures[i],
      bumpMap: textures[i],
      bumpScale: 0.032,
      roughness: 0.77,
      ...more,
    }),
  earth = mat(0xfff7e5),
  wood = mat(0xefcea2, 1),
  reed = mat(0xfff6dd, 1),
  floor = mat(0xf4e6d5, 3, { roughness: 0.45 }),
  blue = mat(0x253657, 2),
  rust = mat(0xc65f30, 2),
  linen = mat(0xffead0, 2),
  dark = mat(0x242322),
  gold = mat(0xb88642),
  green = mat(0x357525),
  glow = new T.MeshBasicMaterial({ color: 0xffcf86 }),
  glass = mat(0x96dfea, 0, { transparent: true, opacity: 0.16, side: T.DoubleSide }),
  roof = new T.Group()
S.add(roof)
let env = await new RGBELoader().loadAsync(assets.env)
env.mapping = T.EquirectangularReflectionMapping
S.environment = env
S.environmentIntensity = 0.21
let maps = await Promise.all(
  pics
    .slice(8, 20)
    .concat(pics.slice(32, 53))
    .map(async (url, i) => {
      let t = await new T.TextureLoader().loadAsync(url)
      if (i % 3 == 0) t.colorSpace = T.SRGBColorSpace
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 4
      t.repeat.setScalar([1, 1, 2, 1][Math.floor(i / 3)] ?? 1)
      return t
    }),
)
// Finish maps are monochrome data except for albedo. Keep height fields in CPU memory.
const extras = await Promise.all(
  pics.slice(53).map(async (url, i) => {
    let t = await new T.TextureLoader().loadAsync(url)
    if (i === 1 || i === 5) t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 8
    return t
  }),
)
const scans = [[...maps.slice(0, 3), extras[0]], extras.slice(1, 5), extras.slice(5, 9)]
scans.push(scans[0])
const depthTiles = scans.map((a) => {
  let cv = document.createElement('canvas')
  cv.width = cv.height = 512
  let ctx = cv.getContext('2d')
  ctx.drawImage(a[3].image, 0, 0, 512, 512)
  let px = ctx.getImageData(0, 0, 512, 512).data
  return Uint8Array.from({ length: 512 * 512 }, (_, i) => px[4 * i])
})
const standardMix = () => ({
  scan: 0,
  method: 2,
  gain: 0.73,
  depth: 7,
  span: 1.55,
  tone: '#fff8ed',
  rough: 0.89,
})
function validMix(o) {
  return (
    o &&
    [0, 1, 2, 3].includes(o.scan) &&
    [0, 1, 2].includes(o.method) &&
    [o.depth, o.gain, o.span, o.rough].every(Number.isFinite) &&
    o.span > 0 &&
    o.span <= 12 &&
    o.depth >= 0 &&
    o.depth <= 65 &&
    /^#[0-9a-f]{6}$/i.test(o.tone)
  )
}
let recipe = standardMix(),
  testing = false
function lime(m, opt) {
  const a = scans[opt.scan],
    full = opt.method > 0
  m.map = a[0]
  m.normalMap = full ? a[1] : null
  m.roughnessMap = full ? a[2] : null
  m.aoMap = full ? a[2] : null
  m.aoMapIntensity = 0.42
  m.roughness = opt.rough
  m.normalScale.setScalar(opt.gain)
  m.userData.mineral = true
  m.userData.frequency = { value: 1 / opt.span }
  m.customProgramCacheKey = () => 'mineral-v3-' + [opt.method, opt.scan].join('-')
  m.onBeforeCompile = (sh) => {
    const freq = 'limeFrequency'
    sh.uniforms.limeFrequency = m.userData.frequency
    sh.uniforms.limePits = { value: scans[1][0] }
    sh.uniforms.limeBump = { value: scans[1][1] }
    sh.vertexShader =
      'varying vec3 limeXYZ;\n' +
      sh.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nlimeXYZ=(modelMatrix*vec4(transformed,1.)).xyz;',
      )
    sh.fragmentShader =
      'uniform float limeFrequency;uniform sampler2D limeBump;uniform sampler2D limePits;varying vec3 limeXYZ;\n' +
      sh.fragmentShader.replace(
        '#include <map_fragment>',
        `
 vec2 uvL=vMapUv*${freq};
 vec3 grainL=texture2D(map,uvL).rgb;
 vec2 broad=vec2(limeXYZ.x+.71*limeXYZ.z,limeXYZ.y-.23*limeXYZ.z);
 float cloudL=texture2D(map,broad*.241).r;
 float occludeL=1.-.30*exp(-max(0.,limeXYZ.y)*5.);
 float borderL=1.-.12*smoothstep(2.24,2.93,limeXYZ.y);
 float mineralL=dot(grainL,vec3(.36,.49,.15));
 diffuseColor.rgb*=${opt.scan === 0 ? '(.476+.83*grainL+.265*cloudL)' : opt.scan === 1 ? '(.33+1.32*mineralL+.16*cloudL)*mix(vec3(1.),grainL+.74,.21)' : '(.27+2.48*mineralL+.36*cloudL)*vec3(1.,.885,.762)'}*occludeL*borderL;
 ${full ? 'diffuseColor.rgb*=(.927+.31*texture2D(map,uvL*3.8+vec2(.31,.75)).r)*(.819+.679*texture2D(limePits,uvL*.94).r);' : ''}
 `,
      )
    if (opt.scan === 3) {
      sh.fragmentShader = sh.fragmentShader.replace(
        'vec2 uvL=vMapUv*' + freq + ';',
        'vec2 uvL=vMapUv*' + freq + ';',
      )
      let startL = sh.fragmentShader.indexOf('vec3 grainL='),
        endL = sh.fragmentShader.indexOf('#include <color_fragment>', startL)
      if (endL > startL)
        sh.fragmentShader =
          sh.fragmentShader.slice(0, startL) +
          `
 vec2 oldSurface=vec2(limeXYZ.x+limeXYZ.z,limeXYZ.y)*limeFrequency*1.55;
 vec3 fine=texture2D(map,oldSurface*.88).rgb;
 float chalk=texture2D(map,oldSurface*.24).r;
 float baseAO=1.-.34*exp(-max(0.,limeXYZ.y)*6.);
 float edge=1.-.14*smoothstep(2.2,2.9,limeXYZ.y);
 diffuseColor.rgb*=vec3(.98,.952,.94)*(.59+.42*fine.r+.19*chalk)*baseAO*edge;
 ` +
          sh.fragmentShader.slice(endL)
    }
    for (let chunk of ['normal_fragment_maps', 'roughnessmap_fragment', 'aomap_fragment']) {
      let code = T.ShaderChunk[chunk].replace(/v(NormalMap|RoughnessMap|AoMap)Uv/g, 'uvL')
      if (chunk === 'normal_fragment_maps' && full && opt.scan !== 3)
        code = code.replace(
          'mapN.xy *= normalScale;',
          'mapN.xy += .46*(texture2D(limeBump,uvL*.94).xy*2.-1.)+.35*(texture2D(normalMap,uvL*3.8+vec2(.31,.75)).xy*2.-1.); mapN.xy *= normalScale;',
        )
      sh.fragmentShader = sh.fragmentShader.replace('#include <' + chunk + '>', code)
    }
  }
  return m
}
const originalSurfaces = new WeakMap()
function relief(mesh, opt, amplitude = 1) {
  let g = mesh.geometry,
    att = g.attributes
  if (!originalSurfaces.has(g))
    originalSurfaces.set(g, { p: att.position.array.slice(), n: att.normal.array.slice() })
  let { p, n } = originalSurfaces.get(g),
    v = att.position,
    uv = att.uv,
    px = depthTiles[opt.scan],
    amp = opt.method === 2 ? opt.depth * 0.001 * amplitude : 0
  for (let j = 0; j < v.count; j++) {
    let i = 3 * j
    let a = Math.floor((512 * uv.getX(j)) / opt.span) & 511,
      b = Math.floor((-512 * uv.getY(j)) / opt.span) & 511
    let z = (px[a + b * 512] / 255 - 0.5) * amp * (att.rim ? att.rim.getX(j) : 1)
    v.setXYZ(
      j,
      p[i] + (n[i] * z) / mesh.scale.x,
      p[i + 1] + (n[i + 1] * z) / mesh.scale.y,
      p[i + 2] + (n[i + 2] * z) / mesh.scale.z,
    )
  }
  v.needsUpdate = true
  g.boundingBox = g.boundingSphere = null
  if (amp) g.computeVertexNormals()
  else {
    att.normal.array.set(n)
    att.normal.needsUpdate = true
  }
}
// Bend box faces to a common radius. Keep jambs at exact angular endpoints.
function contour(o, radius, angle, dense = true) {
  let sx = o.scale.x,
    sy = o.scale.y,
    sz = o.scale.z
  let density = sz === 0.1 ? 19 : 26
  let nx = dense ? Math.max(8, Math.ceil(sx * K * density)) : 6,
    ny = dense ? Math.max(5, Math.ceil(sy * (density - 1))) : 1,
    nz = sz > sx && dense ? Math.ceil(sz * K * density) : 1
  let g = (o.geometry = new T.BoxGeometry(1, 1, 1, nx, ny, nz)),
    p = g.attributes.position,
    n = g.attributes.normal
  let rim = new T.BufferAttribute(new Float32Array(p.count), 1)
  for (let j = 0; j < p.count; j++) {
    let x = p.getX(j),
      y = p.getY(j),
      z = p.getZ(j)
    let width = sz > sx ? z : x,
      side = sz > sx ? n.getX(j) : n.getZ(j)
    rim.setX(
      j,
      Math.abs(side) * Math.min(1, Math.max(0, Math.min(0.5 - Math.abs(width), 0.5 - Math.abs(y)) * 28)),
    )
    if (radius) {
      let a = x * angle,
        b = radius + z * sz
      p.setXYZ(j, (b * s(a)) / sx, y, (b * c(a) - radius) / sz)
      let X = n.getX(j),
        Z = n.getZ(j)
      n.setXYZ(j, X * c(a) + Z * s(a), n.getY(j), -X * s(a) + Z * c(a))
    }
  }
  g.setAttribute('rim', rim)
  o.userData.curve = radius
  o.userData.arc = angle
  return o
}

function finish(m, i, col, str, rough) {
  m.map = i == 2 ? textures[2] : maps[3 * i]
  m.color.set(col)
  m.bumpMap = null
  m.normalMap = maps[3 * i + 1]
  m.normalScale.setScalar(str)
  m.roughnessMap = maps[3 * i + 2]
  m.roughness = rough
  m.aoMap = maps[3 * i + 2]
  m.aoMapIntensity = 0.7
}
finish(earth, 0, 0xfff8ed, 0.48, 1)
finish(wood, 1, 0xffdcac, 0.6, 0.85)
finish(reed, 1, 0xffedcc, 0.55, 0.95)
finish(floor, 3, 0xffdeb7, 0.33, 0.52)
for (let m of [blue, rust, linen]) finish(m, 2, m.color, 0.52, 1)
function wash(m, tint, power, base) {
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `vec4 albedo=texture2D(map,vMapUv); float tone=dot(albedo.rgb,vec3(.30,.58,.12)); diffuseColor.rgb=vec3(${tint})*(${base}+pow(tone,${power}));`,
    )
  }
  m.customProgramCacheKey = () => tint
}
wash(earth, '0.98,0.88,0.755', 1.4, 0.76)
earth.normalScale.setScalar(0.071)
earth.aoMapIntensity = 0.17
wash(wood, '0.82,0.42,0.16', 0.55, 0.16)
wash(reed, '0.98,0.62,0.30', 0.57, 0.25)
wash(floor, '0.90,0.69,0.44', 1.2, 0.36)
floor.aoMapIntensity = 0.22
floor.normalScale.setScalar(0.08)
floor.roughness = 0.34
const china = new T.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.21 }),
  brass = mat(0xf9ddaa, 0, { metalness: 0.34, roughness: 0.26 }),
  pods = [],
  podL = [],
  doors = []
const clear = new T.MeshPhysicalMaterial({
  color: 0xb3dfea,
  roughness: 0.06,
  metalness: 0.22,
  transparent: true,
  opacity: 0.092,
  depthWrite: false,
  side: T.DoubleSide,
  envMapIntensity: 0.86,
})
const worlds = (m, bamboo) => {
  m.customProgramCacheKey = () => (bamboo ? 'cane' : 'limestone')
  m.onBeforeCompile = (sh) => {
    sh.vertexShader =
      'varying vec3 worldPos;\n' +
      sh.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nworldPos=(modelMatrix*vec4(transformed,1.)).xyz;',
      )
    sh.fragmentShader =
      'varying vec3 worldPos;\n' +
      sh.fragmentShader.replace(
        '#include <map_fragment>',
        bamboo
          ? `
vec3 grain=texture2D(map,vMapUv*vec2(1.,2.1)).rgb;
float joint=abs(fract(vMapUv.y*5.0+.1)-.5);
float fibre=sin(vMapUv.x*1050.+grain.r*4.);
diffuseColor.rgb=vec3(.83,.41,.13)*(.27+grain.r*.97+.033*fibre-.18*exp(-joint*64.));`
          : `
vec2 p=vec2(worldPos.x+worldPos.z,worldPos.y);
vec3 fine=texture2D(map,p*.88).rgb;
float chalk=texture2D(map,p*.24).r;
float baseAO=1.-.34*exp(-max(0.,worldPos.y)*6.);
float edge=1.-.14*smoothstep(2.2,2.9,worldPos.y);
diffuseColor.rgb=vec3(.98,.902,.806)*(.59+.42*fine.r+.19*chalk)*baseAO*edge;`,
      )
  }
}
worlds(earth, false)
worlds(reed, true)
earth.normalScale.setScalar(0.49)
reed.normalScale.setScalar(0.42)
wood.onBeforeCompile = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace(
    '#include <map_fragment>',
    `vec3 oak=texture2D(map, vMapUv).rgb;
float bands=sin(132.*vMapUv.y+sin(vMapUv.x*11.)*.85+oak.r*12.);
diffuseColor.rgb=vec3(.77,.35,.102)*(.225+oak.r*1.05+bands*.042);`,
  )
}
wood.normalScale.setScalar(0.55)
wood.roughness = 0.71
const reflections = []
loadingMessage('Placing furniture and plants…')
const library = await modelLoad
function model(source, x, y, z, height, angle = 0) {
  let holder = new T.Group(),
    clone = source.clone()
  let bounds = new T.Box3().setFromObject(clone),
    size = bounds.getSize(new V()),
    center = bounds.getCenter(new V())
  clone.position.sub(new V(center.x, bounds.min.y, center.z))
  holder.add(clone)
  holder.position.set(x, y, z)
  holder.rotation.y = angle
  let f = height / size.y
  holder.scale.set(f / K, f, f / K)
  holder.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true
      o.receiveShadow = true
      o.material.side = T.DoubleSide
    }
  })
  parent.add(holder)
  return holder
}

let parent = S,
  blocks = [],
  boxG = new T.BoxGeometry(),
  ballG = new T.SphereGeometry(1, 36, 22),
  cyG = new T.CylinderGeometry(1, 1, 1, 24),
  midCy = new T.CylinderGeometry(1, 1, 1, 68),
  largeCy = new T.CylinderGeometry(1, 1, 1, 192)
function obj(g, m, x, y, z, w = 1, h = 1, d = 1) {
  let o = new T.Mesh(g, m)
  o.position.set(x, y, z)
  o.scale.set(w, h, d)
  o.castShadow = o.receiveShadow = !m.transparent
  parent.add(o)
  return o
}
function soft(m, x, y, z, w, h, d, r = 0.055) {
  return obj(new RoundedBoxGeometry(w, h, d, 6, r), m, x, y, z)
}
let box = (...a) => obj(boxG, ...a),
  ball = (...a) => obj(ballG, ...a),
  cy = (m, x, y, z, r, h) => obj(r > 0.9 ? largeCy : r > 0.088 ? midCy : cyG, m, x, y, z, r, h, r)
function group(a, x = 0, z = 0) {
  let g = new T.Group()
  g.rotation.y = a
  g.position.set(x, 0, z)
  parent.add(g)
  parent = g
  return g
}
function beam(m, a, b, r) {
  let A = new V(...a),
    B = new V(...b),
    o = cy(m, ...A.clone().lerp(B, 0.5).toArray(), r, A.distanceTo(B))
  o.quaternion.setFromUnitVectors(new V(0, 1, 0), B.sub(A).normalize())
  return o
}
function block(x, z, w, d) {
  parent.updateWorldMatrix(true, false)
  let v = parent.localToWorld(new V(x, 0, z)),
    q = new T.Quaternion()
  parent.getWorldQuaternion(q)
  let scale = parent.getWorldScale(new V())
  blocks.push([v.x, v.z, (w * scale.x) / 2, (d * scale.z) / 2, 2 * Math.atan2(q.y, q.w)])
}
let items = [],
  wallParts = [],
  rugs = []
function grab(label, fn) {
  let n = S.children.length,
    b = blocks.length
  fn()
  parent = S
  let nodes = S.children.slice(n),
    bounds = blocks.slice(b),
    root = new T.Group(),
    center = new V()
  for (let o of nodes) root.add(o)
  let bb = new T.Box3().setFromObject(root)
  bb.getCenter(center)
  center.y = 0
  for (let o of nodes) o.position.sub(center)
  root.position.copy(center)
  S.add(root)
  let it = { label, root, center, bounds, orig: bounds.map((v) => v.slice()) }
  items.push(it)
  root.userData.item = it
}
let carpet = await new T.TextureLoader().loadAsync(pics[28])
carpet.colorSpace = T.SRGBColorSpace
carpet.anisotropy = 8
let palettes = [0, 1, 2].map((i) => {
  let m = linen.clone()
  m.map = carpet
  m.color.set(0xffffff)
  m.onBeforeCompile = (sh) =>
    (sh.fragmentShader = sh.fragmentShader.replace(
      '#include <map_fragment>',
      '#include <map_fragment>\n' +
        [
          '',
          'diffuseColor.rgb=diffuseColor.bgr;',
          'diffuseColor.rgb=diffuseColor.brg*vec3(1.,.8,1.15);',
        ][i],
    ))
  m.customProgramCacheKey = () => String(i)
  return m
})
palettes.push(linen)
function kilim(w, d) {
  let o = box(palettes[0], 0, 0.017, 0, w, 0.018, d)
  rugs.push(o)
  for (let sign of [-1, 1]) box(linen, sign * (w / 2 + 0.013), 0.013, 0, 0.025, 0.009, d * 0.99)
}
function makeWall(x, z, w, d, h = 2.85) {
  let round = z === 5.15 ? pi / 32 : d === 0.1 ? pi / 16 : 0
  wallParts.push(contour(box(earth, x, h / 2, z, w, h, d), round ? z : 0, round))
  block(x, z, w, d)
}
function frame(i, x, y, z, w, a = 0) {
  return
  let old = parent
  group(a, x, z)
  parent.scale.x = 1 / K
  let h = w * ([1, 1.33, 1, 0.56, 1, 1][i] ?? 1)
  box(dark, 0, y, 0, w + 0.04, h + 0.04, 0.045)
  let t = new T.TextureLoader().load(pics[i])
  t.colorSpace = T.SRGBColorSpace
  obj(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t }), 0, y, 0.024)
  parent = old
}
let foliage = Array.from({ length: 5 }, (_, i) => {
  let a = document.createElement('canvas')
  a.width = 256
  a.height = 512
  let g = a.getContext('2d'),
    gr = g.createLinearGradient(0, 0, 248, 54)
  gr.addColorStop(0, '#779832')
  gr.addColorStop(0.47, '#355f15')
  gr.addColorStop(0.5, '#a3ba48')
  gr.addColorStop(0.52, '#527b1a')
  gr.addColorStop(1, '#94bc46')
  g.fillStyle = gr
  g.fillRect(0, 0, 256, 512)
  for (let j = 0; j < 340; j++) {
    g.strokeStyle = j % 3 ? '#15290838' : '#cce57066'
    g.beginPath()
    g.moveTo(128, j * 2)
    g.quadraticCurveTo(177, j * 2 - 32, 258, j * 2 - 92)
    g.moveTo(128, j * 2)
    g.quadraticCurveTo(84, j * 2 - 35, 0, j * 2 - 86)
    g.stroke()
  }
  let t = new T.CanvasTexture(a)
  t.colorSpace = T.SRGBColorSpace
  return new T.MeshStandardMaterial({
    map: t,
    bumpMap: t,
    bumpScale: 0.012,
    side: T.DoubleSide,
    roughness: 0.44,
    color: [0xdde596, 0x83af78, 0xffef94, 0xc5d079, 0x94b67d][i],
  })
})
const K = 2.15,
  A = 1.9537703259,
  B = 0.964
function fit(x, z) {
  let root = parent,
    g = group(0, x, z)
  g.scale.set(1 / K, 1, 1 / K)
  group(0, -x, -z)
  return root
}
function fabric(colors) {
  let a = document.createElement('canvas')
  a.width = 512
  a.height = 512
  let g = a.getContext('2d')
  for (let j = 0; j < 16; j++)
    for (let i = 0; i < 16; i++) {
      let x = i * 32,
        y = j * 32
      g.fillStyle = colors[(Math.floor(j / 3) + Math.floor(i / 4)) % 3]
      g.fillRect(x, y, 32, 32)
      g.fillStyle = colors[3]
      if (j % 4 == 0) {
        for (let l = 0; l < 4; l++) g.fillRect(x, y + 8 * l, 32, 2)
      } else {
        g.beginPath()
        g.moveTo(x + 16, y + 2)
        g.lineTo(x + 29, y + 16)
        g.lineTo(x + 16, y + 30)
        g.lineTo(x + 3, y + 16)
        g.fill()
        g.fillStyle = colors[0]
        g.fillRect(x + 11, y + 10, 10, 11)
      }
    }
  let t = new T.CanvasTexture(a)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(2, 1)
  let m = linen.clone()
  m.map = t
  m.color.set(0xffffff)
  return m
}
let kente = fabric(['#922e0c', '#c0651c', '#813219', '#ffc461']),
  indigo = fabric(['#163051', '#223f60', '#102446', '#fff5db'])
function drape(m) {
  let g = new T.PlaneGeometry(1, 1, 92, 60),
    p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 2.22,
      z = p.getY(i) * 1.32 - 0.53,
      drop = Math.max(0, Math.abs(x) - 0.792),
      end = Math.max(0, -z - 1)
    p.setXYZ(
      i,
      Math.sign(x) * (Math.min(0.792, Math.abs(x)) + 0.06 * (1 - Math.exp(-drop * 30))),
      0.682 - drop - end + 0.009 * s(29 * x + 4 * z) + 0.004 * s(43 * z + 12 * x),
      Math.max(-1, z) - 0.058 * (1 - Math.exp(-end * 32)),
    )
  }
  g.computeVertexNormals()
  m.side = T.DoubleSide
  obj(g, m, 0, 0, 0)
}
function vase(x, y, z) {
  let q = [
    [0.01, 0],
    [0.094, 0],
    [0.125, 0.08],
    [0.103, 0.17],
    [0.046, 0.205],
    [0.047, 0.248],
  ].map((v) => new T.Vector2(...v))
  obj(new T.LatheGeometry(q, 32), floor, x, y, z)
  for (let i = 0; i < 7; i++) {
    let t = i * 2.4
    let a = x + 0.12 * s(t),
      b = z + 0.12 * c(t),
      h = y + 0.37 + 0.08 * c(i)
    beam(green, [x, y + 0.16, z], [a, h, b], 0.004)
    let o = ball(i % 3 ? green : rust, a, h, b, 0.033, 0.135, 0.013)
    o.rotation.order = 'YXZ'
    o.rotation.y = t
    o.rotation.x = 0.6
  }
}
function plant(x, z, k) {
  let old = parent
  if (x || z) {
    model(library[Math.abs(x) > 5 ? 1 : 0], x, 0, z, k * 1.39, x * 2)
    return
  }
  group(0, x, z)
  parent.scale.setScalar(k)
  let form = [
    [0.01, 0],
    [0.21, 0],
    [0.275, 0.027],
    [0.35, 0.102],
    [0.393, 0.23],
    [0.395, 0.31],
    [0.38, 0.323],
    [0.35, 0.31],
    [0.345, 0.26],
  ].map((v) => new T.Vector2(...v))
  tag(legacy, obj(new T.LatheGeometry(form, 64), mat(0xeacfa7, 3), 0, 0, 0))
  tag(forms, obj(potGeo, floor, 0, 0, 0))
  cy(dark, 0, 0.272, 0, 0.35, 0.03)
  for (let i = 0; i < 22; i++) {
    let a = i * 2.4,
      b = i < 11,
      l = b ? 0.05 + (0.08 * (i % 7)) / 7 : 0.055 + (0.089 * (i % 11)) / 11,
      h = b ? 0.53 + 0.29 * c(i * 2.1) ** 2 : 0.452 + 0.105 * s(i * 2.1) ** 2,
      X = l * s(a),
      Z = l * c(a)
    beam(green, [X * 0.55, 0.28, Z * 0.55], [X, h, Z], 0.004)
    let geo = new T.PlaneGeometry(1, 1, 12, 22),
      pos = geo.attributes.position
    for (let j = 0; j < pos.count; j++) {
      let u = pos.getX(j),
        v = pos.getY(j) + 0.5
      pos.setXYZ(
        j,
        u * (b ? 0.21 : 0.125) * Math.pow(Math.max(0, s(pi * v)), b ? 0.76 : 0.54),
        v * (b ? 0.54 : 0.232),
        (0.124 + 0.056 * c(a)) * v * v + 0.07 * Math.abs(u) + 0.013 * s(v * 22 + i) * u,
      )
    }
    geo.computeVertexNormals()
    let o = obj(geo, foliage[i % 5], X, h, Z)
    o.rotation.order = 'YXZ'
    o.rotation.y = a
    o.rotation.x = b ? 1.31 - h * 1.45 : 0.45 + 0.39 * s(i) ** 2
    o.rotation.z = 0.28 * s(i)
  }
  for (let i = 0; i < 4; i++) {
    let f = library[3].children[i]
    model(f, 0.163 * s(i * 1.57), 0.303, 0.163 * c(i * 1.57), 0.284, i * 1.57)
  }
  parent = old
}
// Sample signed-distance functions once. Surface nets average grid-edge zero crossings.
function field(lo, hi, steps, fn) {
  const [nx, ny, nz] = steps.map((n) => n + 1),
    inc = [1, nx, nx * ny],
    N = nx * ny * nz,
    di = lo.map((v, k) => (hi[k] - v) / steps[k]),
    dist = new Float32Array(N),
    cells = new Int32Array(N).fill(-1),
    xyz = [],
    uv = [],
    tri = []
  for (let z = 0, i = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++)
        dist[i++] = fn(lo[0] + x * di[0], lo[1] + y * di[1], lo[2] + z * di[2])
  let dc = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1]
  for (let z = 0; z < nz - 1; z++)
    for (let y = 0; y < ny - 1; y++)
      for (let x = 0; x < nx - 1; x++) {
        let i = x + y * nx + z * nx * ny,
          mask = 0
        for (let j = 0; j < 8; j++) if (dist[i + dc[j]] < 0) mask |= 1 << j
        if (!mask || mask === 255) continue
        let p = [0, 0, 0],
          n = 0
        for (let j = 0; j < 8; j++)
          for (let a = 0; a < 3; a++) {
            if (j & (1 << a)) continue
            let v = dist[i + dc[j]],
              w = dist[i + dc[j] + inc[a]]
            if (v < 0 === w < 0) continue
            for (let h = 0; h < 3; h++) p[h] += (j >> h) & 1
            p[a] += v / (v - w)
            n++
          }
        let id = (cells[i] = xyz.length / 3)
        let X = lo[0] + (x + p[0] / n) * di[0],
          Y = lo[1] + (y + p[1] / n) * di[1],
          Z = lo[2] + (z + p[2] / n) * di[2]
        xyz.push(X, Y, Z)
        uv.push(X + 0.36 * Z, Y + 0.48 * Z)
        for (let a = 0; a < 3; a++) {
          if (dist[i] < 0 === dist[i + inc[a]] < 0) continue
          let u = inc[(a + 1) % 3],
            v = inc[(a + 2) % 3],
            b = cells[i - u],
            d = cells[i - v],
            e = cells[i - u - v]
          if (Math.min(b, d, e) < 0) continue
          if (dist[i] < 0) tri.push(id, b, e, id, e, d)
          else tri.push(id, d, e, id, e, b)
        }
      }
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(tri)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}
const abs = Math.abs,
  mn = Math.min,
  mx = Math.max
function join(a, b, h) {
  return mn(a, b) - mx(h - abs(a - b), 0) ** 2 / (4 * h)
}
function edge(a, b, r) {
  a += r
  b += r
  return Math.hypot(mx(0, a), mx(0, b)) + mn(0, mx(a, b)) - r
}
function roundRect(x, y, w, h, r) {
  return edge(abs(x) - w, abs(y) - h, r)
}
function arcD(x, y) {
  return Math.hypot(x, mx(0, y - 1.78))
}
const makeArch = (level) =>
  field(
    [-1.14, -0.09, -0.3],
    [1.14, 2.96, 0.3],
    [
      [130, 170, 34],
      [84, 108, 24],
      [64, 86, 18],
    ][level],
    (x, y, z) => {
      let r = arcD(x, y),
        D = edge(abs(r - 0.891) - 0.172, abs(z) - 0.202, 0.059)
      return mx(y * 0 - 0.032 - y, join(D, Math.hypot(r - 0.776, abs(z) - 0.191) - 0.038, 0.025))
    },
  )
const archGeo = makeArch(0)
// The two alternating apothems are slightly different. Compute each skin's
// intersection and setback, so the diagonal returns meet the flat walls tangentially.
const cardinal = 1.43 * A,
  diagonal = 1.45 * A,
  wallTop = 3.53
function corner(t) {
  const a = cardinal + (t * 0.142) / K,
    b = diagonal + t * 0.07
  const radius = 0.17 + t * 0.07,
    setback = radius * Math.tan(pi / 8)
  return {
    flat: Math.SQRT2 * b - a - setback,
    turn: Math.SQRT2 * a - b - setback,
    radius,
  }
}
// The sculpted arch covers the cut edge. Leave the two ends open, with
// no overlapping end caps or rounded bevels to cast a seam in the plaster.
function makeJamb() {
  const shape = new T.Shape()
  shape.moveTo(-2.5, 0)
  shape.lineTo(-0.943, 0)
  shape.lineTo(-0.943, 1.78)
  shape.absarc(0, 1.78, 0.943, pi, 0, true)
  shape.lineTo(0.943, 0)
  shape.lineTo(2.5, 0)
  shape.lineTo(2.5, wallTop)
  shape.lineTo(-2.5, wallTop)
  shape.closePath()
  const g = new T.ExtrudeGeometry(shape, { depth: 0.284, curveSegments: 48, bevelEnabled: false })
  g.translate(0, 0, -0.142)
  const { position: p, uv, normal: n } = g.attributes
  const ids = []
  for (let j = 0; j < p.count; j++) {
    if (abs(n.getX(j)) > 0.99 && abs(p.getX(j)) > 2) continue
    if (abs(p.getX(j)) > 2) p.setX(j, Math.sign(p.getX(j)) * K * corner(Math.sign(p.getZ(j))).flat)
    uv.setXY(j, p.getX(j), p.getY(j))
    ids.push(j)
  }
  g.clearGroups()
  g.setIndex(ids)
  g.computeBoundingSphere()
  return g
}
const jambGeo = makeJamb()
function roundedReturn(o) {
  o.userData.roundedReturn = true
  const g = o.geometry
  const { position: p, normal: n } = g.attributes
  const edge = g.groups[2].start
  g.setIndex(Array.from(g.index.array.subarray(edge)))
  g.clearGroups()
  // Use 12 strips per bend, even along the small inside radius.
  const width = g.parameters.widthSegments / 2
  for (let j = 0; j < p.count; j++) {
    const side = Math.sign(p.getX(j)),
      u = abs(p.getX(j)) * 2 * width
    const { turn, radius } = corner(2 * p.getZ(j))
    const angle = (mx(0, u - width + 12) * pi) / 48
    p.setX(j, (side * (turn * mn(1, u / (width - 12)) + radius * s(angle))) / o.scale.x)
    p.setZ(j, p.getZ(j) + (radius * (c(angle) - 1)) / o.scale.z)
    if (abs(n.getZ(j)) > 0.5) {
      const k = n.getZ(j)
      n.setXYZ(j, side * k * s(angle) * o.scale.x, 0, k * c(angle) * o.scale.z)
    }
  }
  g.normalizeNormals()
}
const plinthGeo = field([-1.02, -0.045, -1.21], [1.02, 0.53, 1.21], [104, 36, 120], (x, y, z) => {
  let foot = edge(roundRect(x, z, 0.715, 0.921, 0.18), abs(y - 0.136) - 0.132, 0.062)
  let rim = edge(roundRect(x, z, 0.89, 1.078, 0.214), abs(y - 0.337) - 0.118, 0.07)
  return join(foot, rim, 0.086)
})
const headGeo = field([-1.14, 0.045, -0.18], [1.14, 1.5, 0.21], [164, 94, 30], (x, y, z) => {
  let h = 1.342 - 0.226 * x * x
  let shape = edge(
    roundRect(x, y - h * 0.5 - 0.035, 1.052, h * 0.5 - 0.073, 0.19),
    abs(z) - 0.092,
    0.068,
  )
  return shape + 0.0075 * c(75 * x) * mx(0, -z / 0.15)
})
const standGeo = field([-0.32, -0.042, -0.32], [0.32, 0.62, 0.32], [74, 79, 74], (x, y, z) => {
  let r = Math.hypot(x, z),
    a = Math.atan2(z, x)
  let post = edge(
    r - 0.141 - 0.104 * c(y * 6.04) ** 2 + 0.009 * c(20 * a),
    abs(y - 0.253) - 0.243,
    0.024,
  )
  return join(post, edge(r - 0.291, abs(y - 0.502) - 0.035, 0.022), 0.05)
})
const potGeo = field([-0.49, -0.05, -0.49], [0.49, 0.41, 0.49], [110, 68, 110], (x, y, z) => {
  let r = Math.hypot(x, z),
    a = Math.atan2(z, x)
  let hull = edge(
    r - 0.247 - 0.203 * Math.sqrt(mx(0, 1 - ((y - 0.31) / 0.335) ** 2)),
    abs(y - 0.166) - 0.157,
    0.048,
  )
  return mx(hull + 0.007 * c(a * 32 + y * 4), -edge(r - 0.35, 0.224 - y, 0.032))
})
const bands = new T.MeshStandardMaterial({ color: 0xb17c37, metalness: 0.55, roughness: 0.34 }),
  opal = new T.MeshStandardMaterial({ color: 0xffdaa0, emissive: 0xffb955, emissiveIntensity: 1.15 })
const legacy = [],
  forms = [],
  highlights = [],
  lamps = []
function tag(list, o) {
  list.push(o)
  return o
}
function archStrip(r, z, m, t) {
  let pts = [new V(-r, 0.04, z)]
  for (let j = 0; j <= 54; j++) {
    let a = (pi * j) / 54
    pts.push(new V(-r * c(a), 1.78 + r * s(a), z))
  }
  pts.push(new V(r, 0.04, z))
  return obj(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 150, t, 7, false), m, 0, 0, 0)
}
for (let j = 0; j < 4; j++) {
  group((j * pi) / 2)
  group(0, 0, 1.43 * A)
  parent.scale.set(1 / K, 1, 1 / K)
  obj(jambGeo, earth, 0, 0, 0)
  obj(archGeo, earth, 0, 0, 0)
  for (let d of [-1, 1]) {
    archStrip(0.914, d * 0.206, bands, 0.013)
    archStrip(0.846, d * 0.205, opal, 0.009)
  }
  parent = S
}

for (let i = 0; i < 4; i++) {
  let l = tag(lamps, new T.PointLight(0xffcd86, 1.34, 3.04))
  l.position.set(1.71 * s((i * pi) / 2), 2.32, 1.71 * c((i * pi) / 2))
  S.add(l)
}

let lawn = await Promise.all(
  pics.slice(29, 32).map(async (src, i) => {
    let t = await new T.TextureLoader().loadAsync(src)
    if (!i) t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.repeat.setScalar(62)
    return t
  }),
)
let leaf = mat(0x79a634),
  grass = new T.MeshStandardMaterial({
    map: lawn[0],
    normalMap: lawn[1],
    roughnessMap: lawn[2],
    color: 0xafcf83,
    roughness: 0.99,
    envMapIntensity: 0.24,
  })
cy(grass, 0, -0.13, 0, 48, 0.18)
cy(floor, 0, -0.04, 0, 5.32, 0.08).userData.surface = 1
function mask(x, z, y, a, id) {
  return
  let old = parent
  group(a, x, z)
  fit(0, 0)
  let root = group(0)
  root.position.y = y
  let m = id ? wood : dark
  ball(m, 0, 0.035, 0, 0.239, 0.431, 0.1)
  obj(new T.OctahedronGeometry(1), m, 0, -0.133, 0.022, 0.193, 0.384, 0.107)
  for (let d of [-1, 1]) {
    let t = obj(new T.TorusGeometry(0.077, 0.009, 8, 32), brass, d * 0.098, 0.082, 0.107)
    t.scale.y = 0.64
    ball(china, d * 0.098, 0.082, 0.105, 0.068, 0.025, 0.01)
    ball(dark, d * 0.098, 0.082, 0.115, 0.026, 0.024, 0.009)
    beam(brass, [d * 0.012, 0.15, 0.119], [d * 0.203, 0.214, 0.069], 0.014)
    for (let j = 0; j < 4; j++)
      beam(
        j % 2 ? brass : rust,
        [d * 0.057, -0.056 - 0.049 * j, 0.114],
        [d * (0.19 - 0.012 * j), 0.002 - 0.051 * j, 0.067],
        0.011,
      )
    for (let k = 0; k < 3; k++)
      beam(
        k == 1 ? brass : m,
        [d * (0.052 + k * 0.05), 0.31, 0.041],
        [d * (0.065 + k * 0.086), 0.557 - 0.043 * k, 0.049],
        0.025,
      )
  }
  obj(new T.OctahedronGeometry(1), brass, 0, 0.006, 0.135, 0.044, 0.19, 0.055)
  ball(rust, 0, -0.243, 0.1, 0.077, 0.023, 0.022)
  parent = old
}

// The partitions are single continuous wall meshes. Work in the local divider frame.
const innerR = 1.4 * A,
  ceilingY = (r) => 4.69 - (0.76 * (r - innerR)) / (5.57 - innerR)
// Use only opaque rectangles known to lie inside the finished plaster.
// Leave the arches, clerestories, patio doors and all pod entrances unobstructed.
const blockers = []
function occluder(ax, az, bx, bz, height) {
  parent.updateWorldMatrix(true, false)
  const world = (x, z) => parent.localToWorld(new V(x, 0, z)).multiplyScalar(K)
  blockers.push(new WallOccluder(world(ax, az), world(bx, bz), height))
}
function solidPartition(i) {
  const d = (i % 2 ? -1 : 1) * 0.259,
    pivot = 1.45 * A
  const o = contour(box(earth, 0, 2.3, 3.55, 0.135, 4.6, 2.9), 0, 0)
  const geo = o.geometry,
    pos = geo.attributes.position
  for (let j = 0; j < pos.count; j++) {
    let X = pos.getX(j) * 0.135,
      t = pos.getZ(j) + 0.5,
      k = pos.getY(j) + 0.5
    const start = (0.07 + X * s(d)) / c(d),
      across = X - pivot * s(d)
    const end = (R) => Math.sqrt(R * R - across * across) - pivot * c(d)
    // A level shoulder lands on the sill. The outer tip stays inside both
    // glazing layers, behind a bronze closure, even at the oblique corners.
    const rows = geo.parameters.heightSegments
    const row = Math.round(k * rows),
      sill = Math.round(0.68 * rows)
    const upper = row > sill
    const reach = start + (end(upper ? 5.096 : 5) - start) * t
    const top = ceilingY(Math.hypot(across, reach + pivot * c(d)))
    const Y = upper ? 2.85 + ((top - 2.85) * (row - sill - 1)) / (rows - sill - 1) : (2.85 * row) / sill
    pos.setY(j, Y / 4.6 - 0.5)
    pos.setZ(j, (reach + pivot - 3.55) / 2.9)
  }
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  wallParts.push(o)
  occluder(0, pivot + 0.08, 0, 4.98, 3.97)
  block(0, (pivot + 0.075 + 5.04) / 2, 0.135, 5.04 - pivot - 0.075)
}

function cutAngle(i, radius, lateral = 0) {
  const d = (i % 2 ? -1 : 1) * 0.259
  return pi / 4 + (i * pi) / 2 + d + Math.asin((lateral - diagonal * s(d)) / radius)
}
// Interrupt the light channels at both sides of each divider.
function splitRail(r, y, tube, material) {
  for (let i = 0; i < 4; i++) {
    const start = cutAngle(i, r, 0.0675),
      end = cutAngle(i + 1, r, -0.0675)
    const arc = end - start
    const geo = new T.TorusGeometry(r, tube, 10, Math.ceil(arc * 44), arc)
    obj(geo, material, 0, y, 0).rotation.set(pi / 2, 0, pi / 2 - end)
  }
}
function divider(i) {
  let a = pi / 4 + (i * pi) / 2,
    t = i % 2 ? -0.259 : 0.259
  group(a)
  group(t, 0, 1.45 * A)
  group(0, 0, -1.45 * A)
}
for (let i = 0; i < 4; i++) {
  let a = (i * pi) / 2
  group(a)
  for (let j = -8; j <= 7; j++) {
    let old = parent
    group((j * pi) / 32)
    contour(box(wood, 0, 2.811, 5.12, 0.534, 0.081, 0.21), 5.12, pi / 32, false)
    parent = old
  }
  cy(floor, i % 2 ? -1.04 : 0, -0.046, 5.18, i % 2 ? 2.59 : 3.14, 0.08).userData.surface = 8
  for (const side of [-1, 1]) occluder(side * 0.455, cardinal, side * 1.11, cardinal, wallTop - 0.02)
  let solidStart
  function endRun(last) {
    // Each chord stays within the wall thickness, even at its midpoint.
    while (solidStart != null && solidStart <= last) {
      const stop = mn(last, solidStart + 3)
      const a = ((solidStart - 0.49) * pi) / 32,
        b = ((stop + 0.49) * pi) / 32
      occluder(5.16 * s(a), 5.16 * c(a), 5.16 * s(b), 5.16 * c(b), 2.83)
      solidStart = stop + 1
    }
    solidStart = undefined
  }
  for (let j = -8; j <= 7; j++) {
    let t = (j * pi) / 32
    if (
      (i % 2 ? j == 4 || j == 5 : j == 5 || j == 6) ||
      (i % 2 ? j >= -3 && j <= 2 && j != 0 : Math.abs(j) < 3)
    ) {
      endRun(j - 1)
      let old = parent
      group(t)
      contour(box(earth, 0, 2.57, 5.15, 0.52, 0.56, 0.3), 5.15, pi / 32)
      parent = old
      continue
    }
    solidStart ??= j
    let old = parent
    group(t)
    makeWall(0, 5.15, 0.52, 0.3)
    contour(box(wood, 0, 0.055, 4.99, 0.51, 0.11, 0.035), 4.99, pi / 32, false)
    parent = old
  }
  endRun(7)
  parent = S
  divider(i)
  solidPartition(i)
  parent = S
  group(a + pi / 4)
  makeWall(0, diagonal, 1.169 * A, 0.14, wallTop)
  roundedReturn(wallParts.at(-1))
  occluder(-1.02, diagonal, 1.02, diagonal, wallTop - 0.02)
  if (i === 1 || i === 2) {
    let face = 1.45 * A - 0.07
    let spot = new T.SpotLight(0xffcf90, 6.2, 3.95, 0.946, 0.92)
    spot.position.set(0, 3.086, face - 0.214)
    spot.target.position.set(0, 1.814, face)
    parent.add(spot, spot.target)
    box(brass, 0, 3.162, face - 0.107, 0.022, 0.036, 0.215)
    cy(brass, 0, 3.14, face - 0.214, 0.043, 0.081)
    cy(glow, 0, 3.094, face - 0.214, 0.035, 0.012)
  }
  parent = S
}
parent = roof
let canopy = group(0)
canopy.position.y = 1.15
let netCanvas = document.createElement('canvas')
netCanvas.width = netCanvas.height = 64
let netCtx = netCanvas.getContext('2d')
netCtx.fillStyle = '#36251b'
netCtx.fillRect(0, 0, 5, 64)
netCtx.fillRect(0, 0, 64, 5)
let netMap = new T.CanvasTexture(netCanvas)
netMap.wrapS = netMap.wrapT = T.RepeatWrapping
netMap.repeat.set(49, 30)
let insect = new T.MeshBasicMaterial({
  map: netMap,
  transparent: true,
  opacity: 0.54,
  side: T.DoubleSide,
  depthWrite: false,
})
const glazed = [],
  paneEdge = new T.MeshStandardMaterial({ color: 0x74908a, metalness: 0.48, roughness: 0.18 }),
  rail = new T.MeshStandardMaterial({ color: 0x675342, roughness: 0.34, metalness: 0.76 })
const bandGlass = new T.MeshPhysicalMaterial({
  color: 0xc4e6ec,
  transparent: true,
  opacity: 0.16,
  side: T.DoubleSide,
  depthWrite: false,
  metalness: 0.12,
  roughness: 0.08,
  envMapIntensity: 1.24,
  envMap: env,
  clearcoat: 1,
  clearcoatRoughness: 0.06,
})
bandGlass.forceSinglePass = true
bandGlass.onBeforeCompile = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
 float f=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
 float edgeDist=min(vGlass.y,1.-vGlass.y);
 float rim=1.-smoothstep(.001,.006,edgeDist);
 float shine=.5+.5*dot(reflect(-normalize(vViewPosition),normal),normalize(vec3(.6,.74,.3)));
 outgoingLight+=vec3(.61,.81,.9)*(.23*rim+.18*pow(shine,9.));
 diffuseColor.a=.071+.34*f+.33*rim+.05*pow(shine,8.);
 #include <opaque_fragment>`,
  )
  sh.vertexShader =
    'varying vec2 vGlass;\n' +
    sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlass=uv;')
  sh.fragmentShader = 'varying vec2 vGlass;\n' + sh.fragmentShader
}
function pane(g, x, y, z, rot = 0) {
  let o = obj(g, bandGlass, x, y, z)
  o.rotation.y = rot
  o.castShadow = o.receiveShadow = false
  o.renderOrder = 4
  glazed.push(o)
  return o
}
function glazingRing(r, bottom, h, count) {
  let rr = r - 0.018,
    amount = count > 12 ? 40 : 12
  pane(new T.CylinderGeometry(rr, rr, h, amount * 8, 1, true), 0, bottom + h / 2, 0)
  for (let y of [bottom + 0.02, bottom + h - 0.026])
    obj(new T.TorusGeometry(rr, 0.014, 8, 192), rail, 0, y, 0).rotation.x = pi / 2
  for (let j = 0; j < amount; j++) {
    let a = (j * 2 * pi) / amount
    let seam = cy(
      j % 2 ? paneEdge : rail,
      rr * s(a),
      bottom + h / 2,
      rr * c(a),
      j % 2 ? 0.0045 : 0.009,
      h - 0.023,
    )
    if (j % 2) glazed.push(seam)
  }
}
function glassState(closed) {
  glazed.forEach((o) => (o.visible = closed))
  $('panes').textContent = closed ? 'Glass · closed' : 'Glass · open'
  $('panes').ariaPressed = String(closed)
}
$('panes').onclick = () => glassState(!glazed[0].visible)

function screenPanel(diagonalSide) {
  // The inner net and offset glass have different mitres at the eight corners.
  for (const offset of [0, 0.018]) {
    const r = (diagonalSide ? diagonal : cardinal) + offset
    const adjacent = (diagonalSide ? cardinal : diagonal) + offset
    const w = Math.SQRT2 * adjacent - r
    const geo = new T.PlaneGeometry(2 * w, 1, 24, 1)
    const p = geo.attributes.position
    for (let k = 0; k < p.count; k++)
      p.setY(k, p.getY(k) < 0 ? wallTop : ceilingY(Math.hypot(r, p.getX(k))))
    if (offset) pane(geo, 0, 0, r)
    else {
      obj(geo, insect, 0, 0, r).castShadow = false
      const h = ceilingY(Math.hypot(w, r)) - wallTop
      cy(reed, w, wallTop + h / 2, r, 0.022, h)
    }
  }
}
function ribbon(r, bottom, h, count) {
  glazingRing(r, bottom, h, count)
  let geometry = new T.CylinderGeometry(r, r, h, 192, 1, true),
    uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * count)
  let mesh = obj(geometry, insect, 0, bottom + h / 2, 0)
  mesh.castShadow = false
}
parent = roof
ribbon(5.135, 2.85, 1.162, 32)
for (let j = 0; j < 20; j++) {
  parent = roof
  group((j * pi) / 10)
  let r = 5.083
  cy(reed, 0, 3.431, r, 0.031, 1.162)
}
parent = roof
for (let [r, y, m] of [
  [4.997, 2.862, opal],
  [5.135, 3.955, reed],
  [5.135, 2.882, reed],
])
  if (m === opal) splitRail(r, y, 0.017, m)
  else obj(new T.TorusGeometry(r, 0.018, 8, 256), m, 0, y, 0).rotation.x = pi / 2
for (let i = 0; i < 4; i++) {
  const lo = cutAngle(i, 5.097, -0.069),
    hi = cutAngle(i, 5.097, 0.069)
  parent = roof
  group((lo + hi) / 2)
  const h = ceilingY(5.1) - 2.85
  contour(box(rail, 0, 2.85 + h / 2, 5.105, 5.105 * (hi - lo), h, 0.018), 5.105, hi - lo, false)
}
parent = S

for (let i = 0; i < 48; i++) {
  parent = canopy
  group((i * pi) / 24)
  beam(wood, [0, 3.52, 1.4 * A], [0, 2.76, 5.56], 0.055)
  if (i % 3 === 0) beam(reed, [0, 3.494, 0.07], [0, 3.494, innerR], 0.031).userData.atriumWood = true
}
parent = canopy
function cone(m, r, t, y, h) {
  let g = new T.CylinderGeometry(t, r, h, 96, 1, true)
  m.side = T.DoubleSide
  return obj(g, m, 0, y, 0)
}
for (let i = 0; i < 8; i++) {
  parent = roof
  group((pi * i) / 4)
  screenPanel(i % 2)
  if (i % 2) {
    // Close the return from the inner glazing to the partition above the plaster.
    const d = (i % 4 === 1 ? 1 : -1) * 0.259
    const frame = new T.BoxGeometry(0.135 / c(d), 1, 0.052)
    const p = frame.attributes.position
    for (let j = 0; j < p.count; j++) {
      const offset = 0.044 + p.getZ(j)
      const u = p.getX(j) + offset * Math.tan(d)
      const y = p.getY(j) < 0 ? wallTop : ceilingY(Math.hypot(diagonal + offset, u))
      p.setXYZ(j, u, y, diagonal + offset)
    }
    frame.computeVertexNormals()
    obj(frame, rail, 0, 0, 0)
  }
}
parent = canopy
cy(wood, 0, 3.494, 0, 0.076, 0.09).userData.atriumWood = true
cy(brass, 0, 3.442, 0, 0.054, 0.017)
let weave = linen.clone()
weave.map = textures[2].clone()
weave.map.repeat.set(27, 5)
weave.color.set(0xbb8955)
cone(weave, 5.57, 1.4 * A, 3.16, 0.76)
// Radial photovoltaic cassettes, shaped to the conical roof.
function canvasMap(w, h, fn) {
  const a = document.createElement('canvas')
  a.width = w
  a.height = h
  fn(a.getContext('2d'), w, h)
  let t = new T.CanvasTexture(a)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}
const solarInk = canvasMap(640, 1024, (g, w, h) => {
  g.fillStyle = '#a8b1b6'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#202939'
  g.fillRect(4, 5, w - 8, h - 10)
  for (let j = 0; j < 10; j++)
    for (let i = 0; i < 6; i++) {
      let X = 11 + i * 103.25,
        Y = 11 + j * 100.3,
        t = 0.5 + 0.5 * s(i * 123.42 + j * 453)
      let gr = g.createLinearGradient(X, Y, X + 96, Y + 105)
      gr.addColorStop(0, 'rgb(' + (19 + t * 5) + ',37,' + (64 + t * 18) + ')')
      gr.addColorStop(1, 'rgb(27,' + (43 + t * 6) + ',65)')
      g.fillStyle = gr
      g.beginPath()
      g.roundRect(X, Y, 100, 97, 8)
      g.fill()
      g.lineWidth = 1.2
      g.strokeStyle = '#8191a3'
      g.stroke()
      g.fillStyle = '#93a2b347'
      for (let n = 0; n < 20; n++) g.fillRect(X + 4, Y + 4 + n * 4.65, 92, 0.72)
      g.fillStyle = '#a0b4c0a8'
      for (let n = 1; n < 4; n++) g.fillRect(X + 25 * n, Y + 2, 1, 93)
    }
})
let solarMat = new T.MeshStandardMaterial({
  map: solarInk,
  metalness: 0.29,
  roughness: 0.27,
  color: 0xffffff,
  envMap: env,
  envMapIntensity: 0.39,
  side: T.DoubleSide,
})
let graphite = new T.MeshStandardMaterial({ color: 0x292d35, roughness: 0.36, metalness: 0.62 })
const champagne = new T.MeshStandardMaterial({ color: 0xb8905e, metalness: 0.74, roughness: 0.36 })
function annulus(m, r0, r1, h0, h1, rep = 1, rings = 1) {
  let g = new T.PlaneGeometry(1, 1, 288, 1),
    p = g.attributes.position,
    uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) {
    let u = uv.getX(i),
      v = uv.getY(i),
      r = r0 + (r1 - r0) * v
    p.setXYZ(i, r * s(2 * pi * u), h0 + (h1 - h0) * v, r * c(2 * pi * u))
    uv.setXY(i, u * rep, v * rings)
  }
  g.computeVertexNormals()
  return obj(g, m, 0, 0, 0)
}
const solarY = (t) => ceilingY(t) - 1.15 + 0.058
annulus(graphite, innerR, 5.57, solarY(innerR) - 0.018, solarY(5.57) - 0.018)
for (let [lo, hi, n] of [
  [innerR + 0.021, 3.677, 32],
  [3.689, 4.601, 40],
  [4.613, 5.554, 48],
]) {
  annulus(solarMat, lo, hi, solarY(lo), solarY(hi), n)
}
function hoop(r, h, rad, m) {
  let o = obj(new T.TorusGeometry(r, rad, 8, 192), m, 0, h, 0)
  o.rotation.x = pi / 2
  if (r <= innerR && (m === wood || m === reed)) o.userData.atriumWood = true
  return o
}
for (let r of [innerR, 3.683, 4.607, 5.57])
  hoop(r, solarY(r) - 0.011, r === 5.57 ? 0.04 : 0.016, graphite)
for (let [r, y, m] of [
  [0.48, 3.48, reed],
  [0.515, 3.48, wood],
  [1.38, 3.466, wood],
  [1.4, 3.52, wood],
  [4.95, 2.82, glow],
  [1.36, 3.446, glow],
])
  if (r === 4.95) splitRail(r, y, 0.019, m)
  else hoop(r * A, y, 0.028, m)
// A sealed curb with an inner pleated shade, fixed screen, and two sliding panes above.
obj(new T.CylinderGeometry(innerR, innerR, 0.237, 192, 1, true), graphite, 0, 3.638, 0)
hoop(innerR, 3.738, 0.025, champagne)
hoop(innerR - 0.03, 3.551, 0.018, wood)
const flyMap = netMap.clone()
flyMap.repeat.set(236, 236)
const fly = new T.MeshBasicMaterial({
  map: flyMap,
  side: T.DoubleSide,
  transparent: true,
  opacity: 0.56,
  depthWrite: false,
  color: 0x41362c,
})
let flySheet = obj(new T.CircleGeometry(innerR, 192), fly, 0, 3.674, 0)
flySheet.rotation.x = -pi / 2
flySheet.renderOrder = 2
flySheet.castShadow = false
const movingGlass = [],
  shutters = [],
  railEnd = innerR + 0.14
const skyGlass = new T.MeshPhysicalMaterial({
  color: 0x9ad5e9,
  transparent: true,
  opacity: 0.205,
  roughness: 0.085,
  metalness: 0.12,
  envMap: env,
  envMapIntensity: 0.68,
  clearcoat: 1,
  depthWrite: false,
  side: T.DoubleSide,
})
skyGlass.forceSinglePass = true
const shadeInk = canvasMap(512, 512, (g, w, h) => {
  let gr = g.createLinearGradient(0, 0, w, 0)
  for (let [p, col] of [
    [0, '#30291f'],
    [0.08, '#6b5942'],
    [0.54, '#ad9771'],
    [0.97, '#514536'],
    [1, '#2f241d'],
  ])
    gr.addColorStop(p, col)
  g.fillStyle = gr
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#21191633'
  for (let i = 0; i < h; i += 4) g.fillRect(0, i, w, 1)
})
shadeInk.repeat.set(42, 4)
const nightShade = new T.MeshStandardMaterial({
  map: shadeInk,
  color: 0xc5b593,
  side: T.DoubleSide,
  roughness: 0.94,
})
for (let side of [-1, 1]) {
  for (let k of [-1, 1]) {
    box(graphite, (side * railEnd) / 2, 3.763, k * innerR, railEnd, 0.045, 0.03)
    for (let j = 1; j <= 5; j++) {
      let x = (side * railEnd * j) / 5,
        base = solarY(Math.hypot(x, innerR)) - 0.009
      box(graphite, x, (3.745 + base) * 0.5, k * innerR, 0.039, 3.745 - base, 0.032)
    }
  }
  let root = group(0)
  movingGlass.push({ side, root })
  let arc = side > 0 ? -pi / 2 : pi / 2
  const g = obj(new T.CircleGeometry(innerR, 128, arc, pi), skyGlass, 0, 3.79, 0)
  g.rotation.x = -pi / 2
  g.renderOrder = 5
  const rim = obj(new T.TorusGeometry(innerR, 0.019, 8, 128, pi), champagne, 0, 3.79, 0)
  rim.rotation.set(-pi / 2, 0, arc)
  box(graphite, side * 0.009, 3.792, 0, 0.018, 0.041, innerR * 2)
  for (let k of [-1, 1]) box(champagne, side * 0.06, 3.8, k * innerR, 0.135, 0.062, 0.048)
  parent = canopy
  let geo = new T.PlaneGeometry(1, 1, 56, 110),
    uv = geo.attributes.uv
  const blind = obj(geo, nightShade, 0, 3.594, 0)
  blind.frustumCulled = false
  shutters.push({
    side,
    blind,
    reshape(fraction) {
      blind.visible = fraction > 0.002
      if (!blind.visible) return
      const p = geo.attributes.position
      for (let j = 0; j < p.count; j++) {
        let u = uv.getX(j),
          v = uv.getY(j) * 2 - 1
        let d = innerR * Math.sqrt(Math.max(0, 1 - v * v)),
          X = d * (1 - u * fraction)
        p.setXYZ(j, side * X, 0.008 * s(X * 68), innerR * v)
      }
      geo.computeVertexNormals()
      p.needsUpdate = true
    },
  })
  blind.visible = false
}
const climate = { sky: 0, shade: [false, false, false, false] },
  motion = { glass: 0, blind: 0, shade: [0, 0, 0, 0] }
let climateMoving = false
const awnings = [],
  switches = []

parent = S
const clothSets = [
    ['#c7673e', '#858040', '#f7e5d2', 4, 4, '#d4b796'],
    ['#a9c294', '#f0c994', '#c8baa2', 1, 1, '#fff2dc'],
  ],
  bedding = [],
  rugSets = []
function curveTube(m, pts, r) {
  return obj(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 48, r, 8, false), m, 0, 0, 0)
}
function tropic(x, z, H, bedded = false) {
  let old = parent
  let g = group(0, x, z)
  g.scale.setScalar(H)
  let potM = surface(1, 0xffead2)
  let profile = [
    [0.001, 0],
    [0.114, 0],
    [0.15, 0.038],
    [0.167, 0.26],
    [0.151, 0.284],
    [0.14, 0.28],
    [0.136, 0.257],
  ].map((q) => new T.Vector2(...q))
  if (!bedded) {
    obj(new T.LatheGeometry(profile, 48), potM, 0, 0, 0)
    cy(dark, 0, 0.254, 0, 0.14, 0.012)
  }
  for (let i = 0; i < 12; i++) {
    let a = 2.4 * i,
      h = 0.35 + 0.36 * (i / 11),
      reach = 0.36 - (0.19 * i) / 11
    let geometry = new T.PlaneGeometry(1, 1, 14, 22),
      ps = geometry.attributes.position
    for (let j = 0; j < ps.count; j++) {
      let v = ps.getY(j) + 0.5,
        u = ps.getX(j),
        w = 0.162 * u * Math.pow(Math.max(0, s(v * pi)), 0.65)
      ps.setXYZ(
        j,
        w,
        v * 0.29 + 0.04 * s(pi * v) - 0.035 * v ** 4,
        reach * 0.68 * v * v + Math.abs(w) * 0.32 + 0.002 * s(v * 90) * u,
      )
    }
    geometry.computeVertexNormals()
    let o = obj(geometry, foliage[i % 5], reach * 0.32 * s(a), h, reach * 0.32 * c(a))
    o.rotation.order = 'YXZ'
    o.rotation.y = a
    o.rotation.x = 0.9 - 0.078 * i
    beam(
      green,
      [0.04 * s(a), bedded ? 0.13 : 0.257, 0.04 * c(a)],
      [o.position.x, h + 0.005, o.position.z],
      0.003,
    )
  }
  parent = old
}
function linenFold(m, span, depth, offset, y, end) {
  let g = new T.PlaneGeometry(1, 1, 112, 82),
    p = g.attributes.position
  let wrap = span < 1
  for (let i = 0; i < p.count; i++) {
    let u = p.getX(i),
      v = p.getY(i) + 0.5
    let x = u * span + offset + (wrap ? 0.283 * (1 - v) : 0),
      z = v * depth + end
    let ripple =
      0.011 * s(18 * x + z * 3 + s(6 * x + z * 4)) +
      0.005 * c(37 * x + 4 * s(7 * x + z * 4)) +
      0.006 * s(z * 13 + x * 6 + 4 * c(x * 5 - z)) +
      0.003 * s(z * 11 + x * 42 + 2 * c(x * 14 - z * 4))
    let foot = Math.max(0, -z - 1.03),
      drop = Math.max(0, Math.abs(x) - 0.91)
    let xx = Math.sign(x) * (Math.min(0.91, Math.abs(x)) + 0.108 * (1 - Math.exp(-drop * 14)))
    let zz = Math.max(-1.03, z) - (wrap ? 0.364 : 0.115) * (1 - Math.exp(-foot * (wrap ? 8 : 13)))
    let yy = y - drop * 0.74 - foot * (wrap ? 0.79 : 0.74) + ripple
    if (wrap) {
      xx += 0.056 * s(z * 4.4 + 0.6)
      zz -=
        0.036 * s(45 * u + 1.2 * s(u * 7 + z * 4)) * Math.min(1, foot * 4) +
        Math.max(0, foot - 0.77) * 1.16
      yy += 0.018 * s(67 * u + 2.1 * c(2.4 * z)) + 0.008 * s(99 * u + z * 2)
      yy = Math.max(0.046 + 0.011 * c(40 * u), yy)
    } else {
      let round = Math.min(1, Math.pow(Math.abs(xx) / 1.01, 4) * Math.pow(Math.abs(zz) / 1.105, 5))
      xx *= 1 - 0.128 * round
      zz *= 1 - 0.112 * round
      yy += 0.067 * round + 0.036 * Math.min(1, (drop + foot) * 9)
      yy = Math.max(0.57 + 0.032 * round + 0.008 * s(x * 15), yy)
    }
    p.setXYZ(i, xx, yy, zz)
  }
  g.computeVertexNormals()
  m.side = T.DoubleSide
  return obj(g, m, 0, 0, 0)
}
const ambientContact = canvasMap(128, 128, (g) => {
  const shade = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  shade.addColorStop(0, '#2d1608')
  shade.addColorStop(0.46, '#361907ba')
  shade.addColorStop(0.77, '#341d101e')
  shade.addColorStop(1, '#4a290000')
  g.fillStyle = shade
  g.fillRect(0, 0, 128, 128)
})
function contactShade(x, y, z, w, d, strength) {
  const mat = new T.MeshBasicMaterial({
    map: ambientContact,
    transparent: true,
    depthWrite: false,
    opacity: strength,
  })
  const o = obj(new T.PlaneGeometry(w, d), mat, x, y, z)
  o.rotation.x = -pi / 2
  o.userData.lightWash = true
  return o
}
function suite(side) {
  let id = side > 0 ? 1 : 0
  bedmakeWall(side)
  fit(0, 0.95)
  let base = parent,
    m = linen.clone(),
    throwM = linen.clone(),
    seat = linen.clone(),
    iv = linen.clone()
  iv.color.set(0xfff6ec)
  let boucle = linen.map.clone()
  boucle.repeat.set(12, 6)
  iv.map = boucle
  iv.normalScale.setScalar(0.22)
  for (let l of [seat, throwM, m]) {
    l.normalScale.setScalar(0.19)
    l.roughness = 0.93
  }
  bedding.push([m, throwM, seat])
  const marble = surface(0, id ? 0xe6c7a7 : 0xffefd9),
    plaster = lime(surface(0, 0xffebd1), standardMix())
  let stoneTexture = maps[3 * 6].clone()
  stoneTexture.repeat.set(0.26, 0.38)
  stoneTexture.offset.set(0.04, 0.11)
  marble.map = stoneTexture
  marble.onBeforeCompile = (sh) =>
    (sh.fragmentShader = sh.fragmentShader.replace(
      '#include <map_fragment>',
      'diffuseColor.rgb*=.62+.36*texture2D(map,vMapUv).rgb;',
    ))
  marble.customProgramCacheKey = () => 'cream-marble'
  marble.roughness = 0.38
  let disc = cy(plaster, 0, 1.603, 0.966, 1.005, 0.055)
  disc.rotation.x = pi / 2
  for (let [r, z, mm] of [
    [1.013, 0.981, opal],
    [0.77, 0.927, brass],
    [0.49, 0.927, brass],
    [0.748, 0.934, opal],
    [0.47, 0.934, opal],
  ])
    obj(new T.TorusGeometry(r, 0.012, 9, 112), mm, 0, 1.603, z)
  for (let sign of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      let pts = []
      for (let k = 0; k <= 40; k++) {
        let t = k / 40
        pts.push([sign * (0.06 + t * 2.088), 1.22 + 0.294 * j + 0.135 * s(t * 6.28 + j * 0.52), 1.052])
      }
      let wave = new T.PlaneGeometry(1, 1, 40, 8),
        coords = wave.attributes.position
      for (let n = 0; n < coords.count; n++) {
        let t = n % 41,
          v = Math.floor(n / 41) / 8,
          q = pts[t]
        coords.setXYZ(
          n,
          q[0],
          q[1] + 0.258 * v,
          1.059 - 0.058 * Math.sin(pi * (0.08 + 0.88 * v)) * Math.sin((pi * t) / 40),
        )
      }
      wave.computeVertexNormals()
      plaster.side = T.DoubleSide
      obj(wave, plaster, 0, 0, 0)
    }
    let x = sign * 1.423,
      z = 0.614
    let prof = (
      id
        ? [
            [0.01, 0],
            [0.23, 0],
            [0.17, 0.36],
            [0.29, 0.41],
            [0.3, 0.51],
            [0.275, 0.535],
            [0.001, 0.535],
          ]
        : [
            [0.01, 0],
            [0.218, 0],
            [0.256, 0.073],
            [0.22, 0.19],
            [0.118, 0.27],
            [0.25, 0.321],
            [0.309, 0.434],
            [0.29, 0.478],
            [0.001, 0.478],
          ]
    ).map((q) => new T.Vector3(...q, 0))
    let top = id ? 0.535 : 0.478
    obj(
      new T.LatheGeometry(
        new T.CatmullRomCurve3(prof).getPoints(64).map((q) => new T.Vector2(q.x, q.y)),
        56,
      ),
      marble,
      x,
      0,
      z,
    )
    block(x, z, 0.58, 0.58)
    if (sign === side) {
      cy(brass, x, top + 0.142, z, 0.048, 0.284)
      cy(brass, x, top + 0.013, z, 0.122, 0.025)
      if (id) ball(glow, x, top + 0.34, z, 0.145, 0.148, 0.145)
      else {
        cy(glow, x, top + 0.266, z, 0.137, 0.061)
        obj(
          new T.SphereGeometry(0.195, 44, 15, 0, pi * 2, 0, pi / 2),
          brass,
          x,
          top + 0.274,
          z,
          1,
          0.65,
          1,
        )
      }
    } else vase(x, top, z)
    for (let h = -1; h <= 1; h++) {
      let u = x + h * 0.105,
        v = 0.492 + h * 0.052,
        y = 1.59 + h * 0.178 * sign
      parent.updateWorldMatrix(true, false)
      let tip = parent.localToWorld(new V(u, 0, v)),
        ceilingH = 4.685 - (0.76 * (Math.hypot(tip.x, tip.z) - 1.4 * A)) / (5.57 - 1.4 * A)
      cy(dark, u, (y + ceilingH) / 2, v, 0.005, ceilingH - y)
      cy(brass, u, ceilingH - 0.018, v, 0.042, 0.035)
      cy(brass, u, y, v, id ? 0.042 : 0.032, 0.36)
      cy(glow, u, y - 0.186, v, 0.031, 0.014)
    }
    let lamp = new T.PointLight(0xffbd71, 2.18, 2.6)
    lamp.position.set(x, 1.45, 0.385)
    parent.add(lamp)
  }
  function upholstered(m, x, y, z, w, h, d, back = false) {
    let geo = new T.SphereGeometry(1, 112, 58),
      pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      let X = pos.getX(i),
        Y = pos.getY(i),
        Z = pos.getZ(i)
      let a = X,
        b = back ? Y : Z,
        e = back ? Z : Y
      let k =
        Math.hypot(a, b) /
        Math.pow(
          Math.pow(Math.abs(a), back ? 3.1 : 4.1) + Math.pow(Math.abs(b), back ? 3.1 : 4.1) + 1e-22,
          1 / (back ? 3.1 : 4.1),
        )
      let f =
        1 +
        (0.84 * (1 - Math.sqrt(Math.max(0, 1 - e * e)))) / (Math.sqrt(Math.max(0, 1 - e * e)) + 0.000001)
      if (Math.abs(e) > 0.999999) f = 1
      let xx = w * a * k * f,
        zz = d * b * k * f
      if (back) pos.setXYZ(i, xx, b * k * f * h - 0.11 * (xx / w) ** 4, e * d - 0.197 * (xx / w) ** 4)
      else pos.setXYZ(i, xx, e * h, zz)
    }
    geo.computeVertexNormals()
    return obj(geo, m, x, y, z)
  }
  upholstered(iv, 0, 0.781, 0.783, 1.126, 0.427, 0.159, true)
  upholstered(wood, 0, 0.118, -0.08, 0.944, 0.105, 1.053)
  upholstered(glow, 0, 0.162, -0.08, 1.009, 0.041, 1.128)
  upholstered(iv, 0, 0.367, -0.08, 1.171, 0.214, 1.236)
  upholstered(seat, 0, 0.565, -0.175, 0.971, 0.124, 0.968)
  contactShade(0, 0.028, -0.105, 3.07, 3.28, 0.74)
  block(0, -0.08, 2.32, 2.45)
  function pillow(m, x, y, z, w, h, d, tilt, seed) {
    let geo = new T.PlaneGeometry(1, 1, 54, 40),
      pp = geo.attributes.position
    const clothPoint = (u, v, face) => {
      let belly = Math.pow(Math.max(0, (1 - u * u) * (1 - v * v)), 0.6)
      let seam = Math.pow(Math.abs(u * v), 6)
      let tuck =
        0.009 * s(18 * u + seed + v * 4) * Math.pow(Math.abs(v), 5) +
        0.006 * c(v * 17 + u * 6) * Math.pow(Math.abs(u), 6)
      return new V(
        u * w * (0.504 - 0.018 * v * v) + 0.018 * s(v * 1.3 + seed),
        v * h * (0.507 - 0.019 * u * u) + 0.009 * s(u * 4 + seed) * v,
        0.025 * s(u * 3 + v + seed) + face * (0.5 * d * belly + 0.003 + tuck * belly * 2) - 0.022 * seam,
      )
    }
    let holder = group(0, x, z)
    holder.position.y = y
    holder.rotation.x = tilt
    holder.rotation.z = 0.038 * s(seed * 4)
    for (let face of [-1, 1]) {
      let shape = geo.clone(),
        ps = shape.attributes.position
      for (let i = 0; i < ps.count; i++)
        ps.setXYZ(i, ...clothPoint(face * 2 * pp.getX(i), 2 * pp.getY(i), face).toArray())
      shape.computeVertexNormals()
      obj(shape, m, 0, 0, 0)
    }
    let points = []
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 20; k++) {
        let t = -1 + 0.1 * k
        points.push(clothPoint([t, 1, -t, -1][j], [-1, t, 1, -t][j], 0))
      }
    obj(new T.TubeGeometry(new T.CatmullRomCurve3(points, true), 144, 0.0041, 6, true), m, 0, 0, 0)
    parent = holder.parent
    geo.dispose()
  }
  for (let j of [-1, 1]) {
    pillow(seat, j * 0.429, 0.948, 0.484, 0.864, 0.543, 0.276, -0.24, j)
    pillow(m, j * 0.37, 0.88, 0.27, 0.714, 0.41, 0.226, -0.22, j * 2.4)
    pillow(throwM, j * 0.295, 0.829, 0.085, 0.573, 0.266, 0.178, -0.155, j * 3.6)
  }
  linenFold(m, 2.15, 1.16, 0, 0.721, -1.163)
  const scarf = linenFold(throwM, 0.635, 1.837, 0.197, 0.792, -2.04)
  const tassels = []
  const edge = scarf.geometry.attributes.position
  for (let j = 0; j < 113; j++) {
    const k = edge.count - 113 + j
    const point = new V().fromBufferAttribute(edge, k)
    const tip = new V(point.x + 0.02 * s(j * 0.27), 0.029, point.z - 0.085 - 0.041 * s(j * 1.77))
    const mid = point.clone().lerp(tip, 0.41)
    mid.y = 0.032
    tassels.push(...point.toArray(), ...mid.toArray(), ...mid.toArray(), ...tip.toArray())
  }
  const threads = new T.BufferGeometry()
  threads.setAttribute('position', new T.Float32BufferAttribute(tassels, 3))
  const fibre = new T.LineBasicMaterial({ transparent: true, opacity: 0.82 })
  fibre.color = throwM.color
  base.add(new T.LineSegments(threads, fibre))
  let bounce = new T.PointLight(0xffebc9, 2.48, 4.85)
  bounce.position.set(0, 2.34, -1.94)
  base.add(bounce)
  let halo = new T.PointLight(0xffca85, 0.45, 2.34)
  halo.position.set(0, 1.99, 0.726)
  base.add(halo)
  let under = new T.PointLight(0xffbc61, 0.58, 1.02)
  under.position.set(0, 0.128, -1.247)
  base.add(under)
  tropic(side * 1.924, 0.227, id ? 1.58 : 1.94)
  tropic(side * 1.854, -0.317, id ? 0.95 : 0.69)
  parent = S
}
for (let side of [-1, 1]) suite(side)

// Skylight controls beside the north-east wall.
{
  parent = S
  group((3 * pi) / 4)
  group(pi, 0, 1.45 * A - 0.235)
  block(0, 0, 0.24, 0.16)
  parent.scale.set(1 / K, 1, 1 / K)
  cy(champagne, 0, 0.435, 0, 0.03, 0.87)
  cy(graphite, 0, 0.03, 0, 0.095, 0.05)
  const panel = group(0)
  panel.position.y = 0.886
  panel.rotation.x = -0.775
  soft(champagne, 0, 0, 0, 0.579, 0.233, 0.048, 0.024)
  soft(graphite, 0, 0, 0.026, 0.57, 0.222, 0.034, 0.016)
  for (let j = 0; j < 3; j++) {
    const decal = canvasMap(256, 256, (g, w, h) => {
      g.fillStyle = '#1d2022'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = g.fillStyle = '#fff2d8'
      g.lineWidth = 5
      g.beginPath()
      g.arc(128, 96, 52, 0, 2 * pi)
      g.stroke()
      for (let d of [-2, -1, 0, 1, 2]) {
        let x = d * 17,
          y = Math.sqrt(52 ** 2 - x ** 2)
        g.beginPath()
        if (j === 0) {
          if (!d) {
            g.moveTo(128, 44)
            g.lineTo(128, 148)
          }
        }
        if (j === 1) {
          g.moveTo(128 + x, 96 - y)
          g.lineTo(128 + x, 96 + y)
        }
        if (j) {
          g.moveTo(128 - y, 96 + x)
          g.lineTo(128 + y, 96 + x)
        }
        g.stroke()
      }
      g.font = 'bold 30px system-ui'
      g.textAlign = 'center'
      g.fillText(['GLASS', 'NET', 'BLIND'][j], 128, 208)
    })
    let button = obj(
      new T.PlaneGeometry(0.159, 0.159),
      new T.MeshBasicMaterial({ map: decal }),
      0.18 * (j - 1),
      0.006,
      0.044,
    )
    button.userData.lamp = box(glow, 0.18 * (j - 1), -0.083, 0.046, 0.09, 0.006, 0.003)
    switches.push(button)
  }
  parent = S
}

function table(x, z, w, d, h) {
  box(wood, x, h, z, w, 0.075, d)
  for (let a of [-1, 1])
    for (let b of [-1, 1]) box(wood, x + a * w * 0.41, h / 2, z + b * d * 0.4, 0.065, h, 0.065)
  block(x, z, w, d)
}
let dine = fit(0, -3.886)
table(0, -3.886, 0.82, 1.65, 0.76)
for (let side of [-1, 1]) {
  if (side > 0) fit(0, -3.886)
  for (let z of [-4.366, -3.476]) {
    let x = side * 0.66
    cy(reed, x, 0.445, z, 0.225, 0.053)
    block(x, z, 0.44, 0.44)
    for (let u of [-1, 1])
      for (let v of [-1, 1])
        beam(wood, [x + 0.17 * u, 0, z + 0.16 * v], [x + 0.126 * u, 0.44, z + 0.124 * v], 0.019)
    for (let j = -6; j <= 6; j++) {
      let a = j * 0.183
      beam(
        wood,
        [x + side * 0.2 * c(a), 0.44, z + 0.195 * s(a)],
        [x + side * 0.254 * c(a), 0.797, z + 0.24 * s(a)],
        0.009,
      )
    }
    let curve = new T.CatmullRomCurve3(
      Array.from(
        { length: 15 },
        (_, j) => new V(x + side * 0.254 * c((j - 7) * 0.18), 0.796, z + 0.24 * s((j - 7) * 0.18)),
      ),
    )
    obj(new T.TubeGeometry(curve, 28, 0.025, 8, false), wood, 0, 0, 0)
  }
  parent = S
  group(-side * (pi / 4 + 0.259), side * 2.755, -2.932)
  parent.scale.z = 0.785
  box(wood, 0, 0.44, 0, 0.6, 0.88, 2.35)
  block(0, 0, 0.6, 2.35)
  soft(floor, 0, 0.91, 0, 0.64, 0.06, 2.38, 0.015)
  box(glow, -side * 0.307, 0.861, 0, 0.014, 0.013, 2.31)
  box(glow, -side * 0.307, 0.05, 0, 0.016, 0.014, 2.31)
  for (let j = 0; j < 40; j++) cy(reed, -side * 0.303, 0.46, j * 0.058 - 1.14, 0.024, 0.8)
  box(dark, 0, 0.944, 0, 0.46, 0.015, 0.65)
  if (side < 0) {
    for (let a of [-1, 1])
      for (let b of [-1, 1])
        obj(new T.TorusGeometry(0.088, 0.002, 4, 32), brass, 0.11 * a, 0.953, 0.146 * b).rotation.x =
          pi / 2
    for (let h of [1.39, 1.77, 2.15]) {
      box(wood, -0.12, h, 0, 0.28, 0.05, 2.1)
      box(glow, 0, h - 0.03, 0, 0.015, 0.01, 2)
      for (let j = 0; j < 10; j++) {
        cy([rust, gold, linen][j % 3], -0.1, h + 0.12, j * 0.2 - 0.9, 0.066, 0.18)
        cy(wood, -0.1, h + 0.218, j * 0.2 - 0.9, 0.069, 0.023)
      }
    }
  } else {
    frame(3, 0.21, 1.91, 0.15, 1.38, -pi / 2)
    beam(gold, [0.19, 0.94, 0], [0.19, 1.3, 0], 0.023)
    beam(gold, [0.19, 1.3, 0], [-0.04, 1.3, 0], 0.023)
    box(dark, 0, 1, -1.02, 0.66, 2, 0.58)
  }

  parent = S
  divider(side > 0 ? 0 : 3)
  if (side > 0) frame(2, -0.11, 1.79, 3.15, 1.45, -pi / 2)
  parent = S
}

grab('Lounge carpet', () => {
  group(-0.028, 0, 3.846)
  kilim(2.52, 1.51)
})
grab('Sofa', () => {
  group(pi / 4 - 0.259, 0.63, 0.96)
  fit(0, 3)
  for (let j = -2; j <= 2; j++) {
    let z = 3 + j * 0.538,
      x = -0.18 - 0.069 * j * j
    let old = parent
    group(0.248 * j, x, z)
    group(0, -x, -z)
    soft(blue, x, 0.235, z, 0.87, 0.29, 0.566)
    soft(blue, x, 0.44, z, 0.925, 0.225, 0.555, 0.095)
    soft(blue, x + 0.34, 0.59, z, 0.245, 0.72, 0.57)
    soft(blue, x + 0.22, 0.72, z, 0.24, 0.51, 0.543, 0.11)
    block(x, z, 0.85, 0.45)
    if (j % 2)
      soft(j < 0 ? kente : indigo, x - 0.06, 0.739, z, 0.216, 0.405, 0.44, 0.084).rotation.z = -0.24
    parent = old
  }
})

function bowl(x, y, z, w, h, d) {
  let p = [
    [0.01, 0],
    [0.62, 0],
    [0.8, 0.14],
    [0.99, 0.88],
    [1, 0.99],
    [0.94, 1],
    [0.86, 0.58],
    [0.61, 0.23],
    [0.01, 0.21],
  ].map(([u, v]) => new T.Vector2(u, v))
  obj(new T.LatheGeometry(p, 48), china, x, y, z, w, h, d)
  cy(brass, x, y + 0.22 * h, z, 0.025, 0.008)
}
function tap(x, y, z) {
  beam(brass, [x, y, z], [x, y + 0.25, z], 0.014)
  beam(brass, [x, y + 0.25, z], [x, y + 0.25, z - 0.14], 0.014)
}

clear.onBeforeCompile = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace(
    '#include <opaque_fragment>',
    'diffuseColor.a=.055+.49*pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);\n#include <opaque_fragment>',
  )
}
clear.envMapIntensity = 1.56
const sliders = [],
  fans = []
function opening(a, w) {
  parent = S
  group(a)
  let z = Math.sqrt(5.15 ** 2 - w * w)
  for (let sign of [-1, 1]) {
    box(clear, sign * w, 1.15, z + 0.07, 0.018, 2.3, 0.39)
    box(brass, sign * w, 1.16, z - 0.061, 0.013, 2.32, 0.016)
    let panel = group(0, (sign * w) / 2, z)
    box(clear, 0, 1.155, 0, w, 2.31, 0.009)
    for (let j of [-1, 1]) {
      box(dark, j * w * 0.5, 1.15, 0, 0.018, 2.3, 0.034)
      box(brass, 0, 1.15 + j * 1.13, 0, w, 0.024, 0.025)
    }
    for (let j of [-1, 1]) cy(brass, -sign * (w / 2 - 0.063), 1.05, j * 0.04, 0.013, 0.46)
    sliders.push({ a, w, z, sign, panel })
    parent = panel.parent
    box(wood, sign * w, 1.16, z, 0.049, 2.32, 0.11)
  }
  for (let h of [0.021, 2.31]) box(wood, 0, h, z, 2 * w, 0.043, 0.1)
  box(clear, 0, 2.56, z, w * 2, 0.5, 0.01)
  parent = S
}
function chair(x, z, a) {
  grab('Garden chair', () => makeChair(x, z, a))
}
function makeChair(x, z, a) {
  parent = S
  group(a, x, z)
  fit(0, 0)
  cy(wood, 0, 0.17, 0, 0.309, 0.24)
  cy(brass, 0, 0.074, 0, 0.314, 0.028)
  cy(reed, 0, 0.303, 0, 0.404, 0.09)
  let cushion = ball(linen, 0, 0.402, 0.021, 0.403, 0.123, 0.395)
  function edge(t, f) {
    let h = Math.cos(t * 0.83) ** 2
    return new V((0.411 + 0.059 * f) * s(t), 0.279 + f * (0.29 + 0.457 * h), -(0.411 + 0.059 * f) * c(t))
  }
  for (let j = 0; j < 41; j++) {
    let t = -1.97 + j * 0.0985
    beam(j % 3 ? reed : wood, edge(t, 0).toArray(), edge(t, 1).toArray(), 0.022)
  }
  for (let f of [0.15, 0.36, 0.95, 1]) {
    let path = new T.CatmullRomCurve3(Array.from({ length: 41 }, (_, j) => edge(-1.97 + j * 0.0985, f)))
    obj(new T.TubeGeometry(path, 48, f == 1 ? 0.032 : 0.012, 6, false), f == 1 ? wood : reed, 0, 0, 0)
  }
  for (let j = -4; j <= 4; j++) {
    let t = j * 0.294
    let o = ball(
      linen,
      0.352 * s(t),
      0.633 - 0.077 * t * t,
      -0.352 * c(t),
      0.153,
      0.273 - 0.082 * t * t,
      0.096,
    )
    o.rotation.y = -t
  }
  soft(x < 0 ? kente : indigo, 0, 0.634, -0.193, 0.424, 0.307, 0.156, 0.075).rotation.x = -0.29
  block(0, 0, 0.86, 0.84)
  parent = S
}
function cafe(x, z) {
  grab('Patio table', () => makeCafe(x, z))
}
function makeCafe(x, z) {
  parent = S
  group(0, x, z)
  fit(0, 0)
  obj(
    new T.LatheGeometry(
      [
        [0.27, 0.01],
        [0.269, 0.044],
        [0.13, 0.111],
        [0.092, 0.35],
        [0.175, 0.45],
      ].map((v) => new T.Vector2(...v)),
      40,
    ),
    wood,
    0,
    0,
    0,
  )
  cy(brass, 0, 0.449, 0, 0.43, 0.022)
  cy(floor, 0, 0.479, 0, 0.435, 0.051)
  vase(-0.115, 0.507, 0)
  cy(china, 0.153, 0.573, 0.086, 0.068, 0.135)
  cy(dark, 0.153, 0.642, 0.086, 0.059, 0.002)
  obj(new T.TorusGeometry(0.04, 0.008, 8, 20), china, 0.222, 0.579, 0.086)
  block(0, 0, 0.83, 0.83)
  parent = S
}
function hammock(side) {
  grab('Hammock', () => makeHammock(side))
}
function makeHammock(side) {
  parent = S
  group((side * pi) / 2, side * 6.85, side * 1.61)
  fit(0, 0)
  let g = new T.PlaneGeometry(2, 1, 64, 22),
    p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    let u = p.getX(i),
      v = p.getY(i)
    p.setXYZ(
      i,
      u * 1.29,
      0.49 + 0.67 * u * u + 0.64 * v * v * (1 - u * u),
      v * 1.03 * (1 - 0.81 * u * u),
    )
  }
  g.computeVertexNormals()
  obj(g, side == 1 ? kente : indigo, 0, 0, 0)
  for (let d of [-1, 1]) {
    cy(wood, d * 1.69, 0.93, 0, 0.065, 1.86)
    cy(brass, d * 1.69, 1.74, 0, 0.071, 0.09)
    for (let k = -5; k <= 5; k++) beam(linen, [1.29 * d, 1.16, k * 0.021], [d * 1.69, 1.69, 0], 0.006)
  }
  block(0, 0, 3.47, 0.87)
  parent = S
}
for (let side of [-1, 1]) {
  opening(side == 1 ? 0 : pi, 1.245)
  opening((side * pi) / 2 - pi / 16, 0.75)
  chair(side * 0.917, 6.61, side * 0.28)
  chair(side * 1.801, 6.492, side * 0.084)
  cafe(side * 1.368, 6.79)
  chair(side * 5.86, side * 2.078, side * 1.29)
  cafe(side * 6.05, side * 1.63)
  hammock(side)
  chair(0.82 + side * 0.318, -6.415, pi + side * 0.119)
}
cafe(-0.76, -7.05)
chair(-1.219, -6.907, pi + 0.25)
chair(-0.296, -6.899, pi - 0.18)
function fan(x, z) {
  parent = roof
  let hub = group(0, x, z)
  hub.scale.set(1 / K, 1, 1 / K)
  let topY = ceilingY(Math.hypot(x, z))
  cy(dark, 0, (topY + 2.618) * 0.5, 0, 0.026, topY - 2.618)
  cy(brass, 0, 2.645, 0, 0.165, 0.102)
  cy(glow, 0, 2.583, 0, 0.136, 0.021)
  cy(dark, 0, 2.572, 0, 0.113, 0.016)
  let rotor = group(0)
  fans.push(rotor)
  for (let i = 0; i < 3; i++) {
    group((i * pi * 2) / 3)
    let shape = new T.Shape()
    shape.moveTo(0, 0)
    shape.bezierCurveTo(0.15, -0.11, 0.62, -0.19, 0.885, 0.085)
    shape.bezierCurveTo(0.94, 0.166, 0.71, 0.107, 0.58, 0.08)
    shape.lineTo(0.04, 0.061)
    shape.closePath()
    let blade = obj(
      new T.ExtrudeGeometry(shape, {
        depth: 0.015,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 2,
      }),
      dark,
      0,
      2.66,
      0,
    )
    blade.rotation.x = pi / 2 - 0.17
    parent = rotor
  }
  parent = S
}
fan(0, 3.84)
fan(1.14, -3.73)
fan(-3.76, 0)
fan(3.76, 0)

const doorMat = wood.clone(),
  screens = []
function slab(w, h) {
  let old = parent,
    r = group(0)
  box(doorMat, 0, h / 2, 0, w, h, 0.047)
  for (let side of [-1, 1]) {
    for (let k = 0; k < 7; k++)
      box(doorMat, w * (-0.46 + 0.042 * k), h / 2, side * 0.027, w * 0.026, h - 0.056, 0.018)
    box(brass, -w * 0.155, h / 2, side * 0.025, 0.004, h - 0.046, 0.005)
    box(dark, w * 0.33, 1.09, side * 0.025, 0.049, 0.49, 0.007)
    box(brass, w * 0.33, 1.09, side * 0.042, 0.012, 0.395, 0.027)
  }
  parent = old
  return r
}
// One rebated leaf per suite. The arch and hardware are in metres, even
// though horizontal dimensions in the rest of the floor plan use K.
const doorRadius = 0.706,
  hingeDepth = 0.209
function bedroomDoor(side) {
  parent = S
  group((side * pi) / 2)
  group(0, 0, 1.43 * A).scale.set(1 / K, 1, 1 / K)
  // Stop on the atrium side. The knuckles sit just clear of the rounded reveal.
  archStrip(0.712, 0.122, doorMat, 0.016)
  const hinge = group(0, side * doorRadius, hingeDepth)
  for (let y of [0.25, 1.04, 1.64]) {
    cy(brass, 0, y, 0, 0.014, 0.128)
    for (let h of [-1, 1]) cy(dark, 0, y + h * 0.039, 0, 0.0145, 0.004)
    box(brass, -side * 0.029, y, -0.012, 0.065, 0.114, 0.012)
  }
  const r = doorRadius
  group(0, -side * r, -0.043)
  const outline = new T.Shape()
  outline.moveTo(-r, 0.014)
  outline.lineTo(r, 0.014)
  outline.lineTo(r, 1.78)
  outline.absarc(0, 1.78, r, 0, pi)
  outline.closePath()
  const panel = new T.ExtrudeGeometry(outline, {
    depth: 0.046,
    curveSegments: 56,
    bevelSegments: 3,
    bevelThickness: 0.003,
    bevelSize: 0.003,
  })
  panel.translate(0, 0, -0.023)
  const { uv, position } = panel.attributes
  for (let j = 0; j < position.count; j++)
    uv.setXY(j, position.getY(j) * 0.4, (position.getX(j) + r + position.getZ(j)) * 0.68)
  obj(panel, doorMat, 0, 0, 0)
  for (let face of [-1, 1]) {
    const latch = -side * (r - 0.107)
    archStrip(r - 0.044, face * 0.025, brass, 0.0035)
    soft(dark, latch, 1.018, face * 0.03, 0.052, 0.186, 0.009, 0.004)
    beam(brass, [latch, 1.061, face * 0.034], [latch, 1.061, face * 0.086], 0.017)
    soft(brass, latch + side * 0.06, 1.061, face * 0.088, 0.157, 0.026, 0.026, 0.011)
    beam(brass, [latch, 0.976, face * 0.034], [latch, 0.976, face * 0.041], 0.014)
  }
  screens.push({ hinge, side, travel: 0, open: false })
  parent = S
}
for (const side of [-1, 1]) bedroomDoor(side)
function swingDoors(dt) {
  for (const door of screens) {
    const { side, hinge, travel } = door
    const along = (side * x - 1.43 * A) * K,
      across = abs(z) * K
    const extra = door.open ? 0.32 : 0
    door.open =
      mode !== 'walk' || (along > -1.65 - extra && along < 2.67 + extra && across < 1.24 + extra)
    const step = dt * 1.85
    door.travel = door.open ? mn(1, travel + step) : mx(0, travel - step)
    if (travel === door.travel) continue
    hinge.rotation.y = side * (pi / 2) * T.MathUtils.smoothstep(door.travel, 0, 1)
    if (door.travel === 1 || door.travel === 0) R.shadowMap.needsUpdate = true
  }
}
// The same sector cut is used for the pod wall, ribbon window and its plaster reveal.
function podAngle(r) {
  return ((r > 1 ? 2 : r > 0.7 ? 3 : 4) * pi) / 16
}
function podBand(r) {
  const stop = pi - podAngle(r)
  for (let [m, n, y] of [
    [insect, r, 2.696],
    [bandGlass, r - 0.016, 2.697],
  ]) {
    let g = new T.CylinderGeometry(n, n, 0.394, 100, 1, true, -stop, stop * 2)
    let uv = g.attributes.uv
    if (m === insect) for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 10)
    let w = obj(g, m, 0, y, 0)
    w.castShadow = w.receiveShadow = false
    if (m === bandGlass) {
      glazed.push(w)
      w.renderOrder = 4
    }
  }
  for (let y of [2.511, 2.879])
    obj(new T.TorusGeometry(r, 0.014, 6, 98, stop * 2), rail, 0, y, 0).rotation.set(
      pi / 2,
      0,
      pi / 2 - stop,
    )
  for (let j = -5; j <= 5; j++) {
    let a = (j * stop) / 5
    cy(j % 2 ? rail : reed, r * s(a), 2.697, r * c(a), 0.014, 0.394)
  }
}
function joinPod(p, a, r, D, B, bath, name) {
  let arc = podAngle(r),
    entryOffset =
      ((bath ? 4.5 : r > 0.7 ? 1.5 : 5.5) * pi) / 32 - (bath ? 0.454 : r > 0.7 ? 0.113 : 0.54)
  const ring = (u, outer) => [5.3 * s(entryOffset + (u * pi) / 32), 5.3 * c(entryOffset + (u * pi) / 32)]
  const podEnd = (u, R) => [B * R * s(u * arc), D - B * R * c(u * arc)]
  const mix = (v, w, f) => [v[0] + (w[0] - v[0]) * f, v[1] + (w[1] - v[1]) * f]
  const surface = (fn, n, m, mat, slot = 0, reverse = false) => {
    let g = new T.PlaneGeometry(1, 1, n, m),
      pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      let [x, z, y] = fn(pos.getX(i) + 0.5, pos.getY(i) + 0.5)
      pos.setXYZ(i, x, y, z)
    }
    if (reverse) {
      const ids = g.index.array
      for (let i = 0; i < ids.length; i += 3) [ids[i], ids[i + 1]] = [ids[i + 1], ids[i]]
    }
    g.computeVertexNormals()
    let uv = g.attributes.uv,
      N = g.attributes.normal
    let horizontal = Math.abs(N.getY(Math.floor(pos.count / 2))) > 0.65
    let transverse = Math.abs(pos.getX(n) - pos.getX(0)) > Math.abs(pos.getZ(n) - pos.getZ(0))
    for (let k = 0; k < pos.count; k++)
      uv.setXY(
        k,
        K * (horizontal || transverse ? pos.getX(k) : pos.getZ(k)),
        horizontal ? K * pos.getZ(k) : pos.getY(k),
      )
    const skin = obj(g, mat, 0, 0, 0)
    skin.userData.surface = slot
    skin.userData.junction = true
    return skin
  }
  parent = S
  group(a)
  // Visible inner reveal, exterior cheeks and lintel are lofted between the actual curves.
  const start = (sign, side) => [
    5.3 * s(entryOffset + sign * (pi / 32 + side * 0.028)),
    5.3 * c(entryOffset + sign * (pi / 32 + side * 0.028)),
  ]
  // Hermite returns share a tangent with the shell reveal and the pod at each end.
  function returnPoint(sign, side, t) {
    const entry = start(sign, side),
      exit = podEnd(sign, r - 0.05 + 0.1 * side)
    const angle = entryOffset + sign * (pi / 32 + side * 0.028)
    const reach = (exit[1] - entry[1]) * 0.68
    const pt = mix(entry, exit, t * t * (3 - 2 * t))
    const a = reach * t * (1 - t) ** 2,
      b = -reach * t * t * (1 - t)
    return [pt[0] + a * s(angle) + b * sign * c(arc), pt[1] + a * c(angle) + b * s(arc)]
  }
  for (let sign of [-1, 1]) {
    const gap = (t, side) => returnPoint(sign, side, t)
    for (let side of [0, 1]) {
      surface(
        (u, v) => [...gap(u, side), v * (side ? 2.892 : 2.29)],
        24,
        8,
        earth,
        0,
        side ? sign > 0 : sign < 0,
      )
    }
    surface((u, v) => [...podEnd(sign, r - 0.05 + 0.1 * u), 2.5 + v * 0.392], 2, 6, earth)
    const foot = gap(0.5, 0)
    block(foot[0], foot[1], 0.045, Math.abs(gap(1, 0)[1] - gap(0, 0)[1]))
  }
  // The end of the ceiling follows the circular pod instead of extending into its room.
  const bridge = (u, v, side) => {
    const curve = (t) => mix(start(t, side), podEnd(t, r - 0.05 + side * 0.1), v)
    const mid = curve(2 * u - 1)
    for (const sign of [-1, 1]) {
      const end = curve(sign),
        edge = returnPoint(sign, side, v)
      const weight = sign > 0 ? u : 1 - u
      mid[0] += weight * (edge[0] - end[0])
      mid[1] += weight * (edge[1] - end[1])
    }
    return mid
  }
  surface((u, v) => [...bridge(u, v, 0), 2.29], 24, 24, earth)
  surface((u, v) => [...bridge(u, v, 1), 2.892], 24, 24, earth, 0, true)
  surface((u, v) => [...podEnd(u * 2 - 1, r - 0.05), 2.29 + v * 0.602], 24, 10, earth)
  surface((u, v) => [...ring(u * 2 - 1), 2.85 + v * 0.042], 24, 1, earth)
  surface(
    (u, v) => [...mix(ring(u * 2 - 1), podEnd(u * 2 - 1, r + 0.05), v), 0.001 + v * 0.004],
    24,
    6,
    floor,
    3,
    true,
  )
  parent = S
  group(a + entryOffset)
  for (let sign of [-1, 1]) box(doorMat, sign * 0.487, 1.148, 5.095, 0.045, 2.296, 0.154)
  box(doorMat, 0, 2.272, 5.095, 1.013, 0.055, 0.155)
  let door = slab(0.97, 2.251)
  door.position.z = 5.1
  doors.push({ door, a: a + entryOffset, B: 1.03 })
}

const facades = []
function separateExterior(o, offset, removeCaps = false) {
  const g = o.geometry,
    front = g.groups[4],
    ids = g.index.array
  const geo = new T.BufferGeometry()
  const face = ids.slice(front.start, front.start + front.count)
  let lo = Infinity,
    hi = -1
  for (let i of face) {
    lo = Math.min(i, lo)
    hi = Math.max(i, hi)
  }
  for (let [key, att] of Object.entries(g.attributes)) {
    let n = att.itemSize
    geo.setAttribute(key, new T.BufferAttribute(att.array.slice(lo * n, (hi + 1) * n), n))
  }
  geo.setIndex(
    new T.BufferAttribute(
      face.map((i) => i - lo),
      1,
    ),
  )
  const first = removeCaps ? g.groups[2].start : 0
  g.setIndex([...ids.slice(first, front.start), ...ids.slice(front.start + front.count)])
  g.clearGroups()
  const exterior = o.clone()
  exterior.geometry = geo
  Object.assign(exterior.userData, { surface: 0, podOutside: true, tileU: offset })
  o.parent.add(exterior)
  facades.push(exterior)
  Object.assign(o.userData, { surface: 2, tileU: offset })
}
// The two wet rooms are separate circles. Cut only the facing arcs. Keep
// their matching header meshes in the original wall indices for saved plans.
const passageDoors = []
function wetLink(index) {
  parent = S
  const angle = index * pi
  const base = group(angle)
  const cx = -6.15,
    cz = 1.54,
    half = 0.192
  const end = (bath, side, outer) => {
    const a = -pi / 2 + (bath ? 0.454 : 0.113)
    const k = bath ? 1.083 : 0.963,
      r = bath ? 1.2 : 0.75
    const D = 5.42 + (r + 0.05) * k
    const j = bath ? (side > 0 ? -11 : -9) : side > 0 ? 9 : 6
    const t = a + (j * pi) / 16,
      radius = k * (r + (outer ? 0.05 : -0.05))
    return [D * s(a) + radius * s(t), D * c(a) + radius * c(t)]
  }
  function skin(a, b, y, h, slot) {
    const [x, z] = a,
      [u, v] = b
    const m = box(earth, (x + u) / 2, y + h / 2, (z + v) / 2, Math.hypot(u - x, v - z), h, 0.008)
    m.rotation.y = Math.atan2(z - v, u - x)
    m.userData.surface = slot
  }
  for (let sign of [-1, 1]) {
    for (const bath of [true, false]) {
      const inside = end(bath, sign, false),
        outside = end(bath, sign, true)
      skin(inside, [cx + sign * half, cz], 0.004, 2.49, 2)
      skin(outside, [cx + sign * (half + 0.063), cz], 0, 2.5, 0)
    }
    box(doorMat, cx + sign * half, 1.113, cz, 0.025, 2.226, 0.082)
    block(cx + sign * (half + 0.028), cz, 0.055, 0.32)
  }
  box(floor, cx, 0.0005, cz, 0.405, 0.016, 0.41).userData.surface = 3
  box(earth, cx, 2.348, cz, 0.505, 0.302, 0.383).userData.surface = 4
  box(doorMat, cx, 2.185, cz, 0.41, 0.047, 0.085)
  box(brass, cx, 0.011, cz, 0.354, 0.005, 0.04)
  const hinge = group(0, cx + 0.177, cz + 0.018)
  const leaf = group(0, -0.176, 0)
  soft(doorMat, 0, 1.085, 0, 0.351, 2.138, 0.021, 0.008)
  for (const face of [-1, 1]) {
    box(brass, -0.119, 1.086, face * 0.011, 0.0018, 2.08, 0.002)
    soft(dark, -0.141, 1.02, face * 0.012, 0.028, 0.19, 0.004, 0.001)
    soft(brass, -0.12, 1.046, face * 0.032, 0.076, 0.022, 0.011, 0.005)
    box(brass, -0.143, 1.046, face * 0.023, 0.012, 0.021, 0.02)
    for (let j = 0; j < 6; j++) box(doorMat, 0.078 + j * 0.016, 1.089, face * 0.011, 0.01, 2.083, 0.005)
  }
  parent = base
  for (const y of [0.28, 1.14, 1.94]) cy(brass, cx + 0.177, y, cz + 0.018, 0.007, 0.092)
  const scale = index ? -1 : 1
  passageDoors.push({ x: cx * scale, z: cz * scale, hinge, travel: 0 })
  parent = S
}
function swingPassage(dt) {
  for (let d of passageDoors) {
    const near = Math.abs(x - d.x) < 0.51 && Math.abs(z - d.z) < 0.77
    const next = T.MathUtils.clamp(d.travel + dt * (near || mode !== 'walk' ? 2.65 : -1.85), 0, 1)
    if (d.travel === next) continue
    d.travel = next
    d.hinge.rotation.y = (pi / 2) * T.MathUtils.smoothstep(next, 0, 1)
    if (next === 0 || next === 1) R.shadowMap.needsUpdate = true
  }
}

function pod(a, r, D, name) {
  let B = r > 1 ? 1.083 : 0.963
  D = 5.42 + (r + 0.05) * B
  let X = D * s(a),
    Z = D * c(a),
    p = group(a, X, Z),
    bath = r > 1
  p.scale.set(B, 1, B)
  pods.push([name, (D - r * B + 0.18) * s(a), (D - r * B + 0.18) * c(a), a + pi, bath ? 0.219 : 0.365])
  joinPod(p, a, r, D, B, bath, name)
  parent = p

  cy(floor, 0, -0.021, 0, r + 0.05, 0.052).userData.surface = 3
  for (let j = -16; j < 16; j++) {
    let t = ((j + 0.5) * pi) / 16
    if ((pi - Math.abs(t)) * r < 0.47) continue
    group(t)
    let w = r * 0.201
    if (bath ? j === -11 || j === -10 : r > 0.7 && j >= 6 && j < 9) {
      wallParts.push(contour(box(earth, 0, 2.35, r, w, 0.3, 0.1), r, pi / 16))
    } else if (Math.abs(t) * r < (bath ? 0.68 : 0.32)) {
      let h = bath ? 0.75 : 1.31
      makeWall(0, r, w, 0.1, h)
      let header = contour(box(earth, 0, 2.39, r, w, 0.23, 0.1), r, pi / 16)
      separateExterior(header, t * r * B * K)
      box(clear, 0, (h + 2.28) / 2, r, w, 2.28 - h, 0.012)
      box(wood, w / 2, h + (2.28 - h) / 2, r, 0.017, 2.28 - h, 0.04)
      box(wood, 0, h, r, w, 0.06, 0.139)
      for (let k = 0; k < 8; k++)
        box(glass, 0, h + 0.08 + (k * (2.2 - h)) / 8, r, w, (2.28 - h) / 8, 0.012).rotation.x = 0.39
    } else makeWall(0, r, w, 0.1, 2.5)
    const atEntry = abs(pi - abs(t) - podAngle(r) - pi / 32) < 1e-5
    separateExterior(wallParts.at(-1), t * r * B * K, atEntry)
    parent = p
  }
  parent = roof
  let cap = group(a, X, Z)
  cap.scale.set(B, 1, B)
  podBand(r, bath)

  parent = roof
  let lifted = group(0)
  lifted.position.y = 0.395
  if (bath) {
    let shell = group(a, X, Z)
    shell.scale.set(B, 1, B)
    obj(new T.CylinderGeometry(0.604, 1.29, 0.49, 48, 1, true), weave, 0, 2.737, 0)
    cy(clear, 0, 2.992, 0, 0.611, 0.02)
    obj(new T.TorusGeometry(0.6, 0.024, 8, 48), wood, 0, 2.98, 0).rotation.x = pi / 2
    for (let j = 0; j < 16; j++) {
      let u = (j * pi) / 8
      beam(wood, [1.25 * s(u), 2.48, 1.25 * c(u)], [0.59 * s(u), 2.96, 0.59 * c(u)], 0.023)
      if (j % 2 == 0) beam(brass, [0, 2.98, 0], [0.6 * s(u), 2.98, 0.6 * c(u)], 0.012)
    }
  } else {
    cy(earth, X, 2.54, Z, (r + 0.055) * B, 0.1)
    cy(glow, X, 2.478, Z, 0.125, 0.02)
  }
  parent = p
  let L = new T.PointLight(0xffe5bd, 4, 4.1)
  L.position.y = 2.25
  p.add(L)
  podL.push(L)
  let pebble = mat(0xa99f8b, 3)
  let vanityMetal = new T.MeshStandardMaterial({
    color: 0xadced0,
    metalness: 0.87,
    roughness: 0.27,
    envMapIntensity: 1.5,
  })
  if (bath) {
    fit(0, 0.735)
    bowl(0, 0, 0.63, 0.92, 0.57, 0.431)
    block(0, 0.63, 1.66, 0.69)
    tap(0, 0.48, 1.09)
    parent = p
    group(-pi / 2 + 0.27, -0.888, 0.256)
    fit(0, 0)
    soft(wood, 0, 0.605, 0, 1.66, 0.297, 0.531, 0.077)
    soft(floor, 0, 0.787, 0, 1.71, 0.087, 0.587, 0.041)
    box(glow, 0, 0.463, 0, 1.6, 0.015, 0.47)
    block(0, 0, 1.66, 0.55)
    for (let x of [-0.402, 0.402]) {
      bowl(x, 0.827, -0.038, 0.305, 0.151, 0.192)
      tap(x, 0.837, 0.164)
      box(brass, x, 0.59, -0.27, 0.26, 0.012, 0.012)
    }
    let mirror = obj(new T.TorusGeometry(0.576, 0.015, 8, 80), glow, 0, 1.644, 0.196)
    mirror.scale.x = 1.38
    let plane = new Reflector(new T.CircleGeometry(1, 64), {
      color: 0xb3b3b3,
      textureWidth: 768,
      textureHeight: 768,
      multisample: 0,
      clipBias: 0.001,
    })
    plane.position.set(0, 1.644, 0.19)
    plane.scale.set(0.78, 0.551, 1)
    plane.rotation.y = pi
    parent.add(plane)
    reflections.push(plane)
    vase(0.701, 0.835, 0)
    for (let n = 0; n < 4; n++)
      soft(n % 2 ? linen : indigo, 0, 0.195 + 0.066 * n, 0, 0.55, 0.064, 0.366, 0.027)
    soft(wood, 0, 0.139, 0, 1.58, 0.054, 0.458)
    for (let j = 0; j < 2; j++) {
      cy(wood, -0.738 + j * 0.088, 0.927, -0.03, 0.036, 0.194)
      cy(brass, -0.738 + j * 0.088, 1.045, -0.03, 0.02, 0.044)
    }
    parent = p
    soft(name == 'Bath 1' ? kente : indigo, 0, 0.026, -0.04, 0.716, 0.023, 0.41, 0.01)
    box(clear, 0.438, 1.1, -0.308, 0.01, 2.2, 0.875)
    block(0.438, -0.308, 0.015, 0.875)
    beam(brass, [0.438, 0, -0.744], [0.438, 2.2, -0.744], 0.008)
    beam(brass, [1.06, 0.9, -0.12], [1.06, 2.18, -0.12], 0.018)
    beam(brass, [1.06, 2.18, -0.12], [0.758, 2.18, -0.12], 0.018)
    cy(brass, 0.758, 2.14, -0.12, 0.132, 0.034)
    for (let j = 0; j < 96; j++) {
      let r = 0.33 * Math.sqrt(j / 96),
        t = j * 2.4
      ball(
        [floor, pebble, earth][j % 3],
        0.764 + r * s(t),
        0.016,
        -0.127 + r * c(t),
        0.033 + 0.009 * s(j),
        0.019,
        0.046 + 0.008 * c(j),
      )
    }
    cy(dark, 0.764, 0.036, -0.127, 0.042, 0.014)
    group(0.833)
    frame(name == 'Bath 1' ? 27 : 24, 0, 1.572, 1.077, 0.936, pi)
    parent = p
    group(-0.875)
    mask(0, 1.078, 1.57, pi, 1)
    parent = p
    plant(0.698, 0.647, 0.58)
    beam(brass, [1.052, 1.14, -0.12], [0.984, 1.14, -0.12], 0.018)
    cy(brass, 0.98, 1.14, -0.12, 0.032, 0.047)
  } else {
    fit(0, r - 0.1)
    soft(china, 0, 0.57, r - 0.16, 0.37, 0.48, 0.18)
    bowl(0, 0.05, r - 0.39, 0.19, 0.37, 0.249)
    ball(china, 0, 0.433, r - 0.39, 0.192, 0.027, 0.254)
    block(0, r - 0.34, 0.35, 0.43)
    // Keep the spray on the far side of the new connection.
    const spray = group(0)
    if (r > 0.7) spray.scale.x = -1
    beam(brass, [0.26, 0.27, r - 0.29], [0.26, 0.73, r - 0.29], 0.014)
    let hose = new T.CatmullRomCurve3([
      new V(0.26, 0.68, r - 0.29),
      new V(0.343, 0.22, r - 0.373),
      new V(0.472, 0.29, r - 0.362),
      new V(0.51, 0.85, r - 0.415),
    ])
    obj(new T.TubeGeometry(hose, 24, 0.009, 8, false), brass, 0, 0, 0)
    beam(brass, [0.51, 0.8, r - 0.415], [0.51, 0.98, r - 0.39], 0.019)
    parent = p
    group(1.48)
    frame(name.includes('1') ? 24 : 26, 0, 1.507, r - 0.117, 0.61, pi)
    parent = p
    group(-1.49)
    mask(0, r - 0.105, 1.58, pi, 0)
    parent = p
    soft(name.includes('1') ? indigo : kente, 0, 0.025, -0.181, 0.415, 0.02, 0.262, 0.01)
    fit(-r + 0.16, 0)
    bowl(-r + 0.24, 0.76, -0.1, 0.152, 0.135, 0.2)
    tap(-r + 0.23, 0.78, 0.084)
    box(wood, -r + 0.24, 0.55, -0.1, 0.25, 0.43, 0.35)
  }
  parent = S
}
for (let i of [0, 1]) {
  let a = i * pi
  pod(a - pi / 2 + 0.454, 1.2, 6.36, 'Bath ' + (i + 1))
  pod(a - pi / 2 + 0.113, 0.75, 5.94, 'WC ' + (i + 1))
  pod(a + 0.54, 0.65, 5.84, i ? 'Dining WC' : 'Guest WC')
  wetLink(i)
}
const oldWallCount = wallParts.length
wallParts.push(...facades)
function bedmakeWall(side) {
  parent = S
  divider(side > 0 ? 0 : 3)
  group((-side * pi) / 2, side * (0.068 + 0.95 + 0.123 / K), 3.943)
}

for (let j = 0; j < 4; j++) {
  let a = (j * pi) / 2 + 0.36
  plant(8.4 * s(a), 8.4 * c(a), 1.14)
}
for (let side of [-1, 1])
  grab(side > 0 ? 'East carpet' : 'West carpet', () => {
    bedmakeWall(side)
    fit(0, 0.95)
    let m = linen.clone()
    rugSets.push(m)
    cy(m, 0, 0.012, -0.31, 1.628, 0.023)
    for (let j = 0; j < 8; j++)
      obj(new T.TorusGeometry(1.48 + j * 0.018, 0.006, 6, 120), m, 0, 0.026, -0.31).rotation.x = pi / 2
  })

for (let d of [-1, 1]) {
  plant(d * 1.941, 5.716, 0.762)
  plant(d * 1.89, 6.667, 0.68)
  plant(d * 7.28, d * 0.337, 0.81)
  plant(d * 6.63, d * 2.73, 0.794)
  plant(d * 2.48, -6.32, 0.77)

  parent = S
}
for (let i = 0; i < 2; i++) {
  group(i * pi)
  for (let d of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      let x = d * (1.28 + 0.04 * k)
      box(wood, x, 1.134, 4.89, 0.028, 2.247, 0.042)
      box(wood, x, 1.134, 4.63, 0.028, 2.247, 0.042)
      box(clear, x, 1.134, 4.76, 0.007, 2.22, 0.227)
    }
  }
  parent = S
}
let gardenMap = new T.TextureLoader().load(pics[7])
gardenMap.colorSpace = T.SRGBColorSpace
gardenMap.wrapS = T.MirroredRepeatWrapping
gardenMap.repeat.x = 3.72
gardenMap.offset.x = 0.39
gardenMap.offset.x = 0.612
let garden = obj(
  new T.CylinderGeometry(16, 16, 36, 96, 1, true),
  new T.MeshBasicMaterial({ map: gardenMap, side: T.BackSide }),
  0,
  14.8,
  0,
)
garden.castShadow = false
let gp = garden.geometry.attributes.position,
  gu = garden.geometry.attributes.uv
let dome = new T.CylinderGeometry(16, 16, 36, 192, 48, true)
gp = dome.attributes.position
gu = dome.attributes.uv
for (let i = 0; i < gp.count; i++) {
  let h = gu.getY(i),
    f = h < 0.47 ? 1 : Math.cos(((h - 0.47) / 0.53) * pi * 0.5)
  gp.setXYZ(i, gp.getX(i) * f, gp.getY(i), gp.getZ(i) * f)
  gu.setY(i, Math.min(1, h * 2.01))
}
garden.geometry = dome
garden.material.onBeforeCompile = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace(
    '#include <map_fragment>',
    `#include <map_fragment>
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.74,.98),smoothstep(.68,.99,vMapUv.y));`,
  )
}

for (let j = 0; j < 15; j++) {
  let r = 0.08 + 0.23 * Math.sqrt(1 - (j / 15) ** 2)
  obj(new T.TorusGeometry(r, 0.009, 6, 40), reed, 0, 2.205 + 0.019 * j, -3.886).rotation.x = pi / 2
}
ball(glow, 0, 2.266, -3.886, 0.134, 0.116, 0.134)
beam(dark, [0, 2.46, -3.886], [0, ceilingY(3.886), -3.886], 0.009)
fit(0, -3.886)
vase(0, 0.8, -4.286)
bowl(0, 0.8, -3.886, 0.2, 0.092, 0.2)
for (let j = 0; j < 6; j++)
  ball(j % 2 ? leaf : gold, 0.105 * s(j), 0.9, -3.886 + 0.105 * c(j), 0.06, 0.06, 0.06)
parent = S
for (let j = 0; j < 2; j++) {
  let light = new T.PointLight(0xffd59f, 7, 5)
  light.position.set(0, 2.1, j ? 3.82 : -3.886)
  S.add(light)
}
blue.color.set(0x526b95)
rust.color.set(0xd57642)
let sky = new T.HemisphereLight(0xfffaff, 0xe7d7c1, 1.65),
  sun = new T.DirectionalLight(0xffe7c0, 2.45)
sun.position.set(2.5, 14, 1.2)
sun.shadow.bias = -0.00014
sun.shadow.normalBias = 0.012
R.toneMapping = T.ACESFilmicToneMapping
R.toneMappingExposure = 1.04
sun.castShadow = true
Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 0.1, far: 38 })
sun.shadow.mapSize.set(4096, 4096)
sun.shadow.radius = 2
R.shadowMap.type = T.PCFSoftShadowMap
S.add(sky, sun)
let fill = new T.PointLight(0xffdfaf, 6, 8)
fill.position.y = 2.59
S.add(fill)
parent = S
for (let i of [0, 3]) {
  divider(i)
  let d = i == 0 ? -1 : 1
  if (i == 3) frame(24, 0.102, 1.59, 3.26, 1.39, pi / 2)
  for (let z of [2.27, 4.24]) mask(0.084 * d, z, 1.61, (d * pi) / 2, z < 3 ? 0 : 1)
  parent = S
}
for (let i of [1, 2]) {
  divider(i)
  let d = i == 1 ? -1 : 1
  mask(0.086 * d, 4.76, 1.54, (d * pi) / 2, 1)
  frame(i == 1 ? 25 : 27, -0.104 * d, 1.53, 3.17, 1.08, (-d * pi) / 2)
  parent = S
}
for (let i of [0, 3]) {
  group(pi / 4 + (i * pi) / 2)
  mask(0, 1.304, 1.53, pi, i)
  parent = S
}
for (let side of [-1, 1]) {
  group(side * 0.342)
  frame(side == 1 ? 26 : 25, 0, 1.5, 4.919, 1.04, pi)
  parent = S
}
grab('Lounge chair', () => {
  model(library[2], -1.536, 0, 3.89, 0.93, 2.05)
  block(-1.536, 3.89, 0.55, 0.55)
})
grab('Reading chair', () => {
  model(library[2], -2.305, 0, 3.327, 0.91, 1.23)
  block(-2.305, 3.327, 0.55, 0.55)
})
model(library[0], -2.676, 0, 3.665, 1.55, 0.6)
model(library[1], 1.847, 0, 4.347, 1.12, 2.4)
for (let j = 0; j < 2; j++) {
  let a = (j ? 1 : -1) * 1.1
  model(library[0], 4.36 * Math.sign(a), 0, -1.66, 1.29, a)
}
const metalDark = new T.MeshStandardMaterial({
  color: 0x1d2829,
  metalness: 0.7,
  roughness: 0.29,
  envMapIntensity: 1.36,
})
const satin = new T.MeshStandardMaterial({
  color: 0xafb8b6,
  metalness: 0.85,
  roughness: 0.27,
  envMapIntensity: 1.62,
})
const clayShell = mat(0xb6653f, 0, { roughness: 0.86 }),
  ovenStone = mat(0xbc9375, 3)
const ember = new T.MeshBasicMaterial({ color: 0xe16b26 })
const fabricMap = canvasMap(768, 512, (g, w, h) => {
  g.fillStyle = '#f2e2c2'
  g.fillRect(0, 0, w, h)
  for (let u = 0; u < w; u += 128) {
    g.fillStyle = '#cbb790'
    g.fillRect(u, 0, 5, h)
    g.fillRect(u + 8, 0, 2, h)
    g.fillStyle = '#fff0d1'
    g.fillRect(u + 14, 0, 64, h)
  }
  g.fillStyle = '#5c483627'
  for (let i = 0; i < h; i += 3) g.fillRect(0, i, w, 1)
})
fabricMap.repeat.set(2, 3)
const shadeFabric = new T.MeshStandardMaterial({ map: fabricMap, roughness: 0.92, side: T.DoubleSide })
function shadeFrame(angle, offset, width, length) {
  parent = roof
  let houseEdge = group(angle)
  let back = 5.425
  let mount = group(0, offset, back)
  let fall = 0.36,
    span = 2.91
  // Aluminium guides support a folding fabric sail. The stack rests under the eaves.
  for (let sign of [-1, 1]) {
    let X = (sign * width) / 2
    const postZ = length - 0.032
    let footY =
      Math.hypot(offset + X + (width < 3.4 ? 1.04 : 0), postZ + back - 5.18) <
      (width < 3.4 ? 2.59 : 3.14)
        ? -0.006
        : -0.044
    cy(metalDark, X, (span - fall + footY) / 2, postZ, 0.026, span - fall - footY)
    cy(champagne, X, span - fall - 0.13, postZ, 0.027, 0.07)
    cy(metalDark, X, footY + 0.013, postZ, 0.064, 0.033)
    cy(metalDark, X, span / 2, 0.021, 0.024, span)
    beam(metalDark, [X, span, 0.0], [X, span - fall, length], 0.024)
    beam(champagne, [X, span - 0.043, 0], [X, span - fall - 0.043, length], 0.007)
  }
  soft(metalDark, 0, span, 0, width + 0.14, 0.149, 0.194, 0.034)
  soft(metalDark, 0, span - fall, length, width + 0.075, 0.078, 0.056, 0.016)
  const row = group(0)
  row.position.y = span
  const g = new T.PlaneGeometry(1, 1, 32, 144),
    v = g.attributes.position
  const sail = obj(g, shadeFabric, 0, 0, 0)
  let cross = [],
    folds = 12
  for (let j = 0; j <= folds; j++)
    cross.push(
      box(
        j === folds ? metalDark : champagne,
        0,
        0,
        j / folds,
        width - 0.045,
        j === folds ? 0.089 : 0.039,
        0.018,
      ),
    )
  sail.frustumCulled = false
  function progress(t) {
    let D = 0.195 + (length - 0.235) * t
    const uv = g.attributes.uv
    for (let j = 0; j < v.count; j++) {
      let a = uv.getX(j),
        b = uv.getY(j)
      v.setXYZ(
        j,
        (a - 0.5) * (width - 0.054),
        -0.036 -
          (fall * b * D) / length -
          (0.024 + 0.115 * (1 - t)) * Math.abs(s(b * pi * folds)) -
          0.022 * s(pi * a) ** 2,
        b * D,
      )
    }
    cross.forEach((o, j) => {
      o.position.z = (D * j) / folds
      o.position.y = -0.022 - (fall * o.position.z) / length
    })
    g.computeVertexNormals()
    v.needsUpdate = true
  }
  progress(0)
  awnings.push(progress)
  parent = S
}
shadeFrame(pi, 0, 4.24, 2.39)
shadeFrame(0, 0, 4.24, 2.39)
for (let side of [-1, 1]) shadeFrame((side * pi) / 2, -1.55, 2.66, 1.772)
// Woven welcome mats just beyond the four sliding tracks.
const welcome = canvasMap(1024, 448, (g, w, h) => {
  g.fillStyle = '#966237'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 10000; i++) {
    g.fillStyle = i % 2 ? '#f0d88b27' : '#281a0b30'
    g.fillRect(Math.random() * w, Math.random() * h, 2, 4)
  }
  for (let k = 0; k < 2; k++) {
    let y = k ? 353 : 14
    for (let i = 0; i < 26; i++) {
      let x = 19 + i * 38
      g.fillStyle = ['#a3411d', '#d49b2f', '#243433', '#1b3730', '#dc8f24', '#922a12'][i % 6]
      g.fillRect(x, y, 38, 80)
      g.fillStyle = '#eac469'
      g.beginPath()
      g.moveTo(x, y + 40)
      g.lineTo(x + 19, y + 5)
      g.lineTo(x + 38, y + 40)
      g.lineTo(x + 19, y + 75)
      g.fill()
      g.fillStyle = '#292620'
      g.fillRect(x + 14, y + 28, 10, 24)
    }
  }
  g.strokeStyle = '#29231b'
  g.lineWidth = 12
  g.strokeRect(9, 9, w - 18, h - 18)
  g.textAlign = 'center'
  g.font = 'bold 121px Georgia'
  g.fillStyle = '#231e16'
  g.fillText('AKWAABA', 512, 263)
  for (let i = 0; i < w; i += 4) {
    g.fillStyle = '#f9db992d'
    g.fillRect(i, 0, 2, h)
  }
})
const matWeave = new T.MeshStandardMaterial({
  map: welcome,
  bumpMap: welcome,
  bumpScale: 0.0015,
  roughness: 1,
})
for (let a of [0, pi, pi / 2 - pi / 16, -pi / 2 - pi / 16]) {
  parent = S
  group(a)
  soft(graphite, 0, 0.005, 5.54, 0.925, 0.016, 0.413, 0.008)
  let patch = obj(new T.PlaneGeometry(0.916, 0.405), matWeave, 0, 0.014, 5.54)
  patch.rotation.x = -pi / 2
  parent = S
}
// Separate editor roots keep the original furniture indices stable.
grab('Terrace dining table', () => {
  group(0, 0.82, -6.99)
  fit(0, 0)
  const rounded = (w, d, h, r) => {
    let shape = new T.Shape()
    for (let j = 0; j < 4; j++) {
      let u = (j == 1 || j == 2 ? -1 : 1) * (w / 2 - r),
        v = (j >= 2 ? -1 : 1) * (d / 2 - r)
      shape.absarc(u, v, r, (j * pi) / 2, ((j + 1) * pi) / 2, false)
    }
    shape.closePath()
    let g = new T.ExtrudeGeometry(shape, {
      depth: h,
      curveSegments: 16,
      bevelSize: 0.016,
      bevelThickness: 0.016,
      bevelSegments: 4,
    })
    let o = obj(g, wood, 0, 0.744, 0)
    o.rotation.x = -pi / 2
  }
  rounded(2.73, 1.19, 0.056, 0.284)
  for (let sign of [-1, 1]) {
    cy(wood, sign * 0.81, 0.367, 0, 0.226, 0.734)
    cy(champagne, sign * 0.81, 0.041, 0, 0.246, 0.048)
    for (let j = 0; j < 28; j++)
      cy(wood, sign * 0.81 + 0.223 * s((j * pi) / 14), 0.388, 0.223 * c((j * pi) / 14), 0.016, 0.64)
  }
  bowl(0, 0.821, 0, 0.224, 0.12, 0.224)
  for (let j = 0; j < 8; j++)
    ball(
      [leaf, rust, gold][j % 3],
      0.114 * s(j * 2.4),
      0.918 + j * 0.009,
      0.114 * c(j * 2.4),
      0.059,
      0.059,
      0.061,
    )
  for (let d of [-1, 1])
    for (let t of [-1, 1]) {
      let x = 0.69 * d,
        z = 0.36 * t
      cy(wood, x, 0.822, z, 0.186, 0.009)
      cy(china, x, 0.841, z, 0.136, 0.018)
      cy(clear, x + 0.205 * d, 0.916, z * 0.65, 0.045, 0.185)
    }
  block(0, 0, 2.75, 1.22)
})
for (let d of [-1, 1]) chair(0.82 + d * 0.318, -7.537, -d * 0.083)
// North is -Z. Both appliances open out from the kitchen towards the garden.
parent = S
group(pi, -1.822, -5.851)
fit(0, 0)
const firebrick = mat(0xa05031, 3)
cy(ovenStone, 0, 0.472, 0, 0.824, 0.944)
cy(graphite, 0, 0.135, 0, 0.844, 0.075)
cy(floor, 0, 0.955, 0, 0.957, 0.12)
let ovenGeo = field([-1, -0.02, -1], [1, 1.22, 1], [86, 61, 86], (x, y, z) => {
  let dome = edge(Math.hypot(x, y * 0.97, z) - 0.898, -y, 0.025)
  let inner = Math.hypot(x, y * 1.25, z) - 0.676
  let arch = edge(Math.hypot(x, Math.max(y - 0.195, 0)) - 0.37, 0.19 - z, 0.022)
  return edge(dome, -Math.min(inner, arch), 0.024)
})
obj(ovenGeo, clayShell, 0, 1.014, 0)
soft(graphite, 0, 1.026, 0.37, 0.743, 0.019, 1.32, 0.009)
for (let j = 0; j < 13; j++) {
  let angle = ((j + 0.5) * pi) / 13
  let o = soft(
    j % 3 === 0 ? ovenStone : firebrick,
    0.432 * c(angle),
    1.197 + 0.432 * s(angle),
    0.785,
    0.121,
    0.095,
    0.316,
    0.012,
  )
  o.rotation.z = angle
}
for (let d of [-1, 1]) soft(firebrick, d * 0.433, 1.111, 0.801, 0.122, 0.17, 0.3, 0.012)
for (let j = -1; j <= 1; j++) {
  beam(wood, [j * 0.145, 1.088, 0.12], [j * 0.123, 1.088, 0.625], 0.059)
  beam(ember, [j * 0.144, 1.131, 0.106], [j * 0.122, 1.127, 0.524], 0.022)
}
cy(metalDark, 0, 2.118, -0.26, 0.118, 0.637)
cy(metalDark, 0, 2.438, -0.26, 0.198, 0.041)
cy(champagne, 0, 1.909, -0.26, 0.15, 0.068)
block(0, 0, 1.861, 1.854)
parent = S
grab('Solar terrace grill', () => {
  group(pi, 1.85, -5.89)
  fit(0, 0)
  for (let x of [-0.694, 0.694])
    for (let z of [-0.28, 0.28]) {
      cy(satin, x, 0.178, z, 0.027, 0.156)
      let wheel = cy(graphite, x, 0.088, z, 0.088, 0.062)
      wheel.rotation.z = pi / 2
      cy(satin, x, 0.088, z, 0.05, 0.065).rotation.z = pi / 2
    }
  soft(metalDark, 0, 0.503, 0, 1.617, 0.632, 0.792, 0.068)
  for (let d of [-1, 1]) {
    soft(satin, d * 0.386, 0.519, 0.398, 0.751, 0.535, 0.037, 0.014)
    soft(metalDark, d * 0.115, 0.534, 0.431, 0.026, 0.302, 0.045, 0.011)
    soft(satin, d * 1.03, 0.946, 0, 0.505, 0.077, 0.748, 0.03)
    soft(graphite, d * 1.041, 0.992, 0, 0.437, 0.018, 0.599, 0.009)
    box(metalDark, d * 0.845, 0.833, 0, 0.067, 0.23, 0.482)
  }
  soft(graphite, 0, 0.924, 0, 1.694, 0.204, 0.876, 0.035)
  soft(satin, 0, 0.906, 0.432, 1.676, 0.24, 0.085, 0.038)
  const display = canvasMap(512, 136, (g, w, h) => {
    g.fillStyle = '#0c171c'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#c2ebeb'
    g.font = '54px monospace'
    g.fillText('245°   180°', 48, 81)
    g.fillStyle = '#f59d56'
    g.fillRect(48, 103, 168, 4)
    g.fillRect(315, 103, 109, 4)
  })
  obj(new T.PlaneGeometry(0.431, 0.113), new T.MeshBasicMaterial({ map: display }), 0, 0.914, 0.478)
  for (let k of [-3, -2, 2, 3]) {
    let x = k * 0.211
    cy(glow, x, 0.906, 0.486, 0.077, 0.02).rotation.x = pi / 2
    cy(graphite, x, 0.906, 0.517, 0.066, 0.069).rotation.x = pi / 2
    box(satin, x, 0.947, 0.553, 0.006, 0.023, 0.007)
  }
  for (let i = -24; i <= 24; i++)
    beam(satin, [i * 0.031, 1.049, -0.349], [i * 0.031, 1.049, 0.377], 0.007)
  for (let i of [-1, 1]) beam(metalDark, [-0.79, 1.045, 0.29 * i], [0.79, 1.045, 0.29 * i], 0.011)
  const lid = group(0, 0, -0.388)
  lid.position.y = 1.012
  lid.rotation.x = 0.416
  soft(metalDark, 0, 0.38, 0, 1.655, 0.786, 0.177, 0.083)
  soft(satin, 0, 0.384, 0.085, 1.535, 0.648, 0.061, 0.028)
  soft(graphite, 0, 0.384, 0.119, 1.414, 0.544, 0.035, 0.017)
  for (let d of [-1, 1]) beam(satin, [d * 0.574, 0.714, 0.071], [d * 0.574, 0.744, 0.255], 0.022)
  beam(satin, [-0.627, 0.744, 0.255], [0.627, 0.744, 0.255], 0.028)
  parent = lid.parent
  block(0, 0, 2.534, 0.943)
})
parent = S

// The garden uses a few batches of vertex-coloured leaves, stems, flowering bracts and fruit.
// One seeded layout is shared by the lab preview and the standalone walkthrough.
parent = S
{
  let key = 4975
  const rand = () => (key = (Math.imul(key, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = (a) => a[Math.floor(rand() * a.length)]
  const foliageGroup = group(0)
  foliageGroup.scale.set(1 / K, 1, 1 / K)
  const start = (a, d, h = 0) => new V(s(a) * d, h, c(a) * d)
  const offset = (p, a, d, h = 0) => p.clone().add(start(a, d, h))
  const radial = (a, d) => new V(K * d * s(a), -0.039, K * d * c(a))
  const col = (base, t = 1) => new T.Color(base).multiplyScalar(t)
  let v = [],
    rgb = [],
    indices = []
  function point(p, t) {
    v.push(p.x, p.y, p.z)
    rgb.push(t.r, t.g, t.b)
    return v.length / 3 - 1
  }
  function quad(a, b, c, d) {
    indices.push(a, b, d, b, c, d)
  }
  const plantSkin = new T.MeshStandardMaterial({
    roughness: 0.71,
    side: T.DoubleSide,
    vertexColors: true,
  })
  function flush() {
    if (!indices.length) return
    let g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    let m = obj(g, plantSkin, 0, 0, 0)
    m.userData.greenery = true
    v = []
    rgb = []
    indices = []
  }
  function rod(base, end, r1, r2, tone, N = 6) {
    const axis = end.clone().sub(base).normalize()
    let A = axis
      .clone()
      .cross(Math.abs(axis.z) < 0.99 ? new V(0, 0, 1) : new V(1, 0, 0))
      .normalize()
    let B = axis.clone().cross(A),
      k = v.length / 3
    for (let j = 0; j < N; j++) {
      let a = (2 * pi * j) / N,
        U = A.clone().multiplyScalar(c(a)).addScaledVector(B, s(a))
      let tint = col(tone, 0.77 + 0.27 * rand())
      point(base.clone().addScaledVector(U, r1), tint)
      point(end.clone().addScaledVector(U, r2), tint)
    }
    for (let j = 0; j < N; j++) {
      let x = k + j * 2,
        y = k + ((j + 1) % N) * 2
      quad(x, y, y + 1, x + 1)
    }
  }
  function fruit(p, w, h, color, N = 8) {
    let u = v.length / 3
    for (let i = 0; i <= 5; i++) {
      let b = (i * pi) / 5
      for (let j = 0; j < N; j++) {
        let t = (j * pi * 2) / N
        point(offset(p, t, s(b) * w, -c(b) * h), col(color, 0.56 + i * 0.15))
        if (i) {
          let a = u + i * N + j,
            k = u + i * N + ((j + 1) % N)
          quad(a - N, k - N, k, a)
        }
      }
    }
  }
  function leafBlade(p, angle, span, rise, width, hump, tone, k = 3, twist = 0) {
    let startIx = v.length / 3
    for (let j = 0; j <= k; j++) {
      let f = j / k
      let q = offset(p, angle, span * f, f * rise + hump * 4 * f * (1 - f))
      const w =
        width * (0.002 + Math.pow(Math.max(0, s(pi * f)), 0.83)) * (1 + 0.084 * s(12 * f + twist * 5))
      let t = 0.5 + f * 0.54
      point(offset(q, angle + pi / 2, -w, -w * (0.32 - twist)), col(tone, t))
      point(offset(q, angle + pi / 2, w, -w * (0.32 + twist)), col(tone, t * 0.91))
      if (j) {
        let b = startIx + j * 2
        quad(b - 2, b - 1, b + 1, b)
      }
    }
  }
  function palm(p, H) {
    let turn = rand() * 6.28
    let trunk = (u) => offset(p, turn, 0.112 * H * u * u, H * u)
    for (let j = 0; j < 32; j++) {
      let d = (0.154 + 0.074 * Math.exp(-j * 0.35)) * (1 - (0.14 * j) / 32)
      rod(
        trunk(j / 32),
        trunk((j + 1) / 32),
        d,
        d * 0.93,
        j > 28 ? 0x6a713a : pick([0x866a50, 0x69503b, 0x695642]),
        9,
      )
      rod(trunk((j + 0.88) / 32), trunk((j + 1) / 32), d * 1.025, d * 1.075, 0xb49a76, 9)
    }
    const core = trunk(1)
    for (let j = 0; j < 17; j++) {
      const angle = j * 2.4 + turn,
        L = 1.37 + Math.min(1, j * 0.18) * 1.38 + rand() * 0.58,
        h = 1.81 - j * 0.231
      let midrib = (f) => offset(core, angle, L * (f - 0.148 * f * f), h * f + 3.94 * f * (1 - f))
      const palette = [0x55732b, 0x658529, 0x799033, 0x416627, 0x2c5521, 0x466f23]
      let tone = pick(palette)
      for (let n = 0; n < 7; n++)
        rod(midrib(n / 7), midrib((n + 1) / 7), 0.04 - 0.0047 * n, 0.035 - 0.0047 * n, 0x8c9742, 4)
      for (let n = 0; n < 23; n++) {
        let f = 0.087 + n * 0.039 + rand() * 0.019
        let base = midrib(f)
        for (let d of [-1, 1]) {
          let w = 0.53 * (0.24 + s(f * pi) ** 0.66) * (0.82 + rand() * 0.33)
          leafBlade(
            base,
            angle + d * (1.12 - 0.57 * f),
            w,
            -w * (0.6 + f * 0.33 + rand() * 0.23),
            0.054 + 0.019 * rand(),
            0.093,
            col(tone, 0.74 + rand() * 0.55),
            2,
            d * 0.62,
          )
        }
      }
    }
    for (let i = 0; i < 7; i++)
      fruit(offset(core, i * 2.39, 0.209, -0.19 - 0.27 * rand()), 0.146, 0.183, 0x8c903d)
  }
  function orchard(p, H, kind) {
    let spread = H * 0.408
    const hues =
      kind === 0
        ? [0x284d15, 0x52751f, 0x345a1e, 0x5c8028]
        : kind === 1
          ? [0x395610, 0x688424, 0x46691b, 0x768b28]
          : [0x274721, 0x356028, 0x476b25, 0x597131]
    let trunk = offset(p, rand() * pi, 0.166, H * 0.343)
    rod(p, trunk, 0.17, 0.113, 0x6e5138, 10)
    for (let j = 0; j < 9; j++) {
      let t = 2.4 * j + rand() * 0.22
      let end = offset(trunk, t, (0.4 + 0.6 * rand()) * spread * 0.766, H * (0.18 + 0.29 * rand()))
      rod(trunk, end, 0.083, 0.032, 0x684d35)
      for (let l = 0; l < 8; l++) {
        let a = l * 2.4 + 0.15 * j,
          r = spread * (0.13 + rand() * 0.39)
        let bud = offset(end, a, r, (rand() - 0.37) * H * 0.292)
        rod(end, bud, 0.027, 0.009, 0x765937, 4)
        let tone = pick(hues)
        for (let m = 0; m < 25; m++) {
          let az = m * 2.4 + rand() * 0.6
          let foot = offset(bud, az, rand() * 0.245, (rand() - 0.5) * 0.46)
          leafBlade(
            foot,
            az,
            0.19 + rand() * 0.304,
            (rand() - 0.67) * 0.438,
            0.055 + rand() * 0.061,
            0.046 + rand() * 0.066,
            col(tone, 0.69 + rand() * 0.67),
            2,
            rand() - 0.5,
          )
        }
        if (rand() < 0.68) {
          const w = 0.083 + 0.032 * rand(),
            stem = offset(bud, a, 0.33, -0.236)
          rod(bud, stem, 0.007, 0.003, 0x51562c, 3)
          fruit(stem, w, kind === 2 ? w * 1.65 : w, [0xff8b16, 0xeed54c, 0xc08128][kind])
        }
      }
    }
  }
  const flowerTones = [0xe43567, 0xf98225, 0xec448b, 0xffe6bb, 0xb72d78, 0xf66532]
  function bloom(p, angle, h, tone) {
    const t = offset(p, angle, 0.22, h)
    rod(p, t, 0.011, 0.006, 0x43732a, 3)
    for (let i = 0; i < 6; i++)
      leafBlade(
        t,
        angle + i * 1.047,
        0.082,
        0.046 + 0.041 * rand(),
        0.053,
        0.021,
        col(tone, 0.86 + rand() * 0.36),
        2,
      )
    fruit(offset(t, 0, 0, 0.038), 0.028, 0.034, 0xffc53c, 5)
  }
  function herb(p, h, variant, flower) {
    let palette = variant
      ? [0x71982a, 0x44762d, 0x2a651c, 0x27512a]
      : [0x2e5c27, 0x538a39, 0x629443, 0x759a28]
    for (let i = 0; i < 15; i++) {
      let a = i * 2.4 + p.z
      let H = h * (0.29 + 0.71 * rand())
      leafBlade(
        p,
        a,
        h * 0.58 + rand() * 0.202,
        H * 0.84,
        0.05 + (variant ? 0.045 : 0.122) * H,
        0.094 + 0.27 * H,
        pick(palette),
        7,
        (rand() - 0.5) * 1.16,
      )
    }
    if (flower) for (let i = 0; i < 5; i++) bloom(p, i * 2.4, h * (0.94 + 0.32 * rand()), flower)
  }
  // Keep planting beyond the hardscapes. Leave a broad opening on the axis of each terrace.
  for (let j = 0; j < 4; j++) {
    const a = (j * pi) / 2,
      side = j % 2
    const center = offset(radial(a, 5.18), a + pi / 2, side ? -1.04 * K : 0)
    let rr = (side ? 2.59 : 3.14) * K
    for (let d of [-1, 1]) {
      let low = 0.222,
        hi = side ? (d < 0 ? 1.052 : 1.007) : 1.21
      for (let i = 0; i < 22; i++) {
        let t = a + d * (low + ((hi - low) * i) / 21)
        let at = offset(center, t, rr + 0.57 + 0.24 * rand())
        herb(at, 0.386 + 0.27 * rand(), true, pick(flowerTones))
        if (i % 2 === 0)
          herb(offset(center, t, rr + 1.22), 0.66 + 0.6 * rand(), false, i % 4 ? 0 : flowerTones[j])
        if (i % 8 === 7) flush()
      }
      flush()
    }
    for (let d of [-1, 1]) {
      let t = a + d * 0.51
      orchard(radial(t, 10.12 + rand() * 0.52), 3.38 + rand() * 1.48, (j + (d > 0 ? 1 : 0)) % 3)
      flush()
      palm(radial(a + d * 0.249, 11.24 + rand() * 1.2), 4.63 + rand() * 2.36)
      flush()
    }
    orchard(radial(a + 0.813, 11.567), 4.78, (j + 2) % 3)
    flush()
    for (let h = 0; h < 12; h++)
      herb(
        radial(a + 0.72 + (h - 6) * 0.058, 8.74 + rand() * 0.68),
        0.66 + 0.66 * rand(),
        false,
        h % 3 ? 0 : pick(flowerTones),
      )
    flush()
    // A drifting edge of smaller flowers in front of the tall planting.
    for (let sideSign of [-1, 1]) {
      let band = pick([0xec4788, 0xff7145, 0xffba3f, 0xffe0c1])
      for (let q = 0; q < 36; q++) {
        let u = a + sideSign * (0.243 + q * 0.019 + 0.018 * rand())
        let at = offset(center, u, rr + 0.18 + 0.176 * rand())
        if (q % 7 === 0) band = pick(flowerTones)
        for (let f = 0; f < 5; f++)
          leafBlade(
            at,
            f * 2.4,
            0.19 + rand() * 0.1,
            0.2 + rand() * 0.12,
            0.049,
            0.095,
            pick([0x637c20, 0x43551b, 0x775d26]),
            3,
            rand() - 0.5,
          )
        bloom(at, u + 0.55, 0.28 + rand() * 0.17, band)
        if (q % 12 === 11) flush()
      }
    }
    flush()
  }
  parent = S
}

let pad = document.createElement('canvas')
pad.width = pad.height = 128
let ctx = pad.getContext('2d'),
  gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
gradient.addColorStop(0, '#210d00aa')
gradient.addColorStop(0.45, '#210d0055')
gradient.addColorStop(1, '#210d0000')
ctx.fillStyle = gradient
ctx.fillRect(0, 0, 128, 128)
let shade = new T.MeshBasicMaterial({
  map: new T.CanvasTexture(pad),
  transparent: true,
  depthWrite: false,
})
for (let bb of blocks) {
  let [x, z, w, d, t] = bb
  let o = (bb.pad = obj(new T.PlaneGeometry(w * 2 + 0.76, d * 2 + 0.76), shade, x, 0.021, z))
  o.rotation.set(-pi / 2, t, 0, 'YXZ')
}
let night = false
function lights() {
  S.environmentIntensity = night ? 0.065 : 0.23
  garden.material.color.setScalar(night ? 0.09 : 0.86)
  S.background = new T.Color(night ? 0x273552 : 0xcce4ef)
  S.fog = new T.FogExp2(S.background, 0.0088)
  sky.intensity = night ? 0.19 : 0.6
  sun.intensity = night ? 0.1 : 5.4
  fill.intensity = night ? 6 : 4.1
}
lights()
$('light').onclick = () => {
  night = !night
  lights()
  $('light').textContent = night ? 'Day' : 'Dusk'
}
// The fitted units share the same pivot and tangent as the bedroom divider.
const suiteShots = [],
  fabricSeats = []
const suiteItemStart = items.length
function dressingRoom(side) {
  const west = side < 0,
    room = west ? 'West' : 'East'
  const phi = pi / 4 + ((west ? 2 : 1) * pi) / 2 - side * 0.259 - (side * pi) / 2
  const dressWall = () => {
    parent = S
    divider(west ? 2 : 1)
    const unit = group((-side * pi) / 2, -side * 0.079, 3.939)
    unit.scale.set(1 / K, 1, 1 / K)
    return unit
  }
  const marble = surface(1, 0xffe5c3)
  marble.normalScale.setScalar(0.19)
  marble.roughness = 0.34
  const textile = linen.clone()
  textile.color.set(0xffeed5)
  textile.normalScale.setScalar(0.32)
  const glowRing = new T.MeshBasicMaterial({ color: 0xffdea0 })
  const spice = new T.MeshStandardMaterial({ color: 0xac5024, roughness: 0.32, metalness: 0.27 })
  // Parallel flutes with continuous highlights and a dark seam between ribs.
  function flutes(center, w, y, h, z, bevel) {
    const n = Math.round(w / 0.036)
    const geo = new T.PlaneGeometry(w, h, n * 8, 8)
    const { position: p, uv } = geo.attributes
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j),
        v = p.getY(j)
      const round = Math.max(0, Math.abs(x) - w / 2 + bevel)
      const rise = Math.sqrt(Math.max(0, bevel * bevel - round * round)) - bevel
      p.setZ(j, rise + 0.0047 * Math.cos((x / w + 0.5) * n * pi * 2))
      p.setY(j, v * (1 + (2 * rise) / h))
      uv.setXY(j, v * 0.64, x * 0.82)
    }
    geo.computeVertexNormals()
    obj(geo, wood, center, y, z)
  }
  function robe(x, y, z, col, len) {
    const m = linen.clone()
    m.color.set(col)
    m.side = T.DoubleSide
    const dress = new T.CylinderGeometry(0.088, 0.128, len, 44, 18, true),
      at = dress.attributes.position
    for (let i = 0; i < at.count; i++) {
      const a = Math.atan2(at.getX(i), at.getZ(i)),
        v = 0.5 - at.getY(i) / len
      const shoulders = 0.35 + 0.72 * T.MathUtils.smoothstep(v, 0, 0.11)
      at.setXYZ(
        i,
        (0.063 + 0.008 * c(a * 7 + v)) * s(a) * shoulders,
        at.getY(i) + 0.012 * s(6 * a) * v,
        (0.156 + 0.015 * s(9 * a + v) + 0.04 * v) * c(a) * shoulders,
      )
    }
    dress.computeVertexNormals()
    obj(dress, m, x, y - len / 2, z)
    curveTube(
      brass,
      [
        [x, y, z],
        [x, y + 0.048, z],
        [x, y + 0.085, z + 0.022],
        [x, y + 0.078, z - 0.024],
        [x, y + 0.052, z - 0.026],
      ].map((p) => new V(...p)),
      0.004,
    )
    for (let d of [-1, 1]) {
      beam(wood, [x, y, z], [x, y - 0.09, z + d * 0.162], 0.009)
      const sleeve = soft(m, x, y - 0.35, z + d * 0.154, 0.091, 0.52, 0.102, 0.04)
      sleeve.rotation.x = -d * 0.126
    }
  }
  grab(room + ' wardrobe', () => {
    let base = dressWall()
    base.updateWorldMatrix(true, false)
    function camera(name, X, Z, look, down) {
      const spot = base.localToWorld(new V(X, 0, Z))
      suiteShots.push([room + ' ' + name, spot.x, spot.z, phi + look, down])
    }
    camera('dressing room', 0.045, 3.51, 0, 0.102)
    camera('closet', -0.29, 2.24, 0.41, 0.048)
    soft(wood, -1.208, 1.246, 0.049, 1.698, 2.478, 0.078, 0.033)
    for (const [x, w] of [
      [-1.726, 0.675],
      [-0.61, 0.513],
    ]) {
      soft(wood, x, 1.245, 0.303, w, 2.472, 0.538, 0.084)
      flutes(x, w - 0.012, 1.245, 2.447, 0.582, 0.076)
    }
    for (const y of [0.08, 0.525, 1.92, 2.44]) {
      soft(wood, -1.127, y, 0.3, 0.558, 0.07, 0.514, 0.016)
      if (y > 0.5) box(opal, -1.127, y - 0.038, 0.468, 0.506, 0.007, 0.016)
    }
    beam(brass, [-1.413, 1.823, 0.35], [-0.824, 1.823, 0.35], 0.013)
    ;[0xffecd0, 0xefe1c9, 0xa84a24].forEach((col, j) =>
      robe(-1.29 + j * 0.16, 1.751, 0.345, col, 1.055 - 0.057 * j),
    )
    cy(weave, -1.122, 0.269, 0.339, 0.163, 0.292)
    cy(brass, -1.122, 0.419, 0.339, 0.166, 0.009)
    cy(weave, -1.122, 0.437, 0.339, 0.17, 0.025)
    cy(brass, -1.122, 0.461, 0.339, 0.026, 0.028)
    let pot = group(0, -1.11, 0.308)
    pot.position.y = 1.958
    tropic(0, 0, 0.42)
    parent = base
    block(-1.202, 0.305, 1.73, 0.59)
  })
  grab(room + ' dresser', () => {
    let base = dressWall(),
      mid = 0.839
    contactShade(0.86, 0.007, 0.299, 3.0, 1.33, 0.38)
    soft(marble, mid, 0.782, 0.301, 2.337, 0.099, 0.583, 0.046)
    for (let d of [-1, 1]) {
      const x = mid + d * 0.757
      soft(marble, x, 0.538, 0.294, 0.818, 0.464, 0.564, 0.107)
      soft(wood, x, 0.548, 0.324, 0.762, 0.391, 0.53, 0.094)
      flutes(x, 0.736, 0.55, 0.362, 0.597, 0.067)
      box(opal, x, 0.305, 0.353, 0.61, 0.009, 0.028)
    }
    const mirror = new Reflector(new T.CircleGeometry(0.711, 112), {
      color: 0xaaa8a5,
      textureWidth: 768,
      textureHeight: 768,
      multisample: 0,
      clipBias: 0.001,
    })
    mirror.position.set(mid, 1.62, 0.09)
    base.add(mirror)
    reflections.push(mirror)
    cy(dark, mid, 1.62, 0.045, 0.717, 0.076).rotation.x = pi / 2
    obj(new T.TorusGeometry(0.716, 0.009, 10, 120), brass, mid, 1.62, 0.091)
    obj(new T.TorusGeometry(0.731, 0.014, 10, 120), glowRing, mid, 1.62, 0.063)
    // Soft backlit rim on the wall, no extra shadow-map pass.
    const halo = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader:
        'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 v; void main(){float d=abs(length(v-.5)*2.02-.729);gl_FragColor=vec4(1.,.49,.145,.81*exp(-16.*d));}',
    })
    let ring = obj(new T.PlaneGeometry(2.02, 2.02), halo, mid, 1.62, 0.005)
    ring.userData.lightWash = true
    let bulb = new T.PointLight(0xffd699, 2.15, 3.3)
    bulb.position.set(0.098, 1.901, 1.08)
    base.add(bulb)
    const jar = new T.LatheGeometry(
      [
        [0.001, 0],
        [0.069, 0],
        [0.113, 0.045],
        [0.135, 0.125],
        [0.118, 0.172],
        [0.051, 0.216],
        [0.038, 0.268],
        [0.055, 0.285],
      ].map((a) => new T.Vector2(...a)),
      48,
    )
    obj(jar, spice, -0.084, 0.834, 0.294)
    const blossom = mat(0xbc3321, 3)
    for (let j = 0; j < 8; j++) {
      const a = j * 2.4,
        h = 1.226 + 0.142 * Math.sin(j * 1.86)
      const xx = -0.084 + 0.181 * c(a),
        zz = 0.294 + 0.121 * s(a)
      beam(wood, [-0.084, 1.053, 0.294], [xx, h + 0.135, zz], 0.0028)
      for (let k = 0; k < 4; k++)
        ball(
          blossom,
          xx + k * 0.011 * c(k),
          h + 0.13 - k * 0.022,
          zz + 0.027 * s(k),
          0.015,
          0.015,
          0.011,
        )
    }
    for (let j = 0; j < 2; j++) {
      soft(spice, 0.152 + 0.125 * j, 0.898, 0.384, 0.088, 0.132, 0.071, 0.015)
      cy(brass, 0.152 + 0.125 * j, 0.988, 0.384, 0.026, 0.048)
    }
    const p = group(0, 1.716, 0.269)
    p.position.y = 0.834
    tropic(0, 0, 0.712)
    parent = base
    block(mid, 0.299, 2.332, 0.579)
  })
  grab(room + ' ottoman', () => {
    dressWall()
    contactShade(0.839, 0.009, 0.897, 0.97, 0.91, 0.85)
    cy(brass, 0.839, 0.063, 0.897, 0.215, 0.108)
    const prof = [
      [0.002, 0.085],
      [0.216, 0.085],
      [0.253, 0.109],
      [0.266, 0.23],
      [0.259, 0.374],
      [0.241, 0.413],
      [0.193, 0.43],
      [0.001, 0.439],
    ]
    const line = new T.CatmullRomCurve3(prof.map(([x, y]) => new V(x, y, 0)))
    fabricSeats.push(
      obj(
        new T.LatheGeometry(
          line.getPoints(48).map((a) => new T.Vector2(a.x, a.y)),
          80,
        ),
        textile,
        0.839,
        0,
        0.897,
      ),
    )
    const welt = obj(new T.TorusGeometry(0.251, 0.004, 6, 72), textile, 0.839, 0.395, 0.897)
    welt.rotation.x = pi / 2
    fabricSeats.push(welt)
    block(0.839, 0.897, 0.52, 0.52)
  })
}
dressingRoom(-1)
dressingRoom(1)

let spots = [
  ['Atrium', -0.189, 2.103, -0.302, -0.125],
  ['Kitchen', 0, -3.13, 0, 0.126],
  ['Dining', 0, -4.76, pi, 0.104],
  ['Lounge', -0.729, 4.652, -0.7, 0.142],
  ['West bedroom', -3.982, 0.198, pi + 0.401, 0.061],
  ['East bedroom', 3.982, 0.198, pi - 0.401, 0.061],
  ['Oven patio', -0.01, -7.977, pi, 0.14],
  ['Entrance', 0, 7.6, 0],
]
spots.push(
  ...pods,
  ['Salon', -0.67, 3.22, 1.59, 0.084],
  ['Garden seating', 0.38, 5.478, pi + 0.651, 0.282],
  ['Oven terrace', -0.59, -5.427, 0.52, 0.075],
  ['South garden', 1.273, 7.875, -0.088, 0.262],
  ['Atrium south', 0.612, -1.31, pi + 0.192, -0.083],
  ['South terrace', 0.16, 7.91, 0, 0.078],
  ['East hammock', 5.97, 1.263, -1.96, 0.16],
  ['West hammock', -5.97, -1.263, 1.181, 0.16],
  ['Vanity', -5.79, 2.83, 0.454, 0.063],
  ['Reading nook', 0.15, 4.24, 0.914, 0.23],
  ['Screened windows', -3.24, 0.095, 1.55, -0.39],
)
spots.push(
  ['Skylight', 0, 0.87, 0, -1.275],
  ['Wall detail', -1.736, 1.025, 1.314, -0.051],
  ['Skylight controls', 1.387, -1.387, -pi / 4, 0.433],
  ['Clay oven', -1.665, -7.34, pi, 0.205],
  ['Grill', 1.751, -7.36, pi, 0.225],
  ['Garden dining', 0.15, -5.49, 0, 0.103],
  ['Full-height wall', -0.872, -3.883, 1.784, -0.202],
  ['Bath threshold', -4.111, 2.013, pi / 2 + 0.454, -0.24],
  ['Orchard', 2.9, 8.28, -1.13, 0.052],
  ['Garden kitchen', 0.06, -9.259, pi, 0.046],
  ['Patio shades', -0.184, 9.272, 0.03, -0.018],
  ['West bedroom door', -1.47, 0, pi / 2, 0.054],
  ['East bedroom door', 1.47, 0, -pi / 2, 0.054],
  ['Bath 1 · toilet door', -6.15, 2.99, 0, 0.096],
  ['Bath 2 · toilet door', 6.15, -2.99, pi, 0.096],
  ...suiteShots,
)
let x,
  z,
  yaw,
  pitch,
  dist,
  mode,
  keys = {},
  drag
for (let [name] of spots) $('rooms').add(new Option(name))
let spinning = false
function spin(v) {
  spinning = v
  $('spin').classList.toggle('on', v)
  $('spin').textContent = v ? 'Pause' : 'Auto-orbit'
}
$('spin').onclick = () => spin(!spinning)
$('hideRoof').onclick = () => {
  roof.visible = !roof.visible
  R.shadowMap.needsUpdate = true
  $('hideRoof').textContent = roof.visible ? 'Hide roof' : 'Show roof'
}
$('recenter').onclick = () => go('orbit')
$('az').oninput = (e) => {
  spin(false)
  yaw = (+e.target.value * pi) / 180
}
$('elev').oninput = (e) => (pitch = (+e.target.value * pi) / 180)
$('radius').oninput = (e) => (dist = +e.target.value)
function orbitUI(dt) {
  if (drag || keys.q || keys.e) spin(false)
  if (spinning) yaw += dt * 0.135
  let angle = ((((yaw * 180) / pi) % 360) + 360) % 360
  $('az').value = angle
  $('degrees').value = Math.round(angle) + '°'
  $('elev').value = (pitch * 180) / pi
  $('heightAngle').value = Math.round((pitch * 180) / pi) + '°'
  $('radius').value = dist
  $('meters').value = dist.toFixed(1) + ' m'
}
function go(m = 'walk') {
  releaseInput()
  const roomIndex = $('rooms').selectedIndex
  if ([4, 5].includes(roomIndex) || roomIndex >= spots.length - suiteShots.length) {
    $('bedRoom').value = spots[roomIndex][0].startsWith('East') ? 1 : 0
    syncSuite()
  }
  mode = m
  $('climate').open = false
  spin(false)
  $('orbitDock').hidden = m != 'orbit'
  $('hideRoof').textContent = 'Hide roof'
  document.body.classList.toggle('orbiting', m == 'orbit')
  if (m == 'orbit') $('orbitDock').open = innerWidth > 1030
  garden.visible = m == 'walk'
  R.shadowMap.needsUpdate = true
  roof.visible = m != 'plan' && m != 'top'
  for (let id of ['walk', 'orbit', 'plan', 'top']) $(id).classList.toggle('on', m == id)
  ;[, x, z, yaw] = spots[$('rooms').selectedIndex]
  pitch = m == 'walk' ? (spots[$('rooms').selectedIndex][4] ?? 0.02) : m == 'plan' ? 1.18 : 0.5
  pan.set(0, 0, 0)
  dist =
    m == 'top'
      ? 30 / Math.min(1, C.aspect)
      : m == 'orbit'
        ? 30 / Math.max(0.36, Math.min(1, C.aspect))
        : 24
  if (m != 'walk') yaw = 0
  C.fov =
    mode == 'walk'
      ? $('rooms').selectedIndex == 0
        ? 79
        : [4, 5].includes($('rooms').selectedIndex)
          ? 55
          : $('rooms').selectedIndex >= spots.length - suiteShots.length
            ? 61
            : 69
      : 68
  onresize()
}
for (let m of ['walk', 'orbit', 'plan', 'top']) $(m).onclick = () => go(m)
$('rooms').onchange = () => go()
$('reset').onclick = () => {
  $('rooms').selectedIndex = 0
  go()
}
$('full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
const el = R.domElement
el.tabIndex = -1
el.setAttribute('aria-label', 'House walkthrough')
function focusView() {
  el.focus({ preventScroll: true })
}
function releaseInput() {
  keys = {}
  if (drag && el.hasPointerCapture(drag.id)) el.releasePointerCapture(drag.id)
  releaseDrag()
  if (spinning) spin(false)
}
const inputTarget = (target) =>
  target?.isContentEditable || target?.matches?.('input, textarea, select, [role="slider"]')
const navigationKey = (e) => {
  const code = e.code || ''
  if (/^Key[WASDQER]$/.test(code)) return code.slice(3).toLowerCase()
  return e.key.toLowerCase()
}
// Always release the physical key, even when a menu, modifier or another widget
// took focus between keydown and keyup. Repeats cannot restart a cancelled walk.
window.addEventListener(
  'keyup',
  (e) => {
    delete keys[navigationKey(e)]
  },
  true,
)
for (const event of ['blur', 'pagehide']) window.addEventListener(event, releaseInput)
document.addEventListener('visibilitychange', releaseInput)
document.addEventListener('focusin', (e) => {
  if (e.target !== el && !e.target.matches('[data-k], #spin')) releaseInput()
})
document.addEventListener(
  'pointerdown',
  (e) => {
    if (e.target !== el && !e.target.closest('[data-k], #spin')) releaseInput()
  },
  true,
)
document.addEventListener('change', (e) => {
  if (e.target.tagName === 'SELECT') {
    releaseInput()
    focusView()
  }
})
for (const b of document.querySelectorAll('[data-k]')) {
  b.onpointerdown = (e) => {
    e.preventDefault()
    b.setPointerCapture(e.pointerId)
    keys[b.dataset.k] = 1
  }
  b.onlostpointercapture =
    b.onpointerup =
    b.onpointercancel =
      () => {
        delete keys[b.dataset.k]
      }
}
el.onwheel = (e) => {
  e.preventDefault()
  if (testing) {
    viewD = T.MathUtils.clamp(viewD * Math.exp(e.deltaY * 0.001), 0.59, 6.8)
    $('zoomLab').textContent = viewD < 2 ? 'Whole wall' : 'Close up'
    return
  }
  if (mode == 'walk') {
    C.fov = T.MathUtils.clamp(C.fov + e.deltaY * 0.05, 35, 90)
    onresize()
  } else dist = T.MathUtils.clamp(dist + e.deltaY * 0.016, 3, 75)
}
function free(x, z) {
  const d = mn(abs(x), abs(z)),
    a = mx(abs(x), abs(z))
  if (abs(a - cardinal) < 0.19 && d > 0.222 && d < 1.25) return false
  return (
    Math.hypot(x, z) < 10 &&
    !blocks.some(
      ([a, b, w, d, t], i) =>
        !blocks[i].inactive &&
        Math.abs((x - a) * c(t) - (z - b) * s(t)) < w + 0.13 &&
        Math.abs((x - a) * s(t) + (z - b) * c(t)) < d + 0.13,
    )
  )
}
for (let spot of spots) {
  let [, u, v] = spot
  let found = false
  for (let j = 0; j <= 20 && !found; j++)
    for (let k = 0; k < 32; k++) {
      let xx = u + j * 0.042 * s((k * pi) / 16),
        zz = v + j * 0.042 * c((k * pi) / 16)
      if (free(xx, zz) && free(Math.round(xx * 10) / 10, Math.round(zz * 10) / 10)) {
        spot[1] = xx
        spot[2] = zz
        found = true
        break
      }
    }
}
window.routes = () => {
  let Q = [[0, 22]],
    seen = new Set()
  for (let i = 0; i < Q.length; i++) {
    let [a, b] = Q[i]
    for (let [u, v] of [
      [a + 1, b],
      [a - 1, b],
      [a, b + 1],
      [a, b - 1],
    ]) {
      let id = u + ',' + v
      if (!seen.has(id) && Math.hypot(u, v) < 100 && free(u / 10, v / 10)) {
        seen.add(id)
        Q.push([u, v])
      }
    }
  }
  return spots
    .filter(([n, x, z]) => !seen.has(Math.round(x * 10) + ',' + Math.round(z * 10)))
    .map((p) => p[0])
}
window.check = () => [
  x,
  z,
  free(x, z),
  Array.from({ length: 16 }, (_, i) => (free(x + 0.1 * i * s(yaw), z + 0.1 * i * c(yaw)) ? 1 : 0)).join(
    '',
  ),
]
const composer = new EffectComposer(R)
composer.addPass(new RenderPass(S, C))
const ao = new GTAOPass(S, C, innerWidth, innerHeight)
ao.updateGtaoMaterial({ radius: 0.32, thickness: 0.6, samples: 12 })
ao.blendIntensity = 0.76
composer.addPass(ao)
composer.addPass(new OutputPass())
const aaStudio = new SMAAPass(el.width, el.height)
composer.insertPass(aaStudio, 2)
const gl = R.getContext(),
  timerExt = gl.getExtension('EXT_disjoint_timer_query_webgl2')
let query = null,
  measuring = false,
  lastGPU = null,
  nextGPU = 0
function startMeter() {
  if (!timerExt || R.xr.isPresenting) return
  if (query && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
    if (!gl.getParameter(timerExt.GPU_DISJOINT_EXT))
      lastGPU = gl.getQueryParameter(query, gl.QUERY_RESULT) * 0.000001
    gl.deleteQuery(query)
    query = null
  }
  if (!query && performance.now() > nextGPU) {
    query = gl.createQuery()
    gl.beginQuery(timerExt.TIME_ELAPSED_EXT, query)
    measuring = true
    nextGPU = performance.now() + 425
  }
}
function endMeter() {
  if (measuring) {
    gl.endQuery(timerExt.TIME_ELAPSED_EXT)
    measuring = false
  }
}

const cine = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, texel: { value: new T.Vector2() } },
  vertexShader:
    'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;
uniform vec2 texel;
varying vec2 u;
void main(){
vec3 src=texture2D(tDiffuse,u).rgb, bloom=vec3(0.);
for(int i=0;i<12;i++){
float f=float(i),a=f*2.4;
vec3 h=texture2D(tDiffuse,u+vec2(cos(a),sin(a))*texel*(2.+f*1.55)).rgb;
bloom+=max(h-vec3(.82),vec3(0.));
}
vec2 p=(u-.5)*2.;
float avg=0.;
for(int j=0;j<12;j++){vec2 v2=(vec2(j%4,j/4)+.5)/vec2(4.,3.);avg+=log(.045+dot(texture2D(tDiffuse,v2).rgb,vec3(.21,.72,.07)));}
float adaptation=clamp(.315/exp(avg/12.),.87,1.38);
vec3 v=src*vec3(1.065,1.018,.975)*adaptation+bloom*.047;
v=(v-.18)*1.077+.18;
v+=vec3(.009,.012,.017)*exp(-v*5.);
v*=1.-.135*pow(dot(p,p)*.73,1.45);
gl_FragColor=vec4(max(v,0.),1.);
}`,
})
composer.insertPass(cine, 2)
const defaultLook = 3 // Cinematic, zero-based
const lookDescriptions = [
  'PBR · Material maps and base lighting',
  'SDF geometry · Selected shapes use meshes built from distance fields',
  'SDF + lighting · Adds accent lights and stronger contact shadows',
  'Cinematic · Adds warm colour grading, glow and a subtle vignette',
  'Scene SDF · Traces a 3D distance grid with a detailed PBR guide',
]
let grade = defaultLook,
  frames = 0,
  lastTick = performance.now()
function tick() {
  if (grade === 4 && baking) {
    $('fps').textContent = '— FPS'
    $('ms').textContent = 'Building'
    return
  }
  let t = performance.now()
  frames++
  if (t - lastTick >= 850) {
    let rate = (frames * 1000) / (t - lastTick)
    $('fps').textContent = (rate < 10 ? rate.toFixed(1) : Math.round(rate)) + ' FPS'
    $('ms').textContent =
      lastGPU == null ? (1000 / rate).toFixed(1) + ' ms/frame' : lastGPU.toFixed(1) + ' ms GPU'
    $('fps').title = (1000 / rate).toFixed(1) + ' ms per frame · ' + el.width + ' × ' + el.height
    lastTick = t
    frames = 0
  }
}
function noticeSafe(i) {
  let btn = document.querySelector('#rawBtn')
  if (btn) btn.style.display = i === 4 ? 'block' : 'none'
  if (i !== 4) document.querySelector('#bakeNotice')?.setAttribute('hidden', '')
}
function setLook(i) {
  noticeSafe(i)
  grade = i
  $('look').selectedIndex = i
  $('look').title = lookDescriptions[i]
  legacy.forEach((o) => (o.visible = i === 0))
  forms.forEach((o) => (o.visible = i > 0))
  lamps.forEach((o) => (o.visible = i >= 2))
  highlights.forEach((o) => (o.visible = i >= 2))
  cine.enabled = i === 3
  ao.blendIntensity = i >= 2 ? 1.03 : 0.76
  lights()
  if (i >= 2) {
    fill.intensity = night ? 5.3 : 2.68
    sky.intensity = night ? 0.135 : 0.494
    sun.intensity = night ? 0.12 : 6.56
    S.environmentIntensity = night ? 0.07 : 0.265
  }
  R.toneMappingExposure = [1.04, 1.04, 1.13, 1.12, 1.13][i]
  R.shadowMap.needsUpdate = true
  lastGPU = null
  frames = 0
  lastTick = performance.now()
  $('fps').textContent = '— FPS'
  $('ms').textContent = 'Measuring'
}
$('light').onclick = () => {
  night = !night
  setLook(grade)
  $('light').textContent = night ? 'Day' : 'Dusk'
}
$('look').onchange = (e) => setLook(e.target.selectedIndex)
window.addEventListener('keydown', (e) => {
  if (
    !inputTarget(e.target) &&
    !e.repeat &&
    !testing &&
    /^[1-5]$/.test(e.key) &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey
  ) {
    e.preventDefault()
    setLook(Number(e.key) - 1)
  }
})
setLook(defaultLook)

let resize = onresize
onresize = () => {
  resize()
  composer.setSize(innerWidth, innerHeight)
}
let editing = false,
  chosen = null,
  wall = null,
  hist = [],
  lifting = null,
  pan = new V(),
  ray = new T.Raycaster(),
  ground = new T.Plane(new V(0, 1, 0), 0),
  zone = new T.Box3Helper(new T.Box3(), 0xfcca64),
  key = 'akwaaba-atelier-v7'
zone.visible = false
S.add(zone)
const labels = [
  'House walls',
  'Main floor',
  'Bathroom interiors',
  'Bathroom floors',
  'Ceiling connectors',
  'Timber & furniture',
  'Doors',
  'Woven ceiling',
  'Patios',
]
const types = [
  'Lime plaster',
  'Honed concrete',
  'Bamboo',
  'Smoked walnut',
  'White oak',
  'Marble tile',
  'Marble mosaic',
  'Long porcelain',
  'Terrazzo',
  'Oak boards',
  'Woven cane',
]
let scheme = [
  [0, '#fff8ed'],
  [1, '#ffe6ce'],
  [7, '#fffaf1'],
  [6, '#fff7eb'],
  [0, '#fff8ed'],
  [3, '#d5a67d'],
  [3, '#87664e'],
  [10, '#a87c55'],
  [8, '#efddc5'],
]
let parts = labels.map(() => []),
  available = labels.map((_, i) =>
    [5, 6].includes(i) ? [2, 3, 4, 9] : i === 7 ? [10, 2, 3, 4] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  )
function surface(t, col) {
  let m = new T.MeshStandardMaterial({ color: col })
  if (t === 10) {
    m = weave.clone()
    m.color.set(col)
    return m
  }
  let b = [0, 3, 1, 4, 5, 6, 7, 8, 9, 10][t]
  finish(m, b, col, t === 0 ? 0.12 : 0.6, t === 5 ? 0.46 : 0.88)
  m.aoMapIntensity = 0.26
  if (t === 0 || t === 1) {
    m.onBeforeCompile = (sh) =>
      (sh.fragmentShader = sh.fragmentShader.replace(
        '#include <map_fragment>',
        t === 0
          ? 'diffuseColor.rgb*=.66+.44*texture2D(map,vMapUv).rgb;'
          : 'diffuseColor.rgb*=.34+.52*texture2D(map,vMapUv).rgb;',
      ))
    m.customProgramCacheKey = () => 'studio' + t
  }
  return m
}
function project(o, i) {
  let g = (o.geometry = o.geometry.clone()),
    p = g.attributes.position,
    uv = new T.BufferAttribute(new Float32Array(p.count * 2), 2)
  let a = new V(),
    mt = o.matrixWorld.elements
  for (let j = 0; j < p.count; j++) {
    a.fromBufferAttribute(p, j).applyMatrix4(o.matrixWorld)
    let u = a.x * K,
      v = a.z * K
    if (![1, 3, 8].includes(i)) {
      let face = g.attributes.normal
      let edgeFace = o.userData.roundedReturn
        ? false
        : o.userData.curve
          ? Math.abs(face.getX(j)) > 0.8
          : o.scale.x > o.scale.z
            ? Math.abs(face.getX(j)) > 0.8
            : Math.abs(face.getZ(j)) > 0.8
      if (edgeFace) {
        u = o.scale.x > o.scale.z ? p.getZ(j) * o.scale.z * K : p.getX(j) * o.scale.x * K
      } else if (o.userData.curve) {
        let ang = Math.atan2(a.x, a.z)
        if (i === 2 || o.userData.podOutside) {
          let local = Math.atan2(p.getX(j) * o.scale.x, o.userData.curve + p.getZ(j) * o.scale.z)
          u = o.userData.tileU + local * o.userData.curve * K * o.parent.parent.scale.x
        } else u = ang * 5.15 * K
      } else if (o.geometry.attributes.rim) {
        let ref = o.scale.x > o.scale.z ? 0 : 8
        u = ((a.x * mt[ref] + a.z * mt[ref + 2]) * K) / Math.hypot(mt[ref], mt[ref + 2])
      } else u = Math.abs(mt[0]) > Math.abs(mt[2]) ? u : v
      v = a.y
      if (Math.abs(face.getY(j)) > 0.75) {
        u = a.x * K
        v = a.z * K
      }
    }
    uv.setXY(j, u / (i === 0 || i === 4 ? 1 : 2), v / (i === 0 || i === 4 ? 1 : 2))
  }
  g.setAttribute('uv', uv)
}
const samples = Object.fromEntries(Object.keys(targets).map((k) => [k, []]))
const appliedStudies = new Map()
const sampleOriginal = new WeakMap()
S.updateMatrixWorld(true)
S.traverse((o) => {
  if (!o.isMesh) return
  if (o.material === wood) samples.wood.push(o)
  if (o.material === reed) samples.bamboo.push(o)
  if ([glass, clear, bandGlass].includes(o.material)) samples.glass.push(o)
  if (o.material === blue || fabricSeats.includes(o)) samples.furniture.push(o)
  if ([1, 3].includes(o.userData.surface)) samples.floor.push(o)
  let m = o.material,
    i = o.userData.surface
  if (i == null)
    i =
      m === doorMat
        ? 6
        : m === weave
          ? 7
          : m === wood || m === reed
            ? 5
            : m === earth
              ? o.position.y > 2.25 || o.geometry === archGeo
                ? 4
                : 0
              : -1
  if (i < 0) return
  if (
    !o.userData.junction &&
    [0, 1, 2, 3, 4, 8].includes(i) &&
    o.geometry !== archGeo &&
    o.geometry !== jambGeo
  )
    project(o, i)
  parts[i].push(o)
  o.userData.surface = i
})
let skin = [],
  atriumTimber
function refresh(i) {
  let old = skin[i],
    m = surface(...scheme[i])
  let mineral = [0, 4].includes(i) && scheme[i][0] === 0
  if (mineral) m = lime(m, recipe)
  if ([5, 6, 7].includes(i)) m.side = T.DoubleSide
  if ([0, 3].includes(i)) m.side = T.DoubleSide
  skin[i] = m
  if (i === 5) {
    atriumTimber?.dispose()
    atriumTimber = m.clone()
    atriumTimber.color.multiplyScalar(0.68)
  }
  for (let o of parts[i]) {
    o.customDepthMaterial = undefined
    o.material = o.userData.atriumWood ? atriumTimber : m
    if (o.geometry.attributes.rim && [0, 4].includes(i))
      relief(o, mineral ? recipe : { ...recipe, method: 0 }, 1 / K)
  }
  old?.dispose()
  R.shadowMap.needsUpdate = true
}
function refreshAll() {
  labels.forEach((_, i) => refresh(i))
}
refreshAll()
for (const meshes of Object.values(samples)) for (const o of meshes) sampleOriginal.set(o, o.material)
function resetStudy(kind) {
  const entry = appliedStudies.get(kind)
  if (!entry) return
  for (const o of samples[kind]) {
    const i = o.userData.surface
    o.material = o.userData.atriumWood ? atriumTimber : skin[i] || sampleOriginal.get(o)
  }
  entry.dispose()
  appliedStudies.delete(kind)
}
function applyStudy(v) {
  const template = swatches.find((t) => t.kind === v?.kind && t.tag === v.tag)
  if (!template || ![0, 1].includes(v.tech) || !/^#[0-9a-f]{6}$/i.test(v.paint))
    throw Error('Unknown finish')
  const cfg = { ...template, tech: v.tech, paint: v.paint }
  for (const key of [
    'angle',
    'scale',
    'repeatX',
    'repeatY',
    'scaleX',
    'scaleY',
    'offsetX',
    'offsetY',
    'grain',
    'rough',
    'cover',
  ]) {
    if (
      !Number.isFinite(v[key]) ||
      Math.abs(v[key]) > 360 ||
      (/^(scale|repeat)/.test(key) && v[key] < 0.1)
    )
      throw Error('Invalid texture transform')
    cfg[key] = v[key]
  }
  const src = sampleMaps(cfg.source, (id) => maps.slice(id * 3, id * 3 + 3))
  const entry = makeFinish(cfg, src)
  resetStudy(cfg.kind)
  for (const o of samples[cfg.kind]) o.material = entry.mat
  appliedStudies.set(cfg.kind, { ...entry, cfg })
  R.shadowMap.needsUpdate = true
}
let finishes = [
  skin[0],
  lime(surface(0, 0xd69672), standardMix()),
  surface(3, 0xb69a84),
  surface(1, 0xffffff),
  lime(surface(0, 0x304969), standardMix()),
  lime(surface(0, 0x9aaf93), standardMix()),
]
for (let t of [4, 5, 6, 7, 8, 9]) {
  finishes.push(surface(t, 0xffffff))
  $('finish').add(new Option(types[t]))
}
labels.forEach((v, i) => $('surface').add(new Option(v, i)))
function syncFinish() {
  let i = +$('surface').value
  $('styleM').replaceChildren(...available[i].map((t) => new Option(types[t], t)))
  $('styleM').value = scheme[i][0]
  $('tint').value = scheme[i][1]
  $('hexM').textContent = scheme[i][1]
}
function updateStudio() {
  let i = +$('surface').value
  if (i === 5) {
    resetStudy('wood')
    resetStudy('bamboo')
  }
  if (i === 1 || i === 3) resetStudy('floor')
  scheme[i] = [+$('styleM').value, $('tint').value]
  $('hexM').textContent = scheme[i][1]
  if ([0, 2].includes(i))
    wallParts.forEach((o, j) => {
      if (o.userData.surface === i) wallState[j] = 0
    })
  refresh(i)
}
$('surface').onchange = syncFinish
$('styleM').onchange = () => {
  push()
  updateStudio()
}
$('tint').onpointerdown = () => push()
$('tint').oninput = updateStudio
$('whiteM').onclick = () => {
  push()
  $('tint').value = '#ffffff'
  updateStudio()
}
syncFinish()

let wallState = wallParts.map(() => 0)
function place(it, x, z, a) {
  let { root, center, bounds, orig } = it
  root.position.set(x, 0, z)
  root.rotation.y = a
  bounds.forEach((v, i) => {
    let [u, w, , , t] = orig[i],
      dx = u - center.x,
      dz = w - center.z
    v[0] = x + dx * c(a) + dz * s(a)
    v[1] = z - dx * s(a) + dz * c(a)
    v[4] = t + a
    if (v.pad) {
      v.pad.position.set(v[0], 0.021, v[1])
      v.pad.rotation.y = v[4]
    }
  })
  R.shadowMap.needsUpdate = true
}
function paint(i, n) {
  let o = wallParts[i],
    index = o.userData.surface
  o.customDepthMaterial = undefined
  o.material = n ? finishes[n] : skin[index]
  if (o.geometry.attributes.rim && index === 0)
    relief(
      o,
      o.material.userData.mineral ? (n ? standardMix() : recipe) : { ...recipe, method: 0 },
      1 / K,
    )
  wallState[i] = n
}
function color(n) {
  $('palette').selectedIndex = n
  rugs.forEach((o) => (o.material = palettes[n]))
}
const sofaItem = items.find((it) => it.label === 'Sofa')
function showSofa(visible) {
  sofaItem.root.visible = visible
  for (let bb of sofaItem.bounds) {
    bb.inactive = !visible
    if (bb.pad) bb.pad.visible = visible
  }
  $('sofaVis').textContent = visible ? 'Hide sofa' : 'Show sofa'
  $('sofaVis').setAttribute('aria-pressed', visible)
  $('pick').querySelector('option[value="' + items.indexOf(sofaItem) + '"]').disabled = !visible
  if (!visible && chosen === sofaItem) choose(null)
  R.shadowMap.needsUpdate = true
}
$('sofaVis').onclick = () => {
  push()
  showSofa(!sofaItem.root.visible)
}
function state() {
  return JSON.stringify({
    v: 4,
    plan: 2,
    sofa: sofaItem.root.visible,
    comfort: { sky: climate.sky, shade: [...climate.shade] },
    recipe,
    closed: glazed[0].visible,
    scheme,
    studies: [...appliedStudies.values()].map((v) => v.cfg),
    clothSets,
    items: items.map(({ root: o }) => [o.position.x, o.position.z, o.rotation.y]),
    walls: wallState,
    rug: $('palette').selectedIndex,
  })
}
function push() {
  hist.push(state())
  if (hist.length > 55) hist.shift()
}
function loadPlan(t) {
  let p = JSON.parse(t)
  if (p.v === 4 && !p.plan && p.walls?.length === oldWallCount) {
    let base = JSON.parse(original)
    if ([22, 24, suiteItemStart + 1, items.length + 1].includes(p.items?.length)) {
      p.items.splice(1, 1)
      const anchors = {
        0: [0, 3.257],
        1: [1.73704914833, 3.56633899788],
        19: [-3.13919224516, 1.60084790646],
        20: [3.13919224516, 1.60084790646],
        21: [-1.23, 3.33],
        22: [-1.61, 2.673],
      }
      for (let [j, old] of Object.entries(anchors)) {
        let item = p.items[j]
        if (item) for (let axis of [0, 1]) item[axis] += base.items[j][axis] - old[axis]
      }
      p.items.push(...base.items.slice(p.items.length))
    }
    p.walls.push(...facades.map(() => 0))
  }
  if (p.v === 4 && p.items?.length === suiteItemStart)
    p.items.push(...JSON.parse(original).items.slice(suiteItemStart))
  if (
    p.v !== 4 ||
    p.items.length !== items.length ||
    p.walls.length !== wallParts.length ||
    !palettes[p.rug] ||
    !p.items.every((a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite)) ||
    !p.walls.every((i) => Number.isInteger(i) && finishes[i])
  )
    throw Error()
  for (const key of appliedStudies.keys()) resetStudy(key)
  recipe = validMix(p.recipe) ? p.recipe : standardMix()
  showSofa(p.sofa !== false)
  glassState(p.closed !== false)
  setComfort(p.comfort, true)
  if (p.clothSets?.length === 2) {
    for (let i = 0; i < 2; i++) {
      clothSets[i] = p.clothSets[i]
      applySuite(i)
    }
    syncSuite()
  }
  if (
    p.scheme &&
    p.scheme.length === labels.length &&
    p.scheme.every((a, i) => available[i].includes(a[0]) && /^#[0-9a-f]{6}$/i.test(a[1]))
  ) {
    scheme = p.scheme
    refreshAll()
    syncFinish()
  }
  if (Array.isArray(p.studies)) for (const v of p.studies.slice(0, 5)) applyStudy(v)
  p.items.forEach((a, i) => place(items[i], ...a))
  p.walls.forEach((n, i) => paint(i, n))
  color(p.rug)
  choose(null)
}
// Sample the original bedroom reconstruction only for local fibre variation.
// Strip out the broad light gradient so the house still shades each fold.
const photoWeaves = []
function sourceWeave(image, x, y, w, h, sx, sy, gain) {
  const tex = canvasMap(w, h, (g) => {
    g.drawImage(image, x, y, w, h, 0, 0, w, h)
    let pixels = g.getImageData(0, 0, w, h),
      data = pixels.data
    const field = new Float32Array(w * h)
    for (let i = 0; i < w * h; i++)
      field[i] = 0.3 * data[i * 4] + 0.6 * data[i * 4 + 1] + 0.1 * data[i * 4 + 2]
    for (let row = 0; row < h; row++)
      for (let col = 0; col < w; col++) {
        let average = 0
        for (let j = -6; j <= 6; j++)
          for (let i = -6; i <= 6; i++)
            average +=
              field[T.MathUtils.clamp(row + j, 0, h - 1) * w + T.MathUtils.clamp(i + col, 0, w - 1)]
        const idx = row * w + col
        const v = 210 + gain * (field[idx] - average / 169)
        data[idx * 4] = data[idx * 4 + 1] = data[idx * 4 + 2] = v
      }
    g.putImageData(pixels, 0, 0)
  })
  tex.wrapS = tex.wrapT = T.MirroredRepeatWrapping
  tex.repeat.set(sx, sy)
  return tex
}
let sourcePending = false
function loadSource() {
  if (sourcePending || photoWeaves.length) return
  sourcePending = true
  const ref = new Image()
  ref.onload = () => {
    photoWeaves.push(
      sourceWeave(ref, 950, 646, 127, 36, 5, 8, 2.15),
      sourceWeave(ref, 717, 678, 67, 76, 3, 4, 1.53),
      sourceWeave(ref, 962, 727, 167, 33, 7, 6, 2.42),
      sourceWeave(ref, 935, 815, 171, 40, 9, 25, 1.66),
    )
    for (let id of [0, 1]) applySuite(id)
    sourcePending = false
  }
  ref.onerror = () => {
    sourcePending = false
  }
  ref.src = '/assets/west-study-v1.png'
}

function applySuite(i) {
  let [d, t, b, n, r, h] = clothSets[i],
    [quilt, cover, bed] = bedding[i]
  quilt.color.set(d)
  cover.color.set(t)
  bed.color.set(b)
  if (n === 4 || r === 4) loadSource()
  bed.map = [linen.map, textures[2], indigo.map, carpet, photoWeaves[2] || linen.map][n]
  cover.map = n === 4 ? photoWeaves[1] || linen.map : linen.map
  cover.needsUpdate = true
  bed.needsUpdate = true
  quilt.map = [linen.map, textures[2], indigo.map, carpet, photoWeaves[0] || linen.map][n]
  for (let m of [quilt, cover, bed]) {
    const photo = n === 4 && photoWeaves.length > 0
    m.normalScale.setScalar(photo ? 0.31 : 0.19)
    m.roughnessMap = photo ? null : maps[8]
    m.bumpMap = photo ? m.map : null
    m.bumpScale = 0.008
    m.needsUpdate = true
  }
  quilt.needsUpdate = true
  let matR = rugSets[i]
  matR.map = [textures[2], carpet, indigo.map, kente.map, photoWeaves[3] || textures[2]][r]
  matR.color.set(h)
  matR.needsUpdate = true
}
function syncSuite() {
  let i = +$('bedRoom').value
  ;['duvet', 'throwC', 'sheets', 'patternB', 'patternR', 'rugC'].forEach((name, j) => {
    let e = $(name)
    e.value = clothSets[i][j]
    e.onpointerdown = () => push()
    e.oninput = () => {
      clothSets[i][j] = e.tagName === 'SELECT' ? +e.value : e.value
      applySuite(i)
    }
  })
}
$('bedRoom').onchange = syncSuite
$('bedRoom').onchange = () => {
  $('rooms').selectedIndex = 4 + +$('bedRoom').value
  go()
}
applySuite(0)
applySuite(1)
syncSuite()
loadingMessage('Preparing the walkthrough…')
const original = state()
function msg(t) {
  $('note').textContent = t
}
function choose(it, id = null) {
  chosen = it
  wall = id
  zone.visible = editing && !!(it || wall != null)
  $('pick').value = it ? items.indexOf(it) : ''
  $('turn').hidden = !it
  if (it) msg('Drag to move · Right-drag or Q / E to rotate · Shift-drag for camera')
  else if (wall != null) {
    $('finish').selectedIndex = wallState[wall]
    msg(
      wallParts[wall].userData.podOutside
        ? 'Exterior selected · House walls'
        : 'Wall selected. Choose a finish below.',
    )
  } else msg('Pick furniture or a wall. Drag empty space to pan in Top view.')
}
items.forEach((it, i) => $('pick').add(new Option(it.label + ' · ' + (i + 1), i)))
$('pick').onchange = (e) => choose(e.target.value === '' ? null : items[+e.target.value])
$('finish').onchange = () => {
  if (wall != null) {
    push()
    paint(wall, $('finish').selectedIndex)
  } else msg('Click a wall or apply this finish to all walls.')
}
$('all').onclick = () => {
  push()
  wallParts.forEach((o, i) => o.userData.surface !== 2 && paint(i, $('finish').selectedIndex))
}
$('palette').onchange = (e) => {
  let n = e.target.selectedIndex
  e.target.selectedIndex = palettes.indexOf(rugs[0].material)
  push()
  color(n)
}
$('save').onclick = () => {
  try {
    localStorage.setItem(key, state())
    localStorage.removeItem(key + '-finish')
    msg('Saved in this browser.')
  } catch {
    msg('Storage unavailable. Use Download.')
  }
}
$('undo').onclick = () => {
  if (hist.length) loadPlan(hist.pop())
}
$('restore').onclick = () => {
  push()
  loadPlan(original)
  msg('Original layout restored. Save to keep it.')
}
$('export').onclick = () => {
  let link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([state()], { type: 'application/json' }))
  link.download = 'Akwaaba-layout.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1500)
}
$('import').onclick = () => $('file').click()
$('file').onchange = async (e) => {
  try {
    push()
    loadPlan(await e.target.files[0].text())
    msg('Layout loaded.')
  } catch {
    msg('Choose an Akwaaba layout file.')
  }
  e.target.value = ''
}
try {
  let saved = localStorage.getItem(key)
  if (saved) loadPlan(saved)
  let custom = localStorage.getItem(key + '-finish')
  if (custom && validMix(JSON.parse(custom))) {
    recipe = JSON.parse(custom)
    for (let i of [0, 4]) {
      scheme[i] = [0, recipe.tone]
      refresh(i)
    }
    wallState.forEach((n, i) => {
      if (n) paint(i, n)
    })
    syncFinish()
  }
} catch {}
function turn(a) {
  if (chosen) {
    push()
    let r = chosen.root
    place(chosen, r.position.x, r.position.z, r.rotation.y + a)
  }
}
$('left').onclick = () => turn(pi / 12)
$('right').onclick = () => turn(-pi / 12)
$('edit').onclick = () => {
  editing = !editing
  $('tools').hidden = !editing
  document.body.classList.toggle('editing', editing)
  $('edit').textContent = editing ? 'Done' : 'Edit'
  $('edit').classList.toggle('on', editing)
  choose(null)
  releaseDrag()
}
function hit(e) {
  ray.setFromCamera({ x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }, C)
  return ray.ray.intersectPlane(ground, new V())?.divideScalar(K)
}
let rotatingObject = null
el.oncontextmenu = (e) => e.preventDefault()
el.onpointerdown = (e) => {
  if (!e.isPrimary) return
  focusView()
  if (!testing && !editing && padAction(e)) return
  el.setPointerCapture(e.pointerId)
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId, lab: testing }
  if (testing) return
  if (mode === 'orbit') spin(false)
  let pt = hit(e)
  if (editing && !e.shiftKey) {
    let h = ray.intersectObjects(
      [...items.filter((it) => it.root.visible).map((it) => it.root), ...wallParts],
      true,
    )[0]?.object
    if (h) {
      let i = wallParts.indexOf(h)
      if (i >= 0) {
        choose(null, i)
        return
      }
      while (h && !h.userData.item) h = h.parent
      if (h && (pt || e.button === 2 || e.altKey)) {
        choose(h.userData.item)
        push()
        if (e.altKey || e.button === 2) rotatingObject = chosen.root
        else lifting = pt.sub(chosen.root.position)
        return
      }
    }
    choose(null)
  }
  if ((mode === 'top' || (mode === 'orbit' && (e.shiftKey || e.button === 2))) && pt) drag.panStart = pt
}
el.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId) return
  let dx = e.clientX - drag.x,
    dy = e.clientY - drag.y
  drag.x = e.clientX
  drag.y = e.clientY
  if (testing) {
    viewYaw = T.MathUtils.clamp(viewYaw - dx * 0.006, -1.09, 1.09)
    viewPitch = T.MathUtils.clamp(viewPitch + dy * 0.004, -0.2, 0.44)
    return
  }
  if (rotatingObject && chosen) {
    let r = rotatingObject
    place(chosen, r.position.x, r.position.z, r.rotation.y + dx * 0.012)
    return
  }
  if (lifting && chosen) {
    let p = hit(e)
    if (p) {
      p.sub(lifting)
      if (p.length() < 9.6) place(chosen, p.x, p.z, chosen.root.rotation.y)
    }
    return
  }
  if (drag.panStart) {
    let p = hit(e)
    if (p) pan.addScaledVector(drag.panStart.clone().sub(p), K)
    return
  }
  let walk = mode === 'walk'
  yaw += (walk ? 1 : -1) * dx * 0.005
  pitch = T.MathUtils.clamp(pitch + (walk ? -1 : 1) * dy * 0.005, walk ? -1.47 : 0.06, 1.55)
}
function releaseDrag() {
  lifting = null
  rotatingObject = null
  drag = null
}
el.onlostpointercapture = el.onpointercancel = el.onpointerup = releaseDrag
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') releaseInput()
  if (e.defaultPrevented || e.isComposing) return
  if (inputTarget(e.target)) {
    // Range and colour pickers use arrows but have no letter shortcuts.
    if (!e.target.matches('input[type="range"], input[type="color"]') || !/^[wasdqe]$/i.test(e.key))
      return
    focusView()
  }
  if (e.metaKey || e.altKey || e.ctrlKey) {
    releaseInput()
    return
  }
  const a = navigationKey(e)
  if (a !== 'escape' && !/^(w|a|s|d|q|e|r|arrow(up|down|left|right))$/.test(a)) return
  if (testing) {
    if (e.key === 'Escape') leaveBench()
    return
  }
  if (e.key == 'Escape' && editing) {
    $('edit').click()
    return
  }
  if (editing && chosen) {
    let r = chosen.root
    if (a == 'q' || a == 'e') {
      if (!e.repeat) turn(a == 'q' ? pi / 12 : -pi / 12)
      return
    }
    if (a.startsWith('arrow')) {
      e.preventDefault()
      push()
      place(
        chosen,
        r.position.x + (((a == 'arrowright') - (a == 'arrowleft')) * 0.1) / K,
        r.position.z + (((a == 'arrowdown') - (a == 'arrowup')) * 0.1) / K,
        r.rotation.y,
      )
      return
    }
  }
  if (a === 'escape') return
  e.preventDefault()
  if (e.repeat) return
  if (a === 'r') $('reset').click()
  else keys[a] = 1
})
const guide = { texture: null }
const filter = new FullScreenQuad(
  new T.ShaderMaterial({
    uniforms: { noisy: { value: null }, albedo: { value: guide.texture }, n: { value: 0 } },
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 p;
uniform sampler2D noisy,albedo;uniform float n;
void main(){
vec3 ref=texture2D(albedo,p).rgb;vec3 a=ref/(1.+ref);
vec2 px=1./vec2(textureSize(noisy,0));
vec3 total=vec3(0.);float wt=0.;
for(int i=0;i<42;i++){
float u=float(i)*2.399963;float rad=sqrt(float(i))*(.56+1.4/sqrt(1.+n*.12));
vec2 point=p+vec2(cos(u),sin(u))*px*rad;
vec3 g=texture2D(albedo,point).rgb;vec3 diff=g/(1.+g)-a;
float w=exp(-dot(diff,diff)*39.-float(i)*.039);
total+=w*min(texture2D(noisy,point).rgb,vec3(5.+n*.15));wt+=w;
}
vec3 indirect=total/max(wt,.0001);
vec3 raw=texture2D(noisy,p).rgb;
gl_FragColor=vec4(mix(ref,mix(indirect,raw,smoothstep(32.,300.,n)),mix(.12,.95,smoothstep(0.,42.,n))),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  }),
)
function guideFrame() {
  composer.renderToScreen = false
  composer.passes[composer.passes.length - 1].enabled = false
  composer.render()
  composer.passes[composer.passes.length - 1].enabled = true
  composer.renderToScreen = true
  filter.material.uniforms.albedo.value = composer.readBuffer.texture
}

let path = null,
  still = false,
  start = false,
  needsSnap = false
function stop() {
  still = false
  start = false
  $('trace').textContent = 'Path trace'
  $('samples').hidden = true
  R.shadowMap.needsUpdate = true
}
function snapshot() {
  let sc = new T.Scene()
  sc.background = S.background
  sc.environment = S.environment
  sc.environmentIntensity = night ? 0.14 : 0.62
  S.updateMatrixWorld(true)
  let cache = new Map()
  function convert(m) {
    if (cache.has(m)) return cache.get(m)
    let b = m.isMeshStandardMaterial
      ? m.clone()
      : new T.MeshStandardMaterial({ map: m.map || null, side: m.side, color: m.color || 0xffffff })
    if (m === earth) {
      b.color.set(0xfff1d9)
      b.map = null
    }
    if (m === wood || m === reed) b.color.set(0xfac084)
    if (m === floor) b.color.set(0xffe2b9)
    if (m === skyGlass || m === clear || m === glass || m === bandGlass) {
      b = new T.MeshPhysicalMaterial({
        color: 0xfaffff,
        transmission: 0.97,
        roughness: 0.035,
        ior: 1.47,
        side: T.DoubleSide,
        thickness: 0.01,
      })
    }
    if (m === glow) {
      b.emissive.set(0xffcf89)
      b.emissiveIntensity = 4
    }
    if (m.isMeshBasicMaterial && m.map) {
      b.emissiveMap = m.map
      b.emissive.set(0xffffff)
      b.emissiveIntensity = m === garden.material ? (night ? 0.04 : 0.8) : 0.4
    }
    if (m.isShaderMaterial) {
      b.color.set(0xffffff)
      b.roughness = 0.015
      b.metalness = 1
    }
    cache.set(m, b)
    return b
  }
  S.traverseVisible((o) => {
    if (
      o.isMesh &&
      !o.userData.lightWash &&
      !o.isReflector &&
      o.material !== shade &&
      o.material !== fly
    ) {
      let v = new T.Mesh(o.geometry, convert(o.material))
      v.matrixAutoUpdate = false
      v.matrix.copy(o.matrixWorld)
      sc.add(v)
    }
    if (o.isPointLight || o.isDirectionalLight || o.isSpotLight) {
      let v = o.clone()
      if (o.isPointLight) v.intensity *= 0.58
      o.getWorldPosition(v.position)
      if (o.target) {
        o.target.getWorldPosition(v.target.position)
        sc.add(v.target)
      }
      sc.add(v)
    }
  })
  return sc
}
$('trace').onclick = () => {
  if (still || start) {
    stop()
    return
  }
  spin(false)
  start = true
  $('samples').hidden = false
  $('samples').textContent = 'Preparing light paths…'
  $('trace').textContent = 'Exit render'
  setTimeout(() => {
    if (!start) return
    try {
      if (!R.extensions.has('EXT_color_buffer_float'))
        throw Error('Floating point rendering unavailable')
      if (!path) {
        path = new WebGLPathTracer(R)
        path.textureSize.set(512, 512)
        path.bounces = 5
        path.transmissiveBounces = 6
        path.tiles.set(3, 3)
        path.renderDelay = 0
        path.minSamples = 1
        path.fadeDuration = 0
        path.rasterizeSceneCallback = () => composer.render()
      }
      guideFrame()
      path.rasterizeSceneCallback = () => R.render(S, C)
      path.renderToCanvasCallback = (target) => {
        let u = filter.material.uniforms
        u.noisy.value = target.texture
        u.n.value = path.samples
        filter.render(R)
      }
      path.renderScale = Math.min(
        1,
        ($('quality').selectedIndex === 1 ? 780 : 1440) / R.domElement.width,
      )
      path.setScene(snapshot(), C)
      path.reset()
      still = true
      start = false
    } catch (e) {
      console.error(e)
      stop()
      $('samples').hidden = false
      $('samples').textContent = 'Path tracing unavailable · ' + e.message
    }
  }, 100)
}
$('capture').onclick = () => (needsSnap = true)
function capture() {
  if (!needsSnap) return
  needsSnap = false
  let link = document.createElement('a')
  link.href = el.toDataURL('image/png')
  link.download = 'Akwaaba.png'
  link.click()
}
for (let evt of ['keydown', 'pointerdown', 'wheel', 'resize'])
  window.addEventListener(
    evt,
    (e) => {
      if ((still || start) && !['trace', 'capture'].includes(e.target.id)) stop()
    },
    true,
  )
const fast = () => {
  let low = $('quality').selectedIndex === 1
  R.setPixelRatio(low ? 0.85 : Math.min(devicePixelRatio, 1.45, 2200 / innerWidth))
  lastGPU = null
  lastTick = performance.now()
  frames = 0
  composer.setPixelRatio(R.getPixelRatio())
  ao.enabled = aaStudio.enabled = !low
  for (let m of reflections) m.getRenderTarget().setSize(low ? 320 : 768, low ? 320 : 768)
  onresize()
  R.shadowMap.needsUpdate = true
}
$('quality').onchange = fast
let rig = new T.Group()
rig.add(C)
R.xr.enabled = true
R.xr.setFramebufferScaleFactor(0.85)
if (navigator.xr && isSecureContext)
  navigator.xr
    .isSessionSupported('immersive-vr')
    .then((ok) => {
      if (ok) {
        let b = VRButton.createButton(R)
        $('vr').append(b)
        b.style.cssText = 'position:static;display:block;color:white;background:#534435;'
      }
    })
    .catch(() => {})
R.xr.addEventListener('sessionstart', () => {
  stop()
  go()
  rig.position.set(x * K, 0, z * K)
  rig.rotation.y = yaw
})
R.xr.addEventListener('sessionend', () => {
  rig.position.set(0, 0, 0)
  rig.rotation.y = 0
  rig.updateMatrixWorld(true)
  onresize()
})
function xrMove(dt) {
  let v = new V()
  R.xr.getCamera().getWorldDirection(v)
  v.y = 0
  v.normalize()
  for (let h of R.xr.getSession().inputSources) {
    let a = h.gamepad?.axes
    if (!a?.length) continue
    let u = a[a.length - 2],
      w = a[a.length - 1]
    if (h.handedness === 'right') {
      if (Math.abs(u) > 0.45) rig.rotation.y -= u * dt
      continue
    }
    if (Math.hypot(w, u) < 0.18) continue
    let nx = x + (-w * v.x - u * v.z) * dt,
      nz = z + (-w * v.z + u * v.x) * dt
    if (free(nx, nz)) {
      x = nx
      z = nz
    }
  }
  rig.position.set(x * K, 0, z * K)
  rig.updateMatrixWorld(true)
}
// World distance volume. Sample triangle interiors, then sweep Manhattan distances.
function volumeWorker() {
  self.onmessage = ({ data: { pieces, n, h } }) => {
    let stride = n * h,
      f = new Uint8Array(n * stride)
    f.fill(255)
    let rgb = new Uint32Array(f.length)
    for (let { p, idx, m, color, texV, uv, tm, flip } of pieces) {
      let v = new Float32Array(p.length)
      for (let i = 0; i < p.length; i += 3) {
        for (let j = 0; j < 3; j++)
          v[i + j] =
            (p[i] * m[j] + p[i + 1] * m[j + 4] + p[i + 2] * m[j + 8] + m[j + 12]) * 15 +
            (j == 1 ? 6 : n / 2)
      }
      for (let i = 0; i < (idx ? idx.length : p.length / 3); i += 3) {
        let a = idx ? idx[i] * 3 : i * 3,
          b = idx ? idx[i + 1] * 3 : a + 3,
          d = idx ? idx[i + 2] * 3 : a + 6
        let x = v[a],
          y = v[a + 1],
          z = v[a + 2],
          u = v[b] - x,
          w = v[b + 1] - y,
          t = v[b + 2] - z,
          l = v[d] - x,
          k = v[d + 1] - y,
          r = v[d + 2] - z
        let steps =
          1 +
          Math.ceil(
            1.6 * Math.max(Math.abs(u), Math.abs(w), Math.abs(t), Math.abs(l), Math.abs(k), Math.abs(r)),
          )
        for (let j = 0; j <= steps; j++)
          for (let q = 0; q <= steps - j; q++) {
            let X = Math.floor(x + (u * j + l * q) / steps),
              Y = Math.floor(y + (w * j + k * q) / steps),
              Z = Math.floor(z + (t * j + r * q) / steps)
            if (X >= 0 && Y >= 0 && Z >= 0 && X < n && Y < h && Z < n) {
              let address = X + n * Y + stride * Z
              f[address] = 0
              let value = color
              if (texV && uv) {
                let u0 = uv[(a / 3) * 2],
                  v0 = uv[(a / 3) * 2 + 1],
                  U = u0 + ((uv[(b / 3) * 2] - u0) * j + (uv[(d / 3) * 2] - u0) * q) / steps,
                  V = v0 + ((uv[(b / 3) * 2 + 1] - v0) * j + (uv[(d / 3) * 2 + 1] - v0) * q) / steps
                let px = Math.floor((tm[0] * U + tm[3] * V + tm[6]) * 256) & 255,
                  py = Math.floor((tm[1] * U + tm[4] * V + tm[7]) * 256) & 255
                let off = 4 * (px + 256 * (flip ? 255 - py : py))
                value = (texV[off] << 16) | (texV[off + 1] << 8) | texV[off + 2]
              }
              rgb[address] = value
            }
          }
      }
    }
    for (let i = 0; i < f.length; i++)
      f[i] = Math.min(
        f[i],
        1 + Math.min(i ? f[i - 1] : 255, i >= n ? f[i - n] : 255, i >= stride ? f[i - stride] : 255),
      )
    for (let i = f.length - 1; i >= 0; i--)
      f[i] = Math.min(
        f[i],
        1 +
          Math.min(
            i + 1 < f.length ? f[i + 1] : 255,
            i + n < f.length ? f[i + n] : 255,
            i + stride < f.length ? f[i + stride] : 255,
          ),
      )
    for (let i = 0; i < f.length; i++) {
      if (f[i] === 1)
        rgb[i] = !f[i - 1]
          ? rgb[i - 1]
          : !f[i + 1]
            ? rgb[i + 1]
            : !f[i - n]
              ? rgb[i - n]
              : !f[i + n]
                ? rgb[i + n]
                : !f[i - stride]
                  ? rgb[i - stride]
                  : rgb[i + stride]
    }
    for (let i = 0; i < f.length; i++) rgb[i] = (rgb[i] << 8) | f[i]
    self.postMessage(new Uint8Array(rgb.buffer), [rgb.buffer])
  }
}
let fieldKey = '',
  baking = false,
  fieldTex = null
const notice = document.createElement('div')
notice.style.cssText =
  'position:fixed;top:23%;left:50%;transform:translateX(-50%);padding:10px 16px;border-radius:22px;background:#201b16;color:#ffe5ae;z-index:20'
notice.id = 'bakeNotice'
notice.hidden = true
document.body.append(notice)
let nGrid = 384,
  hGrid = 96
function bakeWorld(keyV) {
  baking = true
  notice.hidden = false
  notice.textContent = 'Building scene distance field…'
  let maps = new Map(),
    pieces = []
  S.updateMatrixWorld(true)
  S.traverseVisible((o) => {
    if (
      !o.isMesh ||
      o.userData.greenery ||
      o === garden ||
      o.material === shade ||
      o.material === insect ||
      o.material === skyGlass ||
      o.material === fly ||
      o.userData.lightWash ||
      o.material === appliedStudies.get('glass')?.mat ||
      o.material === bandGlass ||
      o.material === clear ||
      o.material === glass ||
      o.isReflector ||
      o.material.opacity < 0.45
    )
      return
    let g = o.geometry,
      p = g.attributes.position
    if (!p) return
    if (!g.boundingSphere) g.computeBoundingSphere()
    let ball = g.boundingSphere.clone().applyMatrix4(o.matrixWorld)
    if (ball.radius > 26 || Math.hypot(ball.center.x, ball.center.z) > 16 + ball.radius) return
    let a = p.array
    if (p.isInterleavedBufferAttribute || p.normalized) {
      a = new Float32Array(p.count * 3)
      for (let i = 0; i < p.count; i++) {
        a[i * 3] = p.getX(i)
        a[i * 3 + 1] = p.getY(i)
        a[i * 3 + 2] = p.getZ(i)
      }
    }
    let matV = o.material,
      clr =
        matV === earth
          ? 0xfff4dd
          : matV === wood
            ? 0xc38950
            : matV === floor
              ? 0xdac6ad
              : (matV.color?.getHex() ?? 0xe3c897)
    let mapV = matV.map,
      uv = g.attributes.uv,
      extra = {}
    if (
      mapV?.image &&
      uv &&
      !uv.isInterleavedBufferAttribute &&
      matV !== earth &&
      matV !== floor &&
      matV !== wood
    ) {
      try {
        if (!maps.has(mapV)) {
          let cv = document.createElement('canvas')
          cv.width = cv.height = 256
          let ctx = cv.getContext('2d')
          ctx.drawImage(mapV.image, 0, 0, 256, 256)
          maps.set(mapV, ctx.getImageData(0, 0, 256, 256).data)
        }
        mapV.updateMatrix()
        extra = { texV: maps.get(mapV), uv: uv.array, tm: mapV.matrix.elements, flip: mapV.flipY }
      } catch {}
    }
    pieces.push({ ...extra, color: clr, p: a, idx: g.index?.array, m: o.matrixWorld.elements })
  })
  let url = URL.createObjectURL(
      new Blob(['(' + volumeWorker.toString() + ')()'], { type: 'text/javascript' }),
    ),
    worker = new Worker(url)
  worker.onmessage = (e) => {
    worker.terminate()
    URL.revokeObjectURL(url)
    fieldTex?.dispose()
    fieldTex = new T.Data3DTexture(e.data, nGrid, hGrid, nGrid)
    fieldTex.format = T.RGBAFormat
    fieldTex.minFilter = fieldTex.magFilter = T.LinearFilter
    fieldTex.needsUpdate = true
    fieldKey = keyV
    baking = false
    notice.hidden = true
    frames = 0
    lastTick = performance.now()
  }
  worker.onerror = () => {
    notice.hidden = true
    baking = false
    setLook(defaultLook)
    msg('Volume unavailable. Returned to Cinematic.')
  }
  worker.postMessage({ pieces, n: nGrid, h: hGrid })
}
const guideRT = new T.WebGLRenderTarget(1, 1, {
  type: T.HalfFloatType,
  depthTexture: new T.DepthTexture(1, 1),
})
let pureBtn = document.createElement('button')
pureBtn.id = 'rawBtn'
pureBtn.textContent = 'Field only'
pureBtn.style.cssText =
  'display:none;position:fixed;right:16px;bottom:86px;background:#241e15;color:#ffe4b1;z-index:12;border-radius:20px;padding:10px 16px'
document.body.append(pureBtn)
pureBtn.onclick = () => {
  mu.raw.value = 1 - mu.raw.value
  pureBtn.textContent = mu.raw.value ? 'Add PBR detail' : 'Field only'
  frames = 0
  lastTick = performance.now()
}
const mu = {
  raw: { value: 0 },
  vol: { value: null },
  guide: { value: guideRT.texture },
  dep: { value: guideRT.depthTexture },
  invP: { value: C.projectionMatrixInverse },
  camW: { value: C.matrixWorld },
  darkTime: { value: 0 },
}
const marcher = new FullScreenQuad(
  new T.ShaderMaterial({
    uniforms: mu,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
precision highp sampler3D;
varying vec2 st;
uniform sampler3D vol;
uniform sampler2D guide,dep;
uniform mat4 invP,camW;
uniform float darkTime,raw;
float sceneD(vec3 p){
vec3 uv=(p*15.+vec3(192.,6.,192.))/vec3(384.,96.,384.);
return (texture(vol,clamp(uv,0.,1.)).r*255.-.69)*.03849;
}
vec3 grad(vec3 p){
vec2 e=vec2(.065,0.);
return normalize(vec3(sceneD(p+e.xyy)-sceneD(p-e.xyy),sceneD(p+e.yxy)-sceneD(p-e.yxy),sceneD(p+e.yyx)-sceneD(p-e.yyx))+vec3(.00001));}
void main(){
vec3 ro=camW[3].xyz;
vec4 q=invP*vec4(st*2.-1.,(raw>.5?1.:texture2D(dep,st).x)*2.-1.,1.);
vec3 rd=normalize(mat3(camW)*q.xyz);
float ref=length(q.xyz/q.w);
vec3 lo=(vec3(-12.79,-.39,-12.79)-ro)/rd,hi=(vec3(12.79,5.99,12.79)-ro)/rd;
vec3 aa=min(lo,hi),bb=max(lo,hi);
float t=max(.031,max(aa.x,max(aa.y,aa.z))),endT=min(bb.x,min(bb.y,bb.z));
vec3 col=raw>.5?mix(vec3(.34,.48,.63)+.45*rd.y,vec3(.034,.02,.04),darkTime):texture2D(guide,st).rgb;
bool hit=false;
for(int i=0;i<148;i++){
if(t>endT)break;
float d=sceneD(ro+rd*t);
if(d<.004){hit=true;break;}
t+=max(.009,d*.94);
}
if(hit){
vec3 p=ro+rd*t,N=grad(p);
float occ=0.;
for(int j=1;j<=5;j++){
float h=.12*float(j);
occ+=clamp(1.-sceneD(p+N*h)*1.48/h,0.,1.)*.2;
}
vec3 L=normalize(vec3(-.52,1.,-.34));
float vis=1.,r=.145;
for(int j=0;j<24;j++){
vec3 pt=p+N*.104+r*L;
if(pt.y>5.9||r>4.5)break;
float d=sceneD(pt);vis=min(vis,clamp(6.*d/r,0.,1.));if(d<.005)break;
r+=max(.047,d);}
float agree=1.-smoothstep(.11,.38,abs(ref-t));
vec3 shade=col*(1.08-.38*occ+.15*max(0.,dot(N,L))*vis*(1.-darkTime));
shade+=vec3(.055,.035,.017)*max(0.,-N.y)*sqrt(max(col,vec3(0.)));
vec3 base=texture(vol,(p*15.+vec3(192.,6.,192.))/vec3(384.,96.,384.)).abg;
base=pow(base,vec3(2.2));
float daylight=(.52+.25*N.y+1.12*vis*max(dot(N,L),0.))*(1.-.84*darkTime);
vec3 lamp=vec3(0.);
for(int j=-1;j<=1;j++){
vec3 v=vec3(float(j)*5.5,2.63,0.)-p;
lamp+=vec3(1.,.68,.37)*(.25+max(dot(N,normalize(v)),0.))*2.8/(1.+dot(v,v));}
vec3 fieldLit=base*(daylight+lamp)*(1.-occ*.65);
col=raw>.5?fieldLit:mix(col,shade,agree);
}
gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  }),
)
function marchWorld() {
  let k =
    roof.visible +
    '_' +
    state() +
    '_' +
    screens.map((v) => Math.round(v.travel)).join() +
    doors.map((v) => Math.round(v.door.position.x)).join()
  if (
    !climateMoving &&
    k !== fieldKey &&
    !baking &&
    !lifting &&
    !screens.concat(doors).some((v) => {
      let d = v.travel ?? Math.abs(v.door.position.x)
      return d > 0.03 && d < 0.94
    })
  )
    bakeWorld(k)
  if (!fieldTex) {
    composer.render()
    return
  }
  if (!mu.raw.value) {
    guideRT.setSize(el.width, el.height)
    R.setRenderTarget(guideRT)
    R.render(S, C)
    R.setRenderTarget(null)
  }
  mu.vol.value = fieldTex
  mu.darkTime.value = night ? 1 : 0
  marcher.render(R)
}

const detail = createViewDetail(S, blockers, archGeo, makeArch)
let detailText = ''
function displayDetail() {
  if ($('viewStats').hidden) return
  $('viewStats').textContent = still ? 'Path tracing · full scene' : detailText
}
$('speed').onclick = () => {
  $('viewStats').hidden = !$('viewStats').hidden
  $('speed').setAttribute('aria-expanded', String(!$('viewStats').hidden))
  displayDetail()
}
function draw() {
  R.getDrawingBufferSize(cine.uniforms.texel.value)
  cine.uniforms.texel.value.set(1 / cine.uniforms.texel.value.x, 1 / cine.uniforms.texel.value.y)
  C.updateMatrixWorld(true)
  // One visible, front-facing reflector at a time prevents recursive renders.
  const viewVolume = new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse),
  )
  let closest = null,
    limit = 5.7
  for (let m of reflections) {
    m.visible = false
    if (R.xr.isPresenting || mode !== 'walk' || !viewVolume.intersectsObject(m)) continue
    const eye = C.position.clone().sub(m.getWorldPosition(new V()))
    if (eye.length() < limit && eye.dot(m.getWorldDirection(new V())) > 0) {
      closest = m
      limit = eye.length()
    }
  }
  if (closest) closest.visible = true
  if (R.xr.isPresenting) {
    R.render(S, C)
    return
  }
  if (zone.visible) {
    zone.box.setFromObject(chosen ? chosen.root : wallParts[wall])
    zone.box.min.divideScalar(K)
    zone.box.max.divideScalar(K)
    zone.box.min.y *= K
    zone.box.max.y *= K
    zone.box.expandByScalar(0.019)
  }
  // Never hide off-camera shadow casters, reflections, or geometry needed by
  // a distance-field bake. Swaps live only for the colour and AO passes.
  const adaptive =
    $('quality').value !== 'Studio' &&
    grade < 4 &&
    !R.shadowMap.needsUpdate &&
    !reflections.some((m) => m.visible)
  const auto = R.info.autoReset,
    updateWorld = S.matrixWorldAutoUpdate
  R.info.autoReset = false
  R.info.reset()
  startMeter()
  try {
    if (adaptive) {
      S.updateMatrixWorld()
      S.matrixWorldAutoUpdate = false
      detail.prepare(C)
    }
    if (grade === 4) marchWorld()
    else composer.render()
    if (frames === 0 || !detailText) {
      const { skipped, reduced, near, outside } = detail.stats
      const { triangles, calls } = R.info.render
      const label = adaptive
        ? 'Full detail within ' +
          near.toFixed(1) +
          ' m · ' +
          reduced +
          ' simplified · ' +
          skipped +
          ' occluded' +
          '\n' +
          outside.toLocaleString() +
          ' outside view'
        : grade === 4
          ? 'Scene distance field'
          : 'Full scene detail'
      detailText =
        label +
        '\n' +
        (triangles / 1e6).toFixed(2) +
        'M triangles · ' +
        calls.toLocaleString() +
        ' calls per frame'
      displayDetail()
    }
  } finally {
    if (adaptive) {
      detail.restore()
      S.matrixWorldAutoUpdate = updateWorld
    }
    R.info.autoReset = auto
    endMeter()
  }
  capture()
}
// A separate physical material preview. Scissoring keeps the camera and light identical.
const preview = new T.Scene(),
  inspect = new T.PerspectiveCamera(38, 1, 0.018, 60)
preview.environment = env
preview.environmentIntensity = 0.31
preview.background = new T.Color(0xbcb3a4)
let benchWall = new T.Mesh(
  new T.BoxGeometry(3.65, 2.72, 0.32, 226, 156, 2),
  new T.MeshStandardMaterial(),
)
let gpBench = benchWall.geometry.attributes.position,
  uvBench = benchWall.geometry.attributes.uv
let edges = new T.BufferAttribute(new Float32Array(gpBench.count), 1)
for (let j = 0; j < gpBench.count; j++) {
  let h = gpBench.getX(j),
    v = gpBench.getY(j),
    u = gpBench.getZ(j)
  let w = h / 4.75
  gpBench.setXYZ(j, (4.75 - u) * s(w), v, 4.75 - (4.75 - u) * c(w))
  uvBench.setXY(j, h + 1.825, v + 1.36)
  edges.setX(j, Math.max(0, Math.min(1, 24 * (1.825 - Math.abs(h)), 24 * (1.36 - Math.abs(v)))))
}
benchWall.geometry.setAttribute('rim', edges)
benchWall.geometry.computeVertexNormals()
const testGeo = benchWall.geometry,
  flatGeo = testGeo.clone()
benchWall.position.y = 1.36
benchWall.castShadow = true
benchWall.receiveShadow = true
preview.add(benchWall)
let floorLab = new T.Mesh(
  new T.PlaneGeometry(48, 48),
  new T.MeshStandardMaterial({ color: 0x92816d, roughness: 0.59 }),
)
floorLab.rotation.x = -pi / 2
floorLab.receiveShadow = true
preview.add(floorLab)
let bgLab = new T.Mesh(
  new T.CylinderGeometry(10, 10, 10, 128, 1, true),
  new T.MeshStandardMaterial({ side: T.BackSide, color: 0x958675, roughness: 0.85 }),
)
preview.add(bgLab)
let lightLab = new T.DirectionalLight(0xffebcd, 3.5)
lightLab.castShadow = true
lightLab.shadow.mapSize.set(1536, 1536)
Object.assign(lightLab.shadow.camera, { top: 3, bottom: -3, left: -3, right: 3, near: 0.1, far: 14 })
lightLab.shadow.bias = -0.00008
lightLab.shadow.normalBias = 0.004
lightLab.target.position.set(0, 1.3, 0)
preview.add(lightLab, lightLab.target, new T.HemisphereLight(0xe4eeff, 0xffe7c7, 0.77))
let sampleOpt,
  split = 0.5,
  viewYaw = 0,
  viewPitch = 0,
  viewD = 4.99,
  defaultMat,
  liveMat,
  lastStyle,
  labExposure
const benchControls = ['sample', 'method', 'gain', 'depthM', 'spanM', 'roughM', 'labTint']
function displayMix() {
  let v = sampleOpt
  $('sample').selectedIndex = v.scan
  $('method').selectedIndex = v.method
  $('gain').value = v.gain
  $('depthM').value = v.depth
  $('spanM').value = v.span
  $('roughM').value = v.rough
  $('labTint').value = v.tone
  rebuildMix()
}
function rebuildMix() {
  const v = (sampleOpt = {
    scan: $('sample').selectedIndex,
    method: $('method').selectedIndex,
    gain: +$('gain').value,
    depth: +$('depthM').value,
    span: +$('spanM').value,
    rough: +$('roughM').value,
    tone: $('labTint').value,
  })
  $('vDepth').value = v.method === 2 ? v.depth.toFixed(1) + ' mm' : 'Off'
  $('depthM').disabled = v.method !== 2
  $('vGain').value = v.method ? v.gain.toFixed(2) : 'Off'
  $('gain').disabled = !v.method
  $('vRough').value = v.rough.toFixed(2)
  $('vSpan').value = v.span.toFixed(2) + ' m'
  $('testLabel').textContent = ['Colour only', 'PBR maps', 'Raised plaster'][v.method]
  let id = [v.scan, v.method].join('/')
  if (lastStyle !== id) {
    defaultMat?.dispose()
    liveMat?.dispose()
    defaultMat = lime(new T.MeshStandardMaterial(), { ...v, method: 0 })
    liveMat = lime(new T.MeshStandardMaterial(), v)
    lastStyle = id
  }
  for (let m of [liveMat, defaultMat]) {
    m.userData.frequency.value = 1 / v.span
    m.normalScale.setScalar(v.gain)
    m.color.set(v.tone)
    m.roughness = v.rough
  }
  relief(benchWall, v)
  R.shadowMap.needsUpdate = true
}
for (let k of benchControls) $(k).oninput = rebuildMix
$('sample').oninput = () => {
  let idx = $('sample').selectedIndex
  sampleOpt = { ...standardMix(), scan: idx, tone: $('labTint').value }
  if (idx === 3) Object.assign(sampleOpt, { method: 1, gain: 0.071, depth: 0, rough: 1 })
  displayMix()
}
$('rake').oninput = () => {
  let a = (+$('rake').value * pi) / 180
  $('vRake').value = $('rake').value + '°'
  lightLab.position.set(5 * s(a), 2.75, 5 * c(a) + 0.2)
  lightLab.intensity = 2.3 + 2.3 * Math.abs(s(a))
  R.shadowMap.needsUpdate = true
}
$('rake').oninput()
function sizeSplit() {
  let offset = innerWidth > 850 ? 322 : 0
  let v = offset + (innerWidth - offset) * split
  $('splitter').style.left = v + 'px'
  $('splitter').setAttribute('aria-valuenow', Math.round(split * 100))
  return v
}
$('splitter').onpointerdown = (e) => {
  e.currentTarget.setPointerCapture(e.pointerId)
}
$('splitter').onpointermove = (e) => {
  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
    let left = innerWidth > 850 ? 322 : 0
    split = T.MathUtils.clamp((e.clientX - left) / (innerWidth - left), 0.09, 0.91)
    sizeSplit()
  }
}
$('splitter').onkeydown = (e) => {
  if (e.key.startsWith('Arrow')) {
    split = T.MathUtils.clamp(split + (e.key === 'ArrowLeft' ? -0.05 : 0.05), 0.09, 0.91)
    sizeSplit()
  }
}
$('paired').onchange = () => ($('splitter').hidden = !$('paired').checked)
function resetBench() {
  viewYaw = 0
  viewPitch = 0
  viewD = 4.99
  split = 0.5
  $('zoomLab').textContent = 'Close up'
  $('rake').value = -62
  $('rake').oninput()
  $('paired').checked = true
  $('paired').onchange()
}
function openBench() {
  if (testing || R.xr.isPresenting) return
  stop()
  spin(false)
  keys = {}
  drag = null
  testing = true
  labExposure = R.toneMappingExposure
  R.toneMappingExposure = 1.03
  $('bench').hidden = false
  document.body.classList.add('testing')
  sampleOpt = { ...recipe, tone: scheme[0][1] }
  resetBench()
  displayMix()
}
function leaveBench() {
  if (!testing) return
  if (location.hash === '#wall')
    try {
      history.replaceState(null, '', location.pathname)
    } catch {}
  testing = false
  keys = {}
  drag = null
  clock.getDelta()
  $('bench').hidden = true
  document.body.classList.remove('testing')
  R.toneMappingExposure = labExposure
  R.shadowMap.needsUpdate = true
  frames = 0
  lastTick = performance.now()
}
$('benchTab').onclick = openBench
$('leaveLab').onclick = leaveBench
$('resetLab').onclick = () => {
  resetBench()
  sampleOpt = standardMix()
  displayMix()
}
$('zoomLab').onclick = () => {
  viewD = viewD < 2 ? 4.99 : 1.13
  $('zoomLab').textContent = viewD < 2 ? 'Whole wall' : 'Close up'
}
$('useFinish').onclick = () => {
  push()
  recipe = { ...sampleOpt }
  for (let i of [0, 4]) {
    scheme[i] = [0, recipe.tone]
    refresh(i)
  }
  wallParts.forEach((o, j) => {
    if (wallState[j]) paint(j, wallState[j])
  })
  syncFinish()
  leaveBench()
  try {
    localStorage.setItem(key + '-finish', JSON.stringify(recipe))
  } catch {}
}
window.addEventListener('hashchange', () => {
  if (location.hash === '#wall') openBench()
})
function showBench() {
  let wide = innerWidth > 850,
    w = innerWidth,
    h = innerHeight,
    off = wide ? 158 : 0,
    up = wide ? 0 : -h * 0.15
  inspect.aspect = w / h
  inspect.setViewOffset(w, h, -off, -up, w, h)
  let d = viewD * (wide ? Math.max(1, (1.18 * h) / (w - 332)) : Math.max(1, 1.14 / inspect.aspect))
  inspect.position.set(s(viewYaw) * d, 1.34 + d * s(viewPitch), 0.16 + c(viewYaw) * d)
  inspect.lookAt(0, 1.34, 0.16)
  let edge = sizeSplit()
  R.setScissorTest(true)
  if ($('paired').checked) {
    benchWall.geometry = flatGeo
    benchWall.material = defaultMat
    R.setScissor(0, 0, edge, h)
    R.render(preview, inspect)
  } else edge = 0
  benchWall.geometry = testGeo
  benchWall.material = liveMat
  R.setScissor(edge, 0, w - edge, h)
  R.render(preview, inspect)
  R.setScissorTest(false)
}

function updateRoofUI() {
  const modes = [
    'Glass shut with the insect screen below.',
    'Glass slides apart above the fixed insect screen.',
    'Glass shut with the pleated blinds drawn.',
  ]
  $('skyStatus').textContent = modes[climate.sky]
  switches.forEach((b, j) => {
    b.userData.lamp.material = j === climate.sky ? glow : graphite
    $('skyMode').children[j].setAttribute('aria-pressed', j === climate.sky)
  })
  Array.from($('shadeGroup').children).forEach((b, i) => {
    b.setAttribute('aria-pressed', climate.shade[i])
    let tag = b.querySelector('small') || b.appendChild(document.createElement('small'))
    tag.textContent = climate.shade[i] ? 'Extended' : 'Retracted'
  })
}
function setComfort(config, immediate = false) {
  climate.sky = [0, 1, 2].includes(config?.sky) ? config.sky : 0
  climate.shade = Array.from({ length: 4 }, (_, i) => config?.shade?.[i] === true)
  updateRoofUI()
  climateMoving = true
  if (immediate) moveClimate(2)
}
function moveClimate(dt) {
  if (!climateMoving) return
  let moving = false
  function advance(current, on) {
    let u = on ? Math.min(1, current + dt * 1.05) : Math.max(0, current - dt * 1.05)
    if (u !== (on ? 1 : 0)) moving = true
    return u
  }
  const ease = (t) => t * t * (3 - 2 * t)
  motion.glass = advance(motion.glass, climate.sky === 1)
  motion.blind = advance(motion.blind, climate.sky === 2)
  for (let { root, side } of movingGlass) root.position.x = side * (innerR + 0.017) * ease(motion.glass)
  shutters.forEach((o) => o.reshape(ease(motion.blind)))
  awnings.forEach((fn, i) => {
    motion.shade[i] = advance(motion.shade[i], climate.shade[i])
    fn(ease(motion.shade[i]))
  })
  R.shadowMap.needsUpdate = true
  climateMoving = moving
}
function useSky(i) {
  if (i !== climate.sky) {
    push()
    setComfort({ sky: i, shade: climate.shade })
  }
  if (!roof.visible) go('orbit')
}
function padAction(e) {
  if (mode !== 'walk' || Math.hypot(x, z) > 3.05 || e.button !== 0) return false
  ray.setFromCamera({ x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }, C)
  let hit = ray.intersectObjects(switches)[0]
  if (!hit) return false
  useSky(switches.indexOf(hit.object))
  $('climate').open = true
  return true
}
Array.from($('skyMode').children).forEach((b, j) => (b.onclick = () => useSky(j)))
function shadeChoice(fn) {
  push()
  setComfort({ sky: climate.sky, shade: climate.shade.map(fn) })
  if (!roof.visible) go('orbit')
}
Array.from($('shadeGroup').children).forEach(
  (b, i) => (b.onclick = () => shadeChoice((v, j) => (i === j ? !v : v))),
)
$('coverAll').onclick = () => shadeChoice(() => true)
$('sunAll').onclick = () => shadeChoice(() => false)
$('seeSky').onclick = () => {
  $('rooms').selectedIndex = spots.findIndex((q) => q[0] === 'Skylight')
  go()
  $('climate').open = false
}
const narrow = matchMedia('(max-width:1030px)')
function fitDocks() {
  $('terraces').open = !narrow.matches
  if (narrow.matches) $('orbitDock').open = false
}
narrow.addEventListener('change', fitDocks)
fitDocks()
$('climate').addEventListener('toggle', (e) => {
  if (e.target !== $('climate')) return
  if ($('climate').open && innerWidth <= 1030) $('orbitDock').open = false
})
$('orbitDock').addEventListener('toggle', () => {
  if ($('orbitDock').open && innerWidth <= 1030) $('climate').open = false
})
$('roofbox').addEventListener('click', (e) => {
  if (e.target.closest('button') && innerWidth <= 1030) $('climate').open = false
})
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('climate').open = false
})
el.addEventListener('pointerdown', () => ($('climate').open = false))
$('seePV').onclick = () => {
  go('orbit')
  pitch = 1.07
  yaw = pi - 0.38
  dist = 28.5 / Math.max(0.42, Math.min(1, C.aspect))
  $('climate').open = false
}
updateRoofUI()

let pausedByLab = false
if (window.parent !== window) {
  const transmit = (value) => window.parent.postMessage(value, location.origin)
  let textures = [],
    mods = [],
    activeFinish,
    stamp = '',
    seq = 0
  const setFor = () => textures,
    leafStrength = { value: 0 },
    lightVec = { value: sun.position.clone().normalize() },
    directStrength = { value: 1 }
  let palm
  const vtxCommon = `
 attribute float rim; uniform sampler2D topography;
 uniform float span,amplitude,lifts,midHeight,contrast;
 varying vec3 earthXYZ;
 float course(vec2 p){
 float y=p.y*5.8+.032*sin(p.x*3.4+p.y*1.5)+.014*sin(p.x*11.+p.y*12.);
 float a=fract(y);float b=floor(y);
 return .22*sin(1.6*b)+.2*cos(5.15*b)-.49*exp(-38.*min(a,1.-a))+.065*sin(3.*a);
 }
`
  const toolsGL = `uniform vec2 stretch,scroll;
uniform float rotationUV,procedure;
mat2 orient(){
 float c=cos(rotationUV),s=sin(rotationUV);
 return mat2(c,-s,s,c);
}
vec2 mapped(vec2 p){return orient()*(p-vec2(0.,1.3))/(span*stretch)+vec2(.5)+scroll;}
vec2 slopeToLocal(vec2 n){return transpose(orient())*(n/stretch)*sqrt(stretch.x*stretch.y);}
float fieldHash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1373,.1399,.1531));
 q+=dot(q,q.yzx+21.19);
 return fract((q.x+q.y)*q.z);
}
float perlin2(vec2 p){
 vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(fieldHash(a),fieldHash(a+vec2(1,0)),f.x),mix(fieldHash(a+vec2(0,1)),fieldHash(a+1.),f.x),f.y);
}
float sand(vec2 p){
 float f=0.;float w=.57;
 for(int j=0;j<5;j++){
 f+=w*perlin2(p);
 p=mat2(1.79,1.26,-1.26,1.79)*p;
 w*=.47;
 }
 return f;
}
float plaster(vec2 p){
 float g=sand(p*7.);
 float sweep=sand(p*vec2(5.,27.)+g*1.1);
 return mix(g,sweep,.64);
}
`
  const vtxShift = `
 vec2 m=mapped(uv);
 float body=(procedure>.5?(plaster(m)-.5)*1.6:(textureLod(topography,m,3.5).r-midHeight)*contrast);
 float sculpt=clamp(body,-.86,.86)+lifts*course(m*span);
 transformed+=normal*rim*amplitude*sculpt/max(.001,length(mat3(modelMatrix)*normal));
 earthXYZ=(modelMatrix*vec4(transformed,1.)).xyz;
`
  const fragCommon = `
 uniform sampler2D topography, pores, leafMask;
 uniform vec3 sunDir;
 uniform float span,amplitude,lifts,midHeight,contrast,paintCover,normalGain,modelType,palmWeight,baseTone,sunWeight;
 varying vec3 earthXYZ;
 float course(vec2 p){
 float y=p.y*5.8+.032*sin(p.x*3.4+p.y*1.5)+.014*sin(p.x*11.+p.y*12.);
 float a=fract(y);float b=floor(y);
 return .22*sin(1.6*b)+.2*cos(5.15*b)-.49*exp(-38.*min(a,1.-a))+.065*sin(3.*a);
 }
 vec2 mapped(vec2 p);
float reliefAt(vec2 p,vec2 dx,vec2 dy){
 float t=textureGrad(topography,p,dx,dy).r;
 return clamp(.5+(t-midHeight)*contrast*.57+.26*lifts*course(p*span),.012,.989);
 }
`
  const earthShader = `
 vec2 st=mapped(vMapUv);
 vec2 gx=dFdx(st),gy=dFdy(st);
 
 vec3 dxW=dFdx(earthXYZ),dyW=dFdy(earthXYZ);
 vec2 dxU=dFdx(vMapUv),dyU=dFdy(vMapUv);
 float hand=(dxU.x*dyU.y-dxU.y*dyU.x)<0.?-1.:1.;
 vec3 localX=normalize((dxW*dyU.y-dyW*dxU.y)*hand+vec3(1.e-14));
 vec3 localY=normalize((dyW*dxU.x-dxW*dyU.x)*hand+vec3(1.e-14));
 vec3 localZ=normalize(cross(dxW,dyW)+vec3(1.e-14));
 mat3 basis=transpose(mat3(localX,localY,localZ));
 vec3 ray=basis*normalize(cameraPosition-earthXYZ);
 vec3 sunLocal=basis*sunDir;
 float fade=1.-smoothstep(1.85,4.95,length(cameraPosition-earthXYZ));
 if(modelType>2.5 && procedure<.5 && fade>.001){
 vec2 stepUV=(orient()*ray.xy/stretch)/max(.33,abs(ray.z))*amplitude*fade/(span*13.);
 vec2 startUV=st+.5*stepUV*13.;
 float heightLayer=1.;float prevGap=0.;
 for(int j=0;j<14;j++){
 float dist=heightLayer-reliefAt(startUV,gx,gy);
 if(dist<0.){startUV+=stepUV*clamp(-dist/max(.00001,prevGap-dist),0.,1.);break;}
 prevGap=dist;startUV-=stepUV;heightLayer-=1./13.;
 }
 st=startUV;
 }
 float h=reliefAt(st,gx,gy);
 vec2 detail=st*3.15+vec2(.74,.13);
 float colorRaw=textureGrad(map,st,gx,gy).g-baseTone;
 float phase=course(st*span+colorRaw*.052)*lifts;
 vec3 arm=textureGrad(roughnessMap,st,gx,gy).rgb;
 float coarse=textureGrad(pores,st*.51+vec2(.2,.67),gx*.51,gy*.51).r-.5;
 float fine=textureGrad(pores,detail,gx*3.15,gy*3.15).r-.5;
 if(procedure>.5){
  float baseP=plaster(st);
  h=.57+1.5*(baseP-.5)+lifts*course(st*span)*.24;
  fine=perlin2(st*677.)-.5;coarse=baseP-.5;phase=lifts*course(st*span);colorRaw=.076*fine+.13*coarse;
  arm=vec3(.93,.75+.18*coarse,0.);
 }
 float speckle=0.;
 if(procedure<.5&&modelType>.5){
 vec2 dustUV=st*7.91+vec2(.15,.86);
 speckle=textureGrad(pores,dustUV,gx*7.91,gy*7.91).r-.485;
 }
 float pigment=clamp(.61+colorRaw*1.1+.26*phase+.27*(h-.5),.17,1.);
 vec3 rawEarth=vec3(.61,.37,.20)*pigment;
 vec3 paint=diffuseColor.rgb*(.99+colorRaw*.79+coarse*.29+fine*.55+.126*phase+speckle*.68);
 float coverage=clamp(paintCover+.065*coarse+.12*(h-.5),0.,1.);
 diffuseColor.rgb=mix(rawEarth,paint,coverage);
 float cavity=.82+.18*smoothstep(.02,.45,h);
 float selfLight=1.;
 if(modelType>2.5 && procedure<.5 && sunWeight>.04 && sunLocal.z>.0){
 vec2 jump=(orient()*sunLocal.xy/stretch)*amplitude/(max(.16,sunLocal.z)*span)*.22;
 for(int i=1;i<6;i++){
 float level=reliefAt(st+jump*float(i),gx,gy);
 selfLight=min(selfLight,1.-smoothstep(.02,.24,level-h-.105*float(i)));
 }}
 if(modelType>.5)diffuseColor.rgb*=cavity*mix(1.,selfLight,.44*sunWeight);
 float baseY=max(0.,earthXYZ.y);
 float bounceShade=1.-.47*exp(-baseY*13.)-.12*exp(-baseY*2.1);
 diffuseColor.rgb*=bounceShade;
 vec2 shrubUV=vec2(.498,.176)+earthXYZ.xy*vec2(.178,.197)-earthXYZ.z*sunDir.xy*.17/max(.35,sunDir.z);
 float palmShade=texture2D(leafMask,clamp(shrubUV,.015,.985)).r;
 float daylightMask=mix(1.,palmShade,palmWeight);
 diffuseColor.rgb*=mix(1.,.81+.19*daylightMask,sunWeight);
`
  const normalResponse = `
 if(modelType>.5){
 vec2 micro=textureGrad(normalMap,st,gx,gy).xy*2.-1.;
 vec2 flour=textureGrad(normalMap,detail,gx*3.15,gy*3.15).xy*2.-1.;
 vec2 shift=vec2(.0015,0.);
 vec2 resolved=vec2(h-reliefAt(st+shift,gx,gy),h-reliefAt(st+shift.yx,gx,gy))*amplitude/(span*.0015);
 vec2 pixel=vec2(1./2048.,0.);
 vec2 mineralGrain=vec2(fine+.5-textureGrad(pores,detail+pixel,gx*3.15,gy*3.15).r,
                         fine+.5-textureGrad(pores,detail+pixel.yx,gx*3.15,gy*3.15).r);
 vec2 tangentN=slopeToLocal((1.62*micro+.51*flour+mineralGrain*2.08)*normalGain+clamp(.66*resolved,-.54,.54));
 if(procedure>.5){
 vec2 off=vec2(.001,0.);
 float f=plaster(st);
 vec2 d=vec2(f-plaster(st+off),f-plaster(st+off.yx));
 tangentN=slopeToLocal(12.*d*normalGain+vec2(fine,perlin2(st*615.)-.5)*.28*normalGain);
 }
 normal=normalize(tbn*vec3(tangentN,1.));
 }
`
  function createWall(i) {
    let cfg = mods[i],
      [diff, nm, dis, arm] = setFor(cfg.map)
    let mat = new T.MeshStandardMaterial({
      map: diff,
      normalMap: nm,
      roughnessMap: arm,
      roughness: cfg.rough,
      color: cfg.paint,
    })
    let depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
    let u = {
      stretch: { value: new T.Vector2() },
      scroll: { value: new T.Vector2() },
      rotationUV: { value: 0 },
      procedure: { value: 0 },
      topography: { value: dis },
      pores: { value: textures[4] },
      leafMask: { value: palm },
      sunDir: lightVec,
      sunWeight: directStrength,
      palmWeight: leafStrength,
      midHeight: { value: [0.5, 0.5, 0.5, 0.5, 0.601, 0.576, 0.596][cfg.map] },
      contrast: { value: [1.47, 1.62, 2.88, 3.56, 16, 1.38, 1.65][cfg.map] },
      baseTone: { value: [0.53, 0.35, 0.565, 0.68, 0.544, 0.532, 0.515][cfg.map] },
      lifts: { value: i === 3 ? 1 : 0 },
    }
    for (let key of ['normalGain', 'modelType', 'amplitude', 'span', 'paintCover']) u[key] = { value: 0 }
    function vert(sh) {
      Object.assign(sh.uniforms, u)
      sh.vertexShader =
        vtxCommon +
        toolsGL +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vtxShift)
    }
    mat.onBeforeCompile = (sh) => {
      vert(sh)
      sh.fragmentShader =
        fragCommon +
        toolsGL +
        sh.fragmentShader
          .replace('#include <map_fragment>', earthShader)
          .replace('#include <normal_fragment_maps>', normalResponse)
          .replace(
            '#include <roughnessmap_fragment>',
            'float roughnessFactor=clamp(roughness*(modelType>.5?.49+.61*arm.g:1.),.01,1.);',
          )
          .replace(
            '#include <opaque_fragment>',
            'outgoingLight-=reflectedLight.directDiffuse*(1.-daylightMask)+reflectedLight.directSpecular*(1.-daylightMask);\n#include <opaque_fragment>',
          )
    }
    depth.onBeforeCompile = vert
    return {
      mat,
      depth,
      update(tech, v = mods[i]) {
        u.stretch.value.set(v.scaleX / (v.repeatX || 1), v.scaleY / (v.repeatY || 1))
        u.scroll.value.set(v.offsetX, v.offsetY)
        u.rotationUV.value = (v.angle * pi) / 180
        u.procedure.value = tech === 4 ? 1 : 0
        mat.color.set(v.paint)
        mat.roughness = v.rough
        u.span.value = v.scale
        u.paintCover.value = v.cover
        u.normalGain.value = v.grain
        u.modelType.value = tech
        u.amplitude.value = tech >= 2 ? v.relief * 0.001 : 0
      },
    }
  }

  $('benchTab').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    pause()
    transmit('earth.lab')
  }
  function pause() {
    pausedByLab = true
    releaseInput()
  }
  window.addEventListener('message', async (e) => {
    if (e.source !== window.parent || e.origin !== location.origin) return
    if (e.data === 'earth.original') {
      pausedByLab = false
      focusView()
      transmit('earth.applied')
      return
    }
    if (e.data === 'earth.pause') {
      pause()
      return
    }
    if (e.data?.kind === 'material.transfer') {
      seq++
      try {
        stop()
        if (grade === 4) setLook(defaultLook)
        push()
        applyStudy(e.data.config)
        pausedByLab = false
        focusView()
        requestAnimationFrame(() => transmit('earth.applied'))
      } catch (error) {
        console.error(error)
        pausedByLab = false
        transmit('earth.error')
      }
      return
    }
    if (e.data?.kind !== 'earth.transfer') return
    let rev = ++seq
    try {
      let { config, maps } = e.data
      let i = config.chosen,
        cfg = config.mods[i]
      if (
        !cfg ||
        !Array.isArray(maps) ||
        maps.length !== 5 ||
        maps.some((t) => typeof t !== 'string' || !/^\/assets\/[\w-]+\.jpg$/.test(t))
      )
        throw Error('Bad material transfer')
      stop()
      if (grade === 4) setLook(defaultLook)
      pausedByLab = true
      let oldSet = textures
      if (stamp !== cfg.map) {
        let unique = new Map()
        let next = await Promise.all(
          maps.map((t) => {
            if (!unique.has(t))
              unique.set(
                t,
                new T.TextureLoader().loadAsync(t).then((tx) => {
                  tx.wrapS = tx.wrapT = T.RepeatWrapping
                  tx.anisotropy = 4
                  return tx
                }),
              )
            return unique.get(t)
          }),
        )
        if (rev !== seq) {
          new Set(next).forEach((t) => t.dispose())
          return
        }
        textures = next
        stamp = cfg.map
      }
      palm = textures[4]
      mods = config.mods
      const pair = createWall(i)
      pair.mat.side = T.DoubleSide
      pair.update(cfg.tech > 4 ? 3 : cfg.tech)
      lightVec.value.copy(sun.position).normalize()
      for (let slot of [0, 4]) {
        for (let o of parts[slot]) {
          let j = wallParts.indexOf(o)
          if (j >= 0 && wallState[j]) continue
          if (o.geometry.attributes.rim) relief(o, { ...recipe, method: 0 }, 1 / K)
          else if (!o.geometry.attributes.rim)
            o.geometry.setAttribute(
              'rim',
              new T.BufferAttribute(new Float32Array(o.geometry.attributes.position.count), 1),
            )
          o.material = pair.mat
          o.customDepthMaterial = pair.depth
        }
      }
      if (activeFinish) {
        activeFinish.mat.dispose()
        activeFinish.depth.dispose()
      }
      activeFinish = pair
      if (oldSet !== textures) new Set(oldSet).forEach((t) => t.dispose())
      R.shadowMap.needsUpdate = true
      lastTick = performance.now()
      frames = 0
      pausedByLab = false
      window.focus()
      focusView()
      requestAnimationFrame(() => transmit('earth.applied'))
    } catch (err) {
      console.error(err)
      pausedByLab = false
      transmit('earth.error')
    }
  })
  transmit('earth.ready')
} else {
  $('benchTab').onclick = () => {
    location.href = '/lab'
  }
}

S.scale.set(K, 1, K)
const suiteName = new URLSearchParams(location.search).get('suite')
const initialSpot = spots.findIndex(
  ([name]) =>
    name ===
    {
      west: 'West bedroom',
      east: 'East bedroom',
      dressing: 'West dressing room',
      closet: 'West closet',
      bathroom: 'Bath 1 · toilet door',
    }[suiteName],
)
if (initialSpot >= 0) $('rooms').selectedIndex = initialSpot
go()
if (innerWidth < 790) {
  $('quality').selectedIndex = 1
  fast()
}
$('loading').remove()
let clock = new T.Clock()
if (location.hash === '#wall') openBench()
R.setAnimationLoop(() => {
  if (pausedByLab) return
  if (testing) {
    showBench()
    return
  }
  tick()
  if (still) {
    lastGPU = null
    if (path.samples >= 256 && !needsSnap) {
      $('fps').textContent = 'Done'
      return
    }
    try {
      path.renderSample()
      $('samples').textContent = path.isCompiling
        ? 'Compiling shaders…'
        : Math.floor(path.samples) + ' samples · filtered · move to resume'
      capture()
      return
    } catch (e) {
      console.error(e)
      stop()
    }
  }
  let dt = (Math.min(clock.getDelta(), 0.05) * 1.8) / K
  yaw += ((keys.q || 0) - (keys.e || 0)) * dt * 1.45
  if (mode == 'orbit') orbitUI(dt)
  if (mode == 'top') {
    C.position.set(pan.x, dist, pan.z)
    C.rotation.set(-pi / 2, yaw, 0, 'YXZ')
  } else if (R.xr.isPresenting) xrMove(dt)
  else if (mode == 'walk') {
    let f = ((keys.w || keys.arrowup || 0) - (keys.s || keys.arrowdown || 0)) * dt,
      r = ((keys.d || keys.arrowright || 0) - (keys.a || keys.arrowleft || 0)) * dt,
      X = x + r * c(yaw) - f * s(yaw),
      Z = z - r * s(yaw) - f * c(yaw)
    if (free(X, z)) x = X
    if (free(x, Z)) z = Z
    C.position.set(x * K, 1.46, z * K)
    C.rotation.set(-pitch, yaw, 0, 'YXZ')
  } else {
    C.position.set(dist * c(pitch) * s(yaw), dist * s(pitch) + 0.6, dist * c(pitch) * c(yaw))
    C.position.add(pan)
    C.lookAt(pan.x, 0.6, pan.z)
  }
  for (let { door, pull, a, B } of doors) {
    let u = x * s(a) + z * c(a),
      v = x * c(a) - z * s(a),
      open = mode == 'walk' && Math.abs(u - 5.1) < 1.21 && Math.abs(v) < 0.79
    const target = open ? -1.04 / B : 0
    door.position.x += (target - door.position.x) * 0.23
    if (door.position.x !== target && abs(door.position.x - target) < 0.008) {
      door.position.x = target
      R.shadowMap.needsUpdate = true
    }
  }
  swingDoors((dt * K) / 1.8)
  swingPassage((dt * K) / 1.8)
  for (let f of fans) f.rotation.y = clock.elapsedTime * 0.87
  for (let { a, w, z: r, sign, panel } of sliders) {
    let across = Math.abs(x * c(a) - z * s(a)),
      near = Math.abs(x * s(a) + z * c(a) - r) < 0.8 && across < w + 0.04
    let target = sign * w * (mode == 'walk' && near ? 1.44 : 0.5)
    panel.position.x += (target - panel.position.x) * Math.min(1, dt * 11 + 0.15)
  }
  moveClimate((dt * K) / 1.8)
  draw()
})
