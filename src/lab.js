import * as T from 'three'
import { swatches, targets } from './finishes.js'
import { makeStudio, preview } from './samples.js'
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
const $ = (id) => document.getElementById(id),
  pi = Math.PI,
  V = T.Vector3,
  cos = Math.cos,
  sin = Math.sin,
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(39, 1, 0.018, 52)
const renderer = new T.WebGLRenderer({
  canvas: $('canvas'),
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
})
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false
scene.background = new T.Color(0xcad7d7)
import file from './lab-assets.json'
const loader = new T.TextureLoader()
function load(url, col = false) {
  const t = loader.load(url, invalidate)
  if (col) t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}
const floorMaps = file.floor.map((u, i) => load(u, !i))
for (let t of floorMaps) t.repeat.set(5, 5)
const timber = load(file.oak, true)
const path = load(file.garden, true)
function put(g, m, x, y, z) {
  let o = new T.Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  scene.add(o)
  return o
}
const gardenMat = new T.MeshBasicMaterial({ map: path, color: 0xbed3a5, fog: false })
gardenMat.onBeforeCompile = (sh) =>
  (sh.fragmentShader = sh.fragmentShader.replace(
    '#include <map_fragment>',
    'diffuseColor.rgb*=.053+.77*texture2D(map,vMapUv,2.25).rgb;',
  ))
let garden = put(new T.PlaneGeometry(21, 7), gardenMat, 1, 2.26, -5)
garden.castShadow = garden.receiveShadow = false
let ground = new T.MeshStandardMaterial({
  map: floorMaps[0],
  normalMap: floorMaps[1],
  normalScale: new T.Vector2(0.22, 0.22),
  color: 0xd3c0a5,
  roughnessMap: floorMaps[2],
  roughness: 0.8,
})
ground.onBeforeCompile = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace(
    '#include <map_fragment>',
    `#include <map_fragment>
 diffuseColor.rgb=.31+.46*diffuseColor.rgb; vec2 surface=vMapUv*4.;
 vec2 st=abs(fract(surface)-.5);
 vec2 seam=smoothstep(vec2(.497),vec2(.501),st);
 diffuseColor.rgb*=(1.-.38*max(seam.x,seam.y))*(.88+.12*fract(sin(dot(floor(surface),vec2(43.,81.)))*734.51));`,
  )
}
let floor = put(new T.PlaneGeometry(18, 18), ground, 0, -0.002, 0)
floor.rotation.x = -pi / 2
floor.castShadow = false
let wood = new T.MeshStandardMaterial({ map: timber, color: 0xbd9671, roughness: 0.56 })
const bronze = new T.MeshStandardMaterial({ color: 0x986a43, roughness: 0.42, metalness: 0.49 })
const limeStone = new T.MeshStandardMaterial({
  color: 0xc8ad92,
  normalMap: floorMaps[1],
  normalScale: new T.Vector2(0.16, 0.16),
})
let context = new T.Group()
scene.add(context)
function prop(o) {
  context.add(o)
  return o
}
// The arch and its return share a continuous rounded skin.
function roundIntersection(x, y, r) {
  return Math.min(0, Math.max(x, y)) + Math.hypot(Math.max(0, x), Math.max(0, y)) - r
}
const archX = 1.34,
  spring = 1.47,
  archR = 0.645
const geo = field([-3.84, -0.08, -0.263], [3.84, 3.23, 0.263], [560, 242, 39], (x, y, z) => {
  let back = Math.max(Math.abs(x) - 3.765, Math.abs(y - 1.557) - 1.595)
  let open = archR - Math.hypot(x - archX, Math.max(y - spring, 0))
  return roundIntersection(Math.max(back, open) + 0.049, Math.abs(z) - 0.124, 0.049)
})
let pos = geo.attributes.position,
  uv = geo.attributes.uv
for (let i = 0; i < pos.count; i++) {
  let x = pos.getX(i),
    y = pos.getY(i),
    z = pos.getZ(i)
  let w =
    0.028 * x * x +
    0.009 * sin(y * 4 + x * 1.3) +
    0.0032 * cos(7 * x - 2 * y) +
    0.0019 * sin(17 * y + cos(7 * x))
  pos.setXYZ(i, x, y, z + w)
  uv.setXY(i, x + 0.51 * z, y - 0.72 * z)
}
geo.computeVertexNormals()
geo.computeBoundingSphere()
const wall = put(geo, new T.MeshStandardMaterial(), 0, 0, 0)
let roughSun = new T.DirectionalLight(0xfff2d9, 2.2)
roughSun.castShadow = true
let sc = roughSun.shadow.camera
Object.assign(sc, { left: -3.8, right: 3.8, bottom: -3, top: 3, near: 0.25, far: 17 })
sc.updateProjectionMatrix()
roughSun.shadow.bias = -0.00013
roughSun.shadow.normalBias = 0.004
roughSun.shadow.mapSize.set(2048, 2048)
let ambient = new T.HemisphereLight(0xedf3ff, 0xffdeab, 0.97),
  sky = new T.DirectionalLight(0xe2efff, 0.54)
sky.position.set(1, 3, -2)
scene.add(ambient, roughSun, roughSun.target, sky)
let bounce = new T.PointLight(0xffddac, 0.94, 6)
bounce.position.set(-2, 1.6, 1.88)
scene.add(bounce)
let canopy = new T.Group()
scene.add(canopy)
for (let j = 0; j < 12; j++) {
  let x = (j - 5.5) * 0.58
  canopy.add(put(new T.BoxGeometry(0.085, 0.15, 3), wood, x, 3.196, 1.07))
}
canopy.add(put(new T.BoxGeometry(7.75, 0.06, 3), wood, 0, 3.289, 1.2))
canopy.traverse((o) => (o.castShadow = false))
prop(put(new T.BoxGeometry(1.24, 0.017, 0.325), wood, 1.335, 0.007, 0.049))
let trim = prop(put(new T.BoxGeometry(1.22, 0.005, 0.009), bronze, 1.338, 0.017, 0.197))
// An unglazed ceramic vessel and a smaller companion give scale to the material.
function vessel(x, z, H, profile, m) {
  let spline = new T.CatmullRomCurve3(profile.map(([a, b]) => new V(a * H, b * H, 0)))
  let g = new T.LatheGeometry(
    spline.getPoints(128).map((v) => new T.Vector2(v.x, v.y)),
    96,
  )
  let p = g.attributes.position
  for (let j = 0; j < p.count; j++) {
    let y = p.getY(j),
      k = 1 + 0.004 * sin(212 * y) + 0.005 * sin(56 * y)
    p.setX(j, p.getX(j) * k)
    p.setZ(j, p.getZ(j) * k)
  }
  g.computeVertexNormals()
  prop(put(g, m, x, 0, z))
  prop(
    put(
      new T.CylinderGeometry(0.143 * H, 0.143 * H, 0.01, 48),
      new T.MeshStandardMaterial({ color: 0x2e1f16 }),
      x,
      0.843 * H,
      z,
    ),
  )
}
let pot = new T.MeshStandardMaterial({
  color: 0xad633f,
  roughness: 0.98,
  normalMap: floorMaps[1],
  normalScale: new T.Vector2(0.23, 0.23),
  side: T.DoubleSide,
})
vessel(
  -1.284,
  0.683,
  0.7,
  [
    [0.002, 0],
    [0.23, 0.008],
    [0.296, 0.102],
    [0.392, 0.43],
    [0.366, 0.628],
    [0.18, 0.864],
    [0.16, 0.987],
    [0.134, 0.99],
    [0.12, 0.84],
  ],
  pot,
)
vessel(
  -0.93,
  0.785,
  0.31,
  [
    [0.001, 0.001],
    [0.259, 0.01],
    [0.459, 0.164],
    [0.52, 0.59],
    [0.44, 0.747],
    [0.205, 0.926],
    [0.195, 1],
    [0.15, 0.99],
    [0.132, 0.835],
  ],
  limeStone,
)
function contact(x, z, w, d, a) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  let ctx = c.getContext('2d'),
    f = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  f.addColorStop(0, '#1d1008')
  f.addColorStop(0.34, '#29180a85')
  f.addColorStop(1, '#34200f00')
  ctx.fillStyle = f
  ctx.fillRect(0, 0, 128, 128)
  let o = put(
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(c),
      opacity: a,
      transparent: true,
      depthWrite: false,
    }),
    x,
    0.0008,
    z,
  )
  o.rotation.x = -pi / 2
  o.castShadow = false
  return o
}
prop(contact(-1.284, 0.683, 1.084, 0.99, 1))
prop(contact(-0.93, 0.785, 0.612, 0.56, 0.94))
for (let x of [-1.6, 3.12]) {
  let shadow = contact(x, 0.16, 5, 0.49, 0.51)
  shadow.rotation.z = -0.045 * x
}
let stage = $('stage'),
  view = { x: 0, y: 1.22, r: 4, yaw: 0, pitch: 0 }
function frameCamera() {
  let t = view,
    dx = t.r * sin(t.yaw)
  camera.position.set(
    t.x + dx,
    Math.max(0.088, t.y + t.r * sin(t.pitch)),
    0.18 + 0.028 * t.x * t.x + t.r * cos(t.yaw) * cos(t.pitch),
  )
  camera.lookAt(t.x, t.y, 0.18 + 0.028 * t.x * t.x)
  camera.updateMatrixWorld()
}

// The library entry carries its own scan, physical scale and finish response.
const family = 'Akwaaba / white earth'
const catalogue = [
  {
    name: 'Chalk wash',
    tag: 'Chalk',
    map: 0,
    scale: 1.38,
    relief: 2.5,
    grain: 0.42,
    rough: 0.95,
    cover: 0.94,
    tech: 1,
    paint: '#faf7ec',
    note: 'A fine coat of chalk-white paint. The subtle changes in sheen come from the plaster underneath.',
  },
  {
    name: 'Hand floated',
    tag: 'Floated',
    map: 1,
    scale: 1.71,
    relief: 8,
    grain: 1.14,
    rough: 0.87,
    cover: 0.8,
    tech: 3,
    paint: '#fff8eb',
    note: 'Soft ridges and small pits in whitewashed clay. Try side light to see the uneven float marks.',
  },
  {
    name: 'Trowel arcs',
    tag: 'Trowelled',
    map: 2,
    scale: 1.82,
    relief: 10,
    grain: 0.84,
    rough: 0.82,
    cover: 0.83,
    tech: 3,
    paint: '#fff9ed',
    note: 'Overlapping hand strokes sit beneath thin mineral paint. The curved ridges catch light along their edges.',
  },
  {
    name: 'Rammed earth',
    tag: 'Layered',
    map: 1,
    scale: 1.65,
    relief: 9,
    grain: 0.82,
    rough: 0.91,
    cover: 0.72,
    tech: 3,
    paint: '#fff9f1',
    note: 'Uneven horizontal lifts and fine grains show through the white coat. The layering is generated over scanned clay.',
  },
  {
    name: 'Coarse lime',
    tag: 'Coarse',
    map: 3,
    scale: 1.64,
    relief: 6,
    grain: 0.65,
    rough: 0.97,
    cover: 0.88,
    tech: 2,
    paint: '#f9f6ed',
    note: 'Coarse aggregate and granular pinholes. Inspect at macro scale for broken highlights and deep pores.',
  },
  {
    name: 'Fine skim',
    tag: 'Skim',
    map: 4,
    scale: 1.42,
    relief: 3.5,
    grain: 1.22,
    rough: 0.76,
    cover: 0.86,
    tech: 3,
    paint: '#fbf6eb',
    note: 'A fine skim with quiet changes in sheen. Look across the surface in side light to see the small imperfections.',
  },
  {
    name: 'Cloud plaster',
    tag: 'Cloud',
    map: 5,
    scale: 1.94,
    relief: 7,
    grain: 0.72,
    rough: 0.92,
    cover: 0.68,
    tech: 3,
    paint: '#f8f4eb',
    note: 'A soft wash over mottled plaster. Broad patches of colour show through the warm white paint.',
  },
  {
    name: 'Rough cast',
    tag: 'Cast',
    map: 6,
    scale: 1.58,
    relief: 13.5,
    grain: 0.89,
    rough: 0.93,
    cover: 0.74,
    tech: 3,
    paint: '#f6eeda',
    note: 'A broken, sandy finish. Try grazing sunlight to see deep shadows around the raised grains.',
  },
]
const wallCount = catalogue.length
catalogue.push(...swatches)
const familyIndices = (kind) => catalogue.flatMap((m, i) => (m.kind === kind ? [i] : []))
for (let v of catalogue)
  Object.assign(v, { angle: 0, scaleX: 1, scaleY: 1, repeatX: 1, repeatY: 1, offsetX: 0, offsetY: 0 })
const mods = structuredClone(catalogue)
const names = [
  'grey_plaster_03',
  'clay_plaster',
  'patterned_clay_plaster',
  'white_stucco_02',
  'plastered_wall_04',
  'white_plaster_02',
  'rough_plaster_03',
]
const bank = new Map(),
  poreDetail = load(file.scans[3][2])
function setFor(i) {
  if (!bank.has(i))
    bank.set(
      i,
      file.scans[i].map((t, j) => (i === 3 && j === 2 ? poreDetail : load(t, false))),
    )
  return bank.get(i)
}
// A soft daylight mask. The stop is projected in world units and stays fixed as the camera moves.
function palmSheet() {
  let c = document.createElement('canvas')
  c.width = c.height = 1536
  let g = c.getContext('2d')
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 1536, 1536)
  g.fillStyle = '#000'
  g.strokeStyle = '#000'
  let seed = 99,
    rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function frond(x, y, length, angle, size) {
    g.save()
    g.translate(x, y)
    g.rotate(angle)
    g.scale(length / 800, size)
    g.beginPath()
    g.moveTo(0, 0)
    g.quadraticCurveTo(425, -231, 828, 45)
    g.lineWidth = 9
    g.stroke()
    for (let j = 0; j < 34; j++)
      for (let sign of [-1, 1]) {
        let f = j / 35,
          t = f * 800 + rand() * 15,
          h = -(1 - f) * f * 462 + 45 * f * f
        let k = Math.pow(Math.sin(f * 2.87), 0.66) * (0.77 + 0.4 * rand())
        g.save()
        g.translate(t, h)
        g.rotate((f - 0.5) * 0.84)
        g.scale(k, sign * k)
        let drop = 92 + rand() * 174
        g.beginPath()
        g.moveTo(-6, 0)
        g.quadraticCurveTo(105, 74, 140 + 45 * f, drop)
        g.quadraticCurveTo(86, 80, -12, 0)
        g.fill()
        g.restore()
      }
    g.restore()
  }
  frond(30, 582, 996, -0.23, 1.04)
  frond(890, -110, 797, 1.19, 0.89)
  frond(-80, 885, 716, 0.31, 0.84)
  frond(1580, 902, 716, 3.65, 1.07)
  let soft = document.createElement('canvas')
  soft.width = soft.height = c.width
  let o = soft.getContext('2d')
  o.filter = 'blur(8px)'
  o.drawImage(c, 0, 0)
  let t = new T.CanvasTexture(soft)
  return t
}
const palm = palmSheet(),
  leafStrength = { value: 0.45 },
  lightVec = { value: new V(-0.8, 0.36, 0.43) },
  directStrength = { value: 1 }
const vtxCommon = `
 uniform sampler2D topography;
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
 transformed+=normal*amplitude*sculpt;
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
 vec3 ray=normalize(cameraPosition-earthXYZ);
 float fade=1.-smoothstep(1.25,3.55,length(cameraPosition-earthXYZ));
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
 if(modelType>2.5 && procedure<.5 && sunWeight>.04){
 vec2 jump=(orient()*sunDir.xy/stretch)*amplitude/(max(.16,sunDir.z)*span)*.22;
 for(int i=1;i<6;i++){
 float level=reliefAt(st+jump*float(i),gx,gy);
 selfLight=min(selfLight,1.-smoothstep(.02,.24,level-h-.105*float(i)));
 }}
 if(modelType>.5)diffuseColor.rgb*=cavity*mix(1.,selfLight,.44*sunWeight);
 float baseY=max(0.,earthXYZ.y);
 float bounceShade=1.-.47*exp(-baseY*13.)-.12*exp(-baseY*2.1);
 float arch=length(vec2(earthXYZ.x-1.34,max(earthXYZ.y-1.47,0.)))-.645;
 float recess=1.-.28*(1.-smoothstep(.0,.124,arch))*(1.-smoothstep(-.11,.18,earthXYZ.z-.028*earthXYZ.x*earthXYZ.x));
 diffuseColor.rgb*=bounceShade*recess;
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
    pores: { value: poreDetail },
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

// Standalone comparison renderers. The mesh, analytic field and synthetic points share the same room coordinates.
const otherUniforms = {
  topography: { value: null },
  scanned: { value: null },
  fineNormal: { value: null },
  leafMask: { value: palm },
  stretch: { value: new T.Vector2() },
  scroll: { value: new T.Vector2() },
  rotationUV: { value: 0 },
  procedure: { value: 0 },
  span: { value: 2 },
  amplitude: { value: 0.01 },
  midHeight: { value: 0.5 },
  contrast: { value: 1 },
  lifts: { value: 0 },
  paint: { value: new T.Color() },
  grain: { value: 0.74 },
  sunDir: lightVec,
  palmWeight: leafStrength,
  sunWeight: { value: 1 },
  skyWeight: { value: 1 },
  tintSun: { value: new T.Color() },
  coating: { value: 0.8 },
  polish: { value: 0.9 },
  invP: { value: camera.projectionMatrixInverse },
  camW: { value: camera.matrixWorld },
  proj: { value: new T.Matrix4() },
  pSize: { value: 400 },
}
const physCommon =
  vtxCommon.replace('varying vec3 earthXYZ;', '') +
  toolsGL +
  `
uniform sampler2D fineNormal,scanned,leafMask;
uniform vec3 sunDir,tintSun,paint;
uniform float grain,palmWeight,sunWeight,skyWeight,coating,polish;
vec3 physical(vec3 P,vec3 N,vec2 uv){
 vec2 st=mapped(uv);
 vec2 n=textureLod(fineNormal,st,1.).rg*2.-1.;
 vec3 L=normalize(sunDir),V=normalize(cameraPosition-P);
 N=normalize(N+vec3(slopeToLocal(n)*grain,0.));
 float pigment=textureLod(scanned,st,1.2).g;
 float mask=textureLod(leafMask,clamp(vec2(.498,.176)+P.xy*vec2(.178,.197)-P.z*sunDir.xy*.17/max(.35,sunDir.z),.015,.985),0.).r;
 float intensity=mix(1.,mask,palmWeight);
 float gloss=pow(max(0.,dot(N,normalize(V+L))),mix(96.,7.,polish))*.03;
 vec3 base=mix(vec3(.43,.24,.12),paint,coating)*(.83+.33*pigment+lifts*course(st*span)*.1);
 float shade=1.-.54*exp(-max(0.,P.y)*12.);
 return shade*(base*(vec3(.96,.985,1.)*skyWeight+max(dot(N,L),0.)*sunWeight*intensity*tintSun)+gloss*sunWeight*tintSun);
}
`
let fieldMat = new T.ShaderMaterial({
  uniforms: otherUniforms,
  vertexShader: 'varying vec2 screen;void main(){screen=position.xy;gl_Position=vec4(screen,0.,1.);}',
  fragmentShader:
    physCommon +
    `
 varying vec2 screen;
 uniform mat4 camW,invP,proj;
 float wallDistance(vec3 P){
 vec2 uv=P.xy;
 float shift=.028*P.x*P.x+.009*sin(P.y*4.+P.x*1.3)+.0032*cos(7.*P.x-2.*P.y)+.0019*sin(17.*P.y+cos(7.*P.x));
 float Z=P.z-shift;
 vec2 matUV=mapped(uv+vec2(.51,-.72)*Z);
 float relief=amplitude*(clamp((textureLod(topography,matUV,3.7).r-midHeight)*contrast,-.8,.8)+course(matUV*span)*lifts);
 float slab=max(abs(P.x)-3.765,abs(P.y-1.557)-1.595);
 float arch=.645-length(vec2(P.x-1.34,max(0.,P.y-1.47)));
 vec2 d=vec2(max(slab,arch)+.049,abs(Z)-.124);
 return min(max(d.x,d.y),0.)+length(max(d,vec2(0.)))-.049-relief;
 }
 void main(){
 vec3 ray=normalize(mat3(camW)*(invP*vec4(screen,1.,1.)).xyz);
 float t=0.02;vec3 p;bool found=false;
 for(int i=0;i<95;i++){
 p=cameraPosition+t*ray;
 float d=wallDistance(p);
 if(d<.00042){found=true;break;}
 t+=d*.62;if(t>12.||p.z<-.64)break;
 }
 if(!found)discard;
 vec2 e=vec2(.0024,0.);
 vec3 N=normalize(vec3(wallDistance(p+e.xyy)-wallDistance(p-e.xyy),wallDistance(p+e.yxy)-wallDistance(p-e.yxy),wallDistance(p+e.yyx)-wallDistance(p-e.yyx)));
 vec4 clip=proj*vec4(p,1.);gl_FragDepth=.5+.5*clip.z/clip.w;
 gl_FragColor=vec4(physical(p,N,p.xy+vec2(.51,-.72)*(p.z-.028*p.x*p.x)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
})
let proxy = new T.Mesh(new T.PlaneGeometry(2, 2), fieldMat)
proxy.frustumCulled = false
scene.add(proxy)
let splatMat = new T.ShaderMaterial({
  uniforms: otherUniforms,
  transparent: true,
  depthWrite: false,
  vertexShader:
    physCommon +
    `
 uniform float pSize;
 varying vec3 radiance;
 varying vec2 skew;
 void main(){
 vec2 st=mapped(uv);
 float height=amplitude*((textureLod(topography,st,3.5).r-midHeight)*contrast+course(st*span)*lifts);
 vec3 p=position+normal*height;
 vec4 pos=modelViewMatrix*vec4(p,1.);
 vec3 n=normalMatrix*normal;
 float facing=dot(n,normalize(-pos.xyz));
 radiance=physical(p,normal,uv);
 skew=n.xy;
 gl_Position=projectionMatrix*pos;
 gl_PointSize=clamp(.061*pSize/max(.02,-pos.z),1.,170.);
 if(facing<=.01)gl_Position=vec4(3.,3.,3.,1.);
 }`,
  fragmentShader: `
 varying vec3 radiance;
 varying vec2 skew;
 void main(){
 vec2 q=(gl_PointCoord-.5)*vec2(2.,-2.);
 float r2=dot(q,q)+pow(abs(dot(q,skew)),2.)/max(.09,1.-dot(skew,skew));
 if(r2>1.)discard;
 gl_FragColor=vec4(radiance,.985*exp(-3.15*r2));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
})
let pointGeom = new T.BufferGeometry()
for (let k of ['position', 'normal', 'uv']) pointGeom.setAttribute(k, geo.attributes[k])
let points = new T.Points(pointGeom, splatMat)
points.renderOrder = 5
scene.add(points)
const backing = new T.MeshBasicMaterial({
  colorWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 4,
})
backing.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, otherUniforms)
  sh.vertexShader =
    physCommon +
    sh.vertexShader.replace(
      '#include <begin_vertex>',
      `
 vec2 st=mapped(uv);
 float height=amplitude*((textureLod(topography,st,3.5).r-midHeight)*contrast+course(st*span)*lifts);
 vec3 transformed=position+normal*(height-.012);
 `,
    )
}
function alternative(i, tech, m = mods[i]) {
  let raw = tech === 5,
    spot = tech === 6
  points.visible = spot
  proxy.visible = raw
  wall.visible = !raw
  if (!spot && !raw) return false
  let u = otherUniforms,
    [diff, nm, dis] = setFor(m.map)
  Object.assign(u.topography, { value: dis })
  u.fineNormal.value = nm
  u.scanned.value = diff
  u.pSize.value = cv.height * 0.5 * camera.projectionMatrix.elements[5]
  u.proj.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  u.stretch.value.set(m.scaleX / m.repeatX, m.scaleY / m.repeatY)
  u.scroll.value.set(m.offsetX, m.offsetY)
  u.rotationUV.value = (m.angle * pi) / 180
  u.span.value = m.scale
  u.amplitude.value = m.relief * 0.001
  u.midHeight.value = [0.5, 0.5, 0.5, 0.5, 0.601, 0.576, 0.596][m.map]
  u.contrast.value = [1.47, 1.62, 2.88, 3.56, 16, 1.38, 1.65][m.map]
  u.lifts.value = i === 3 ? 1 : 0
  u.paint.value.set(m.paint)
  u.grain.value = m.grain
  u.sunWeight.value = roughSun.intensity / pi
  u.skyWeight.value = ambient.intensity / pi
  u.tintSun.value.copy(roughSun.color)
  u.coating.value = m.cover
  u.polish.value = m.rough
  if (spot) {
    wall.material = backing
    wall.customDepthMaterial = undefined
  }
  return true
}

let chosen = 1,
  comparison = false,
  split = 0.5,
  zoom = 0,
  pan = false,
  active = false,
  dirty = true,
  pressed = false,
  prev,
  frames = 0,
  then = performance.now()
const materials = new Map(),
  clamp = T.MathUtils.clamp
let editLeft = false,
  leftBank = structuredClone(catalogue),
  seeded = new Set()
const short = ['Albedo', 'PBR', 'Displaced', 'Hybrid', 'Procedural', 'SDF', 'Splats']
let refIndex = 0,
  drafts = [null, null]
const leftIndex = () => refIndex
const sideMaterial = (left) => drafts[left ? 0 : 1]?.finish || (left ? leftBank[refIndex] : mods[chosen])
const onLeft = () => comparison && editLeft
const targetIndex = () => (onLeft() ? leftIndex() : chosen)
const current = () => sideMaterial(onLeft())
function savedFinish(record) {
  const override = record.drafts?.[record.comparison && record.editLeft ? 0 : 1]
  if (override) return override.finish
  return record.comparison && record.editLeft && record.leftBank
    ? record.leftBank[record.ref]
    : record.mods[record.chosen]
}
function sideName(isLeft) {
  let m = sideMaterial(isLeft)
  return (drafts[isLeft ? 0 : 1]?.name || m.tag) + ' · ' + short[m.tech]
}
function seedLeft(i) {
  if (!seeded.has(i)) {
    leftBank[i] = structuredClone(mods[i])
    if (leftTech.selectedIndex && (!mods[i].kind || leftTech.selectedIndex <= 2))
      leftBank[i].tech = leftTech.selectedIndex - 1
    seeded.add(i)
  }
}
function loadLeftTech() {
  let i = leftIndex(),
    v = sideMaterial(true)
  leftTech.selectedIndex = v.tech === catalogue[i].tech ? 0 : v.tech + 1
}
const studio = makeStudio(scene, bank, load, path, bronze, wood, limeStone)
const historyByKind = new Map()
function changeKind(kind) {
  const key = current().kind
  if (kind === key) return
  historyByKind.set(key, { chosen, refIndex, drafts })
  const ids = familyIndices(kind)
  ;({ chosen, refIndex, drafts } = historyByKind.get(kind) || {
    chosen: ids[0],
    refIndex: ids[1],
    drafts: [null, null],
  })
  leftTech.selectedIndex = 0
  seedLeft(refIndex)
  loadLeftTech()
  setView(0)
  if (benchmark) endTest('Test stopped when the material changed.')
}
$('category').onchange = (e) => {
  changeKind(e.target.value === 'wall' ? undefined : e.target.value)
  sync()
}
function chooseFinish(i) {
  drafts[onLeft() ? 0 : 1] = null
  if (onLeft()) {
    refIndex = i
    seedLeft(i)
    loadLeftTech()
  } else chosen = i
  sync()
}
$('toLeft').onclick = () => {
  editLeft = true
  sync()
}
$('toRight').onclick = () => {
  editLeft = false
  sync()
}
$('copySide').onclick = () => {
  let i = targetIndex()
  let copy = structuredClone(drafts[onLeft() ? 0 : 1])
  if (onLeft()) {
    drafts[1] = copy
    if (!copy) mods[i] = structuredClone(current())
    chosen = i
  } else {
    drafts[0] = copy
    refIndex = i
    if (!copy) {
      leftBank[i] = structuredClone(current())
      seeded.add(i)
    }
    loadLeftTech()
  }
  editLeft = !editLeft
  sync()
  notify('Copied · Editing ' + (onLeft() ? 'left' : 'right'))
}
function checkedBank(data) {
  if (!Array.isArray(data) || ![5, wallCount, catalogue.length].includes(data.length)) throw Error()
  const copy = structuredClone(catalogue)
  for (let [i, c] of copy.entries()) {
    if (i >= data.length) break
    let q = data[i]
    if (typeof q.paint !== 'string' || !/^#[0-9a-f]{6}$/i.test(q.paint)) throw Error()
    c.paint = q.paint
    for (let k of [
      'cover',
      'grain',
      'scale',
      'relief',
      'rough',
      'tech',
      'angle',
      'scaleX',
      'scaleY',
      'offsetX',
      'offsetY',
      'repeatX',
      'repeatY',
    ]) {
      if ((k === 'repeatX' || k === 'repeatY') && q[k] === undefined) continue
      if (!Number.isFinite(q[k])) throw Error()
      c[k] =
        k === 'tech' ? clamp(Math.round(q[k]), 0, c.kind ? 1 : 6) : clamp(q[k], +$(k).min, +$(k).max)
    }
  }
  return copy
}

function invalidate() {
  dirty = true
}
function paint(i, tech = mods[i].tech, m = mods[i]) {
  if (alternative(i, tech, m)) return
  if (!materials.has(i)) materials.set(i, createWall(i))
  let pair = materials.get(i)
  pair.update(tech, m)
  wall.material = pair.mat
  wall.customDepthMaterial = pair.depth
}
function setView(j) {
  zoom = j
  let w = stage.clientWidth,
    h = stage.clientHeight
  view = [
    { x: 0.09, y: 1.069, r: Math.max(5.18, (5.6 * h) / w), yaw: -0.055, pitch: 0.018 },
    { x: -0.17, y: 1.38, r: 1.75, yaw: 0.23, pitch: 0.04 },
    { x: -0.31, y: 1.31, r: 0.46, yaw: 0.34, pitch: 0.06 },
    { x: 0.645, y: 1.576, r: 0.795, yaw: 0.79, pitch: 0.085 },
  ][j]
  const kind = current().kind
  if (kind) {
    const isFloor = kind === 'floor',
      seat = kind === 'furniture'
    if (isFloor)
      view = {
        x: 0,
        y: 0.004,
        r: [Math.max(3.6, (3.6 * h) / w), 1.84, 0.53, 1.56][j],
        yaw: 0.14,
        pitch: [0.92, 1.19, 1.25, 0.28][j],
      }
    else {
      view.y = seat ? [0.88, 1.067, 1.05, 1.148][j] : 1.325
      view.x =
        j === 0
          ? 0
          : j === 3
            ? seat
              ? 0.865
              : kind === 'glass'
                ? 1.701
                : kind === 'bamboo'
                  ? 0.733
                  : 0.982
            : -0.27
      view.r =
        j === 0 ? Math.max(seat ? 3.43 : 5.24, ((seat ? 3.8 : 5.64) * h) / w) : [0, 1.75, 0.44, 0.87][j]
      view.pitch = seat ? 0.115 : 0.037
    }
  }
  context.visible = j === 0 && (!kind || kind === 'glass')
  for (let [i, e] of [...$('views').children].entries()) e.classList.toggle('on', i === j)
  invalidate()
}
function resize() {
  const w = stage.clientWidth,
    h = stage.clientHeight
  let ratio = Math.min(devicePixelRatio, $('detail').selectedIndex ? 0.85 : 1.6, 2180 / w)
  renderer.setPixelRatio(ratio)
  renderer.setSize(w, h)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  invalidate()
}
const rig = [
  [-62, 25, 0.995],
  [-77, 9, 1.18],
  [20, 40, 1.04],
  [65, 17, 1.32],
]
let lighting = {}
function relight() {
  let i = $('light').selectedIndex,
    a = (lighting.az * pi) / 180,
    b = (lighting.alt * pi) / 180
  lightVec.value.set(sin(a) * cos(b), sin(b), cos(a) * cos(b))
  roughSun.target.position.set(0.18, 1.23, 0)
  roughSun.position.copy(roughSun.target.position).addScaledVector(lightVec.value, 7.8)
  roughSun.color.set([0xfff0d5, 0xfff8e8, 0xe8f4ff, 0xffb773][i])
  roughSun.intensity = [3.35, 5.34, 0.53, 3.18][i]
  ambient.intensity = [1.06, 0.89, 1.98, 0.61][i]
  sky.intensity = i === 3 ? 0.29 : 0.86
  bounce.intensity = [1.1, 0.43, 0.72, 1.79][i]
  leafStrength.value = $('foliage').checked ? [0.52, 0.28, 0, 0.51][i] : 0
  directStrength.value = i === 2 ? 0.05 : 1
  gardenMat.color.setScalar(i === 3 ? 0.4 : 1.25)
  renderer.toneMappingExposure = lighting.exp
  invalidate()
}
const param = []
function control(where, key, label, lo, hi, step, format) {
  const wrap = document.createElement('label')
  wrap.className = 'space'
  wrap.innerHTML = '<span class=row>' + label + '<output></output></span>'
  let range = document.createElement('input')
  Object.assign(range, { type: 'range', min: lo, max: hi, step, id: key })
  wrap.append(range)
  $(where).append(wrap)
  let get = () => (where !== 'lights' ? current() : lighting)
  function sync() {
    range.value = get()[key]
    range.disabled = (key === 'relief' && current().tech < 2) || (key === 'grain' && !current().tech)
    wrap.querySelector('output').value = range.disabled ? 'Off' : format(get()[key])
  }
  range.oninput = () => {
    get()[key] = +range.value
    sync()
    if (where === 'lights') relight()
    else invalidate()
  }
  param.push(sync)
}
const pct = (n) => Math.round(n * 100) + '%'
control('sliders', 'cover', 'Paint coverage', 0, 1, 0.01, pct)
control('sliders', 'grain', 'Grain strength', 0, 8, 0.01, (n) => n.toFixed(2))
control('sliders', 'relief', 'Relief range', 0, 85, 0.5, (n) => n.toFixed(1) + ' mm')
control('sliders', 'rough', 'Roughness', 0.01, 1, 0.01, pct)
control('sliders', 'scale', 'Texture span', 0.1, 15, 0.01, (n) => n.toFixed(2) + ' m')
control('transform', 'angle', 'Rotation', -360, 360, 1, (n) => n + '°')
control('transform', 'scaleX', 'Horizontal scale', 0.1, 8, 0.01, (n) => n.toFixed(2) + '×')
control('transform', 'scaleY', 'Vertical scale', 0.1, 8, 0.01, (n) => n.toFixed(2) + '×')
control('transform', 'repeatX', 'Horizontal repeats', 0.25, 16, 0.25, (n) => n.toFixed(2) + '×')
control('transform', 'repeatY', 'Vertical repeats', 0.25, 16, 0.25, (n) => n.toFixed(2) + '×')
control('transform', 'offsetX', 'Horizontal offset', -2, 2, 0.01, (n) => n.toFixed(2))
control('transform', 'offsetY', 'Vertical offset', -2, 2, 0.01, (n) => n.toFixed(2))
$('zero').onclick = () => {
  Object.assign(current(), {
    scale: catalogue[targetIndex()].scale,
    angle: 0,
    scaleX: 1,
    scaleY: 1,
    repeatX: 1,
    repeatY: 1,
    offsetX: 0,
    offsetY: 0,
  })
  sync()
}
control('lights', 'az', 'Sun direction', -180, 180, 1, (n) => n + '°')
control('lights', 'alt', 'Sun height', -15, 90, 1, (n) => n + '°')
control('lights', 'exp', 'Exposure', 0.1, 5, 0.01, (n) => n.toFixed(2))
function sync() {
  let obj = current()
  const ids = familyIndices(obj.kind)
  $('category').value = obj.kind || 'wall'
  $('strip').style.setProperty('--count', ids.length)
  for (const [i, b] of [...$('strip').children].entries()) b.hidden = !ids.includes(i)
  for (const sel of [$('against'), $('rightFinish')]) {
    for (const option of sel.options) {
      if (option.value === 'working') continue
      const hidden = option.value.startsWith('saved-') ? false : !ids.includes(+option.value)
      option.hidden = option.disabled = hidden
    }
  }
  for (const sel of [$('tech'), leftTech]) {
    for (const [i, option] of [...sel.options].entries())
      option.disabled = option.hidden = !!obj.kind && i > (sel === leftTech ? 2 : 1)
  }
  $('relief').parentElement.hidden = !!obj.kind
  $('cover').previousSibling.firstChild.textContent = obj.kind ? 'Tint strength' : 'Paint coverage'
  document.querySelector('label[for=tint]').textContent = obj.kind ? 'Tint' : 'Paint'
  let active = drafts[onLeft() ? 0 : 1]
  $('libraryTitle').textContent = comparison ? 'Right finish' : 'Finish'
  $('library').hidden = onLeft()
  for (let [side, sel] of [$('against'), $('rightFinish')].entries()) {
    let draft = drafts[side],
      id = draft?.id
    let previous = sel.querySelector('option[value="working"]')
    if (draft && (!id || !Object.hasOwn(memory, id))) {
      if (!previous) {
        previous = new Option('', 'working')
        previous.disabled = true
        sel.add(previous)
      }
      previous.textContent = draft.name + ' · copy'
      sel.value = 'working'
    } else {
      previous?.remove()
      sel.value = draft ? 'saved-' + id : String(side ? chosen : refIndex)
    }
  }
  $('applyNow').title =
    'Preview ' +
    (onLeft() ? 'left' : 'right') +
    ' in the house' +
    (obj.tech >= 5 ? ' using hybrid PBR' : '')
  $('name').textContent = active?.name || obj.name
  $('description').textContent = obj.note
  $('tech').selectedIndex = obj.tech
  $('tint').value = obj.paint
  for (let b of $('coats').querySelectorAll('button')) b.classList.toggle('sel', b.value === obj.paint)
  for (let [i, b] of [...$('strip').children].entries()) b.classList.toggle('on', i === targetIndex())
  let chip = $('strip').children[targetIndex()]
  if (chip) {
    let row = $('strip')
    if (
      chip.offsetLeft < row.scrollLeft ||
      chip.offsetLeft + chip.offsetWidth > row.scrollLeft + row.clientWidth
    )
      row.scrollLeft = chip.offsetLeft - row.clientWidth * 0.5 + chip.offsetWidth * 0.5
  }
  $('targetBar').hidden = !comparison
  leftTech.parentElement.hidden = onLeft()
  $('toLeft').setAttribute('aria-pressed', onLeft())
  $('toRight').setAttribute('aria-pressed', !onLeft())
  $('copySide').textContent = onLeft() ? 'Copy →' : '← Copy'
  $('copySide').title = onLeft() ? 'Copy left onto right' : 'Copy right onto left'
  $('copySide').ariaLabel = $('copySide').title
  $('modelTitle').textContent = comparison
    ? 'Surface model · ' + (onLeft() ? 'left' : 'right')
    : 'Surface model'
  $('aName').classList.toggle('selected', onLeft())
  $('bName').classList.toggle('selected', !onLeft())
  $('runPair').hidden = !comparison
  $('runTest').textContent = comparison ? 'Measure split · 5 s' : 'Measure for 5 seconds'
  if (!comparison) $('pairResults').hidden = true
  $('techInfo').textContent = obj.kind
    ? 'In the house · ' +
      targets[obj.kind] +
      (obj.kind === 'glass'
        ? '. The lab shows refraction. The walkthrough uses lighter tinted glass.'
        : '.')
    : descriptions[obj.tech]

  $('aName').textContent = sideName(true)
  $('bName').textContent = sideName(false)
  $('comparison').hidden = $('split').hidden = !comparison
  $('compare').classList.toggle('on', comparison)
  $('split').style.left = split * 100 + '%'
  $('split').ariaValueNow = Math.round(split * 100)
  for (let f of param) f()
  invalidate()
}
for (let [i, obj] of catalogue.entries()) {
  let tile = document.createElement('button')
  tile.innerHTML = '<i></i><span><small>0' + (i + 1) + '</small>' + obj.tag + '</span>'
  let sq = tile.firstChild
  if (!obj.kind) sq.style.backgroundImage = 'url(' + file.scans[obj.map][2] + ')'
  sq.style.filter = 'sepia(.27) brightness(1.55) contrast(.83)'
  if (i === 3)
    sq.style.backgroundImage =
      'repeating-linear-gradient(178deg,#fff3 0px,#fff1 4px,#0003 5px,#fff0 7px),' +
      sq.style.backgroundImage
  if (obj.kind) {
    preview(sq, obj)
    tile.querySelector('small').textContent = '0' + (1 + familyIndices(obj.kind).indexOf(i))
  }
  tile.onclick = () => chooseFinish(i)
  $('strip').append(tile)
  $('against').add(new Option(obj.name, i))
  $('rightFinish').add(new Option(obj.name, i))
}
for (let [n, color] of [
  ['Porcelain', '#fffefa'],
  ['Oyster', '#fff8eb'],
  ['Shell', '#eee2cd'],
  ['Chalk', '#eeefeb'],
  ['Putty', '#d5cbbb'],
]) {
  let sw = document.createElement('button')
  sw.value = color
  sw.title = n
  sw.ariaLabel = n
  sw.style.backgroundColor = color
  sw.onclick = () => {
    current().paint = color
    sync()
  }
  $('coats').insertBefore(sw, $('tint'))
}
$('tech').onchange = (e) => {
  current().tech = e.target.selectedIndex
  if (onLeft()) leftTech.selectedIndex = current().tech + 1
  sync()
}
$('tint').oninput = (e) => {
  current().paint = e.target.value
  sync()
}
$('light').onchange = () => {
  let [az, alt, exp] = rig[$('light').selectedIndex]
  lighting = { az, alt, exp }
  relight()
  sync()
}
$('foliage').onchange = relight
$('detail').onchange = resize
$('reset').onclick = () => {
  let i = targetIndex()
  drafts[onLeft() ? 0 : 1] = null
  ;(onLeft() ? leftBank : mods)[i] = structuredClone(catalogue[i])
  if (onLeft()) leftTech.selectedIndex = 0
  sync()
}
$('compare').onclick = () => {
  comparison = !comparison
  if (comparison && !drafts[0]) {
    const isNew = !seeded.has(leftIndex())
    seedLeft(leftIndex())
    if (
      isNew &&
      chosen === leftIndex() &&
      leftTech.selectedIndex === 0 &&
      leftBank[chosen].tech === mods[chosen].tech
    ) {
      leftTech.selectedIndex = mods[chosen].tech === 1 ? 1 : 2
      leftBank[chosen].tech = leftTech.selectedIndex - 1
    }
  }
  sync()
}
function fillLibrary() {
  for (let sel of [$('against'), $('rightFinish')]) {
    sel.querySelector('optgroup')?.remove()
    const group = document.createElement('optgroup')
    group.label = 'My finishes'
    for (let [key, row] of Object.entries(memory).reverse())
      group.append(new Option(row.name, 'saved-' + key))
    if (group.children.length) sel.append(group)
  }
}
function checkedDraft(d, i) {
  if (!d) return null
  if (!Number.isInteger(i) || !catalogue[i] || !d.finish) throw Error()
  let bank = structuredClone(catalogue)
  bank[i] = d.finish
  return {
    finish: checkedBank(bank)[i],
    name: String(d.name).slice(0, 60),
    id: typeof d.id === 'string' ? d.id : '',
  }
}
function fromLibrary(side, value) {
  if (value === 'working') return
  let i = Number(value),
    draft = null
  if (value.startsWith('saved-')) {
    const id = value.slice(6),
      { name, config } = memory[id]
    i = config.comparison && config.editLeft ? config.ref : config.chosen
    try {
      draft = checkedDraft({ name, id, finish: savedFinish(config) }, i)
    } catch {
      notify('Could not load this finish.')
      sync()
      return
    }
  }
  changeKind(catalogue[i].kind)
  drafts[side] = draft
  if (side === 0) {
    refIndex = i
    if (!draft) seedLeft(i)
    loadLeftTech()
  } else chosen = i
  sync()
}
$('against').onchange = (e) => fromLibrary(0, e.target.value)
$('rightFinish').onchange = (e) => fromLibrary(1, e.target.value)
for (let [i, b] of [...$('views').children].entries()) b.onclick = () => setView(i)
let cv = $('canvas')
cv.onpointerdown = (e) => {
  cv.setPointerCapture(e.pointerId)
  pressed = true
  pan = e.shiftKey || e.button === 2
  prev = [e.clientX, e.clientY]
}
cv.oncontextmenu = (e) => e.preventDefault()
cv.onpointermove = (e) => {
  if (!pressed) return
  let dx = e.clientX - prev[0],
    dy = e.clientY - prev[1]
  prev = [e.clientX, e.clientY]
  if (pan) {
    view.x = clamp(view.x - (dx * 0.72 * view.r) / cv.clientHeight, -2.35, 2.52)
    view.y = clamp(view.y + (dy * 0.72 * view.r) / cv.clientHeight, 0.12, 2.98)
  } else {
    view.yaw = clamp(view.yaw - dx * 0.005, -1.12, 1.12)
    view.pitch =
      current().kind === 'floor'
        ? clamp(view.pitch + dy * 0.004, 0.11, 1.55)
        : clamp(view.pitch + dy * 0.004, -0.34, 0.48)
  }
  invalidate()
}
cv.onpointerup = cv.onlostpointercapture = cv.onpointercancel = () => (pressed = false)
cv.onwheel = (e) => {
  e.preventDefault()
  view.r = clamp(view.r * Math.exp(e.deltaY * 0.001), 0.25, 6.3)
  invalidate()
}
$('split').onpointerdown = (e) => e.currentTarget.setPointerCapture(e.pointerId)
$('split').onpointermove = (e) => {
  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
    split = clamp((e.clientX - cv.getBoundingClientRect().left) / cv.clientWidth, 0.13, 0.87)
    sync()
  }
}
$('split').onkeydown = (e) => {
  if (e.key.startsWith('Arrow')) {
    split = clamp(split + (e.key === 'ArrowLeft' ? -0.04 : 0.04), 0.13, 0.87)
    sync()
  }
}
window.onkeydown = (e) => {
  if ($('shelf').open || !$('building').hidden) return
  if (/^[1-8]$/.test(e.key) && !e.metaKey && !e.ctrlKey) {
    const i = familyIndices(current().kind)[+e.key - 1]
    if (i !== undefined) chooseFinish(i)
  }
}
function download(blob, n) {
  let link = document.createElement('a')
  link.download = n
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 3000)
}
$('download').onclick = () => {
  render()
  cv.toBlob((blob) => download(blob, current().name + '.png'))
}
const descriptions = [
  'No normal map or displacement. Use this as a colour baseline.',
  'Scanned colour, normals and roughness on the curved wall.',
  'PBR plus real mesh displacement. Best for an interactive room.',
  'Displacement, close-range parallax and small shadows in the relief.',
  'Generated multiscale noise and plaster strokes. No scan patterns in the finish.',
  'Ray-marched distance field with scanned relief. Most sensitive to screen resolution.',
  'Synthetic Gaussian points sampled from the wall mesh. This is not a trained photo capture.',
]
const leftTech = $('leftTech')
leftTech.innerHTML = '<option>Finish default</option>' + $('tech').innerHTML
leftTech.onchange = () => {
  const i = leftIndex()
  sideMaterial(true).tech = leftTech.selectedIndex ? leftTech.selectedIndex - 1 : catalogue[i].tech
  sync()
}
const dbKey = 'akwaaba.earth.setups.2',
  prefsKey = dbKey + '.choice'
let memory = {},
  selectedKey = '',
  finalKey = '',
  prefs = {},
  noticeTimer
try {
  memory = JSON.parse(localStorage.getItem(dbKey)) || {}
  prefs = JSON.parse(localStorage.getItem(prefsKey)) || {}
  finalKey = memory[prefs.final] ? prefs.final : ''
} catch {}
const status = (s) => ($('result').textContent = s)
function notify(s) {
  clearTimeout(noticeTimer)
  $('notice').textContent = s
  $('notice').hidden = false
  noticeTimer = setTimeout(() => ($('notice').hidden = true), 3300)
}
function remember() {
  try {
    localStorage.setItem(prefsKey, JSON.stringify({ final: finalKey, lab: selectedKey }))
    return true
  } catch {
    return false
  }
}
function storeDB() {
  try {
    localStorage.setItem(dbKey, JSON.stringify(memory))
    return remember()
  } catch {
    status('Browser storage unavailable. Export JSON for a permanent copy.')
    return false
  }
}
function snapshot() {
  return {
    family,
    chosen,
    drafts: structuredClone(drafts),
    leftBank: structuredClone(leftBank),
    editLeft,
    seeded: [...seeded],
    mods: structuredClone(mods),
    lighting: { ...lighting },
    view: { ...view },
    zoom,
    rig: $('light').selectedIndex,
    foliage: $('foliage').checked,
    comparison,
    split,
    ref: refIndex,
    left: leftTech.selectedIndex,
    detail: $('detail').selectedIndex,
  }
}
function saveEntry(preview) {
  let name = $('setName').value.trim() || current().name + ' · ' + new Date().toLocaleTimeString()
  let id = Date.now().toString(36)
  drafts[onLeft() ? 0 : 1] = { id, name, finish: structuredClone(current()) }
  memory[id] = { name, config: snapshot(), time: new Date().toISOString() }
  selectedKey = id
  if ($('pinNow').checked) finalKey = id
  let ok = storeDB()
  fillLibrary()
  sync()
  if (!ok) sendJSON(snapshot(), name)
  $('shelf').close()
  if (preview) showHouse()
  else
    notify(
      ok
        ? (finalKey === id ? 'Saved as house finish · ' : 'Saved · ') + name
        : 'Saved for this session. Keep the downloaded JSON.',
    )
}
function openRecord(id, preview = false) {
  try {
    restore(structuredClone(memory[id].config))
    selectedKey = id
    remember()
    $('shelf').close()
    if (preview) showHouse()
    else notify('Loaded · ' + memory[id].name)
  } catch {
    status('This setup could not be loaded.')
  }
}
function listSetups() {
  let list = $('list')
  list.replaceChildren()
  $('finalLabel').textContent = finalKey
    ? 'House finish · ' + memory[finalKey].name
    : 'No final house finish selected'
  for (let [id, entry] of Object.entries(memory).sort(
    (a, b) => Number(b[0] === finalKey) - Number(a[0] === finalKey) || b[0].localeCompare(a[0]),
  )) {
    let r = document.createElement('div')
    r.className = 'row'
    let title = document.createElement('span')
    title.textContent = entry.name
    title.title = entry.time
    let sub = document.createElement('small'),
      m = savedFinish(entry.config)
    sub.textContent =
      m.tag +
      ' · ' +
      ['Albedo', 'PBR', 'Displaced', 'Hybrid', 'Procedural', 'SDF', 'Splats'][m.tech] +
      ' · ' +
      m.angle +
      '°'
    title.append(sub)
    r.append(title)
    function action(text, fn, label) {
      let b = document.createElement('button')
      b.textContent = text
      b.onclick = fn
      b.title = label || text
      b.ariaLabel = b.title
      r.append(b)
    }
    action(
      id === finalKey ? '★' : '☆',
      () => {
        finalKey = id === finalKey ? '' : id
        if (!remember()) status('For this session only. Export JSON for a permanent copy.')
        listSetups()
      },
      id === finalKey ? 'Clear house finish' : 'Use as final house finish',
    )
    action('Load', () => openRecord(id))
    action('View', () => openRecord(id, true), 'View this finish in the house')
    action('↓', () => sendJSON(entry.config, entry.name), 'Export this setup')
    action(
      '×',
      () => {
        if (confirm('Remove ' + entry.name + ' from this browser?')) {
          if (id === finalKey) finalKey = ''
          if (selectedKey === id) selectedKey = ''
          delete memory[id]
          storeDB()
          fillLibrary()
          sync()
          listSetups()
        }
      },
      'Delete setup',
    )
    list.append(r)
  }
}
function sendJSON(m, title) {
  download(new Blob([JSON.stringify(m, null, 2)], { type: 'application/json' }), title + '.json')
}
$('store').onsubmit = (e) => {
  e.preventDefault()
  saveEntry(false)
}
$('saveSet').onclick = () => {
  status('')
  listSetups()
  $('pinNow').checked = false
  $('setName').value = current().name + ' ' + (Object.keys(memory).length + 1)
  $('transferInfo').textContent =
    (comparison ? (onLeft() ? 'The left finish' : 'The right finish') : 'The current finish') +
    ' previews under the house lighting.' +
    (current().tech >= 5 ? ' This lab method uses hybrid PBR in the house.' : '')
  $('shelf').showModal()
  $('setName').select()
}
$('saveFinish').onclick = () => $('saveSet').click()
$('applyNow').onclick = () => showHouse(false, true)
$('doneSet').onclick = () => $('shelf').close()
$('export').onclick = () => sendJSON(snapshot(), $('setName').value || 'Akwaaba')
$('import').onclick = () => $('file').click()
$('file').onchange = async (e) => {
  try {
    let m = JSON.parse(await e.target.files[0].text())
    restore(m)
    selectedKey = ''
    $('shelf').close()
    notify('Imported · Save to add this setup to your library')
  } catch {
    status('Choose a valid white earth setup.')
  }
  e.target.value = ''
}
$('viewHouse').onclick = () => saveEntry(true)
let host = document.querySelector('#building iframe'),
  ready = !!host,
  waitHouse,
  originalView = false
function postFinish() {
  let m = current()
  if (!ready) return
  if (originalView) {
    host.contentWindow.postMessage('earth.original', location.origin)
    return
  }
  if (m.kind) {
    host.contentWindow.postMessage({ kind: 'material.transfer', config: m }, location.origin)
    return
  }
  host.contentWindow.postMessage(
    {
      kind: 'earth.transfer',
      config: {
        mods: (onLeft() ? leftBank : mods).map((v, i) => (i === targetIndex() ? m : v)),
        chosen: targetIndex(),
      },
      maps: [...file.scans[m.map], file.scans[3][2]],
    },
    location.origin,
  )
}
function backToLab() {
  clearTimeout(waitHouse)
  history.replaceState(null, '', '/lab')
  document.title = 'Wall Lab · Akwaaba House'
  $('building').hidden = true
  host?.contentWindow.postMessage('earth.pause', location.origin)
  $('stage').inert = false
  document.querySelector('aside').inert = false
  $('release').hidden = !host
  window.focus()
  cv.focus()
  invalidate()
}
window.addEventListener('message', (e) => {
  if (!host || e.source !== host.contentWindow || e.origin !== location.origin) return
  if (e.data === 'earth.failed') window.failScene()
  if (e.data?.progress) $('openStatus').textContent = e.data.progress
  if (e.data === 'earth.ready') {
    ready = true
    if (!$('building').hidden) postFinish()
  }
  if (e.data === 'earth.lab') backToLab()
  if (e.data === 'earth.error') {
    clearTimeout(waitHouse)
    $('openStatus').textContent = 'Could not apply this wall. Return to the lab and reload the house.'
  }
  if (e.data === 'earth.applied') {
    clearTimeout(waitHouse)
    $('openStatus').hidden = true
    if ($('building').hidden) host.contentWindow.postMessage('earth.pause', location.origin)
    else host.focus()
  }
})
function showHouse(original = false, direct = false) {
  history.replaceState(null, '', '/' + window.suiteQuery)
  document.title = 'Akwaaba House'
  originalView = original
  if (benchmark) endTest('Test stopped for house preview.')
  $('openStatus').textContent = host ? 'Applying finish…' : 'Loading the house…'
  $('openStatus').hidden = false
  $('building').hidden = false
  $('stage').inert = true
  document.querySelector('aside').inert = true
  $('appliedName').textContent = original
    ? 'Original walls'
    : ((!direct && memory[selectedKey]?.name) || drafts[onLeft() ? 0 : 1]?.name || current().name) +
      (current().tech >= 5 ? ' · Hybrid PBR preview' : '')
  waitHouse = setTimeout(() => {
    $('openStatus').textContent = 'Still loading. Check the connection and allow WebGL 2.'
  }, 45000)
  if (!host) {
    host = document.createElement('iframe')
    host.src = '/Walkthrough.html' + window.suiteQuery
    host.title = 'Akwaaba walkthrough'
    host.allowFullscreen = true
    $('building').append(host)
  } else postFinish()
  host.focus()
}
$('backLab').onclick = backToLab
$('release').onclick = () => {
  host?.remove()
  host = null
  ready = false
  $('release').hidden = true
  status('Walkthrough closed. The next preview will start at the atrium.')
}
let gpu = renderer.getContext(),
  ext = gpu.getExtension('EXT_disjoint_timer_query_webgl2'),
  query = null,
  lastMeasure = 0,
  lastGPU = null
let runState = '',
  benchmark = false,
  beginTime = 0,
  historyFrames = [],
  gpuHistory = [],
  stamp = 0
let solo = null,
  queryEpoch = 0,
  epoch = 0,
  queryReady = false,
  summary = [],
  frameSerial = 0,
  scopeToken = '',
  oldResults = '',
  lastHUD = 0
const sceneState = () =>
  JSON.stringify([
    chosen,
    sideMaterial(false),
    comparison,
    comparison ? [leftIndex(), sideMaterial(true), split] : null,
    view,
    lighting,
    context.visible,
    $('foliage').checked,
    $('light').selectedIndex,
    cv.width,
    cv.height,
  ])
const gpuNotes = [
  ['Albedo', 'The colour layer on a smooth wall. Use it to judge paint.'],
  ['PBR', 'Changes how light falls across each tiny grain. The edge stays smooth.'],
  ['Displaced', 'Moves the wall surface up and down. Check the arch in Edge view.'],
  ['Hybrid', 'Adds depth cues and tiny shadows to a raised surface. Look sideways in Macro.'],
  ['Procedural', 'A formula draws grains and plaster marks. It can cost more to calculate each pixel.'],
  ['SDF', 'Uses a distance formula to find where each view ray meets the wall. Try the curved arch.'],
  ['Splats', 'Blends soft dots sampled from this 3D model. Fine detail can look softer up close.'],
]
$('perfList').innerHTML =
  gpuNotes.map(([name, text]) => '<p><strong>' + name + '</strong> · ' + text + '</p>').join('') +
  '<p>Measure at the same view and resolution. Lower GPU milliseconds means less drawing time.</p>'
renderer.info.autoReset = false
function measureStart() {
  renderer.info.reset()
  const token = sceneState() + '|' + solo
  if (scopeToken !== token) {
    scopeToken = token
    epoch++
    lastGPU = null
    if (!benchmark && oldResults && oldResults !== sceneState()) {
      $('pairResults').hidden = true
      $('score').textContent = ''
      oldResults = ''
    }
  }
  if (!ext || query || (benchmark && performance.now() - lastMeasure < 100)) return
  query = gpu.createQuery()
  queryEpoch = epoch
  queryReady = benchmark && performance.now() >= beginTime
  gpu.beginQuery(ext.TIME_ELAPSED_EXT, query)
  lastMeasure = performance.now()
  active = true
}
function measureEnd() {
  if (active) {
    gpu.endQuery(ext.TIME_ELAPSED_EXT)
    active = false
  }
}
function pollGpu() {
  if (query && gpu.getQueryParameter(query, gpu.QUERY_RESULT_AVAILABLE)) {
    if (queryEpoch === epoch && !gpu.getParameter(ext.GPU_DISJOINT_EXT)) {
      lastGPU = gpu.getQueryParameter(query, gpu.QUERY_RESULT) / 1e6
      if (queryReady && benchmark) gpuHistory.push(lastGPU)
    } else if (!benchmark) invalidate()
    gpu.deleteQuery(query)
    query = null
    if (!$('meter').hidden) stats()
  }
}
function stats(force = false) {
  if (benchmark && !force && performance.now() - lastHUD < 230) return
  lastHUD = performance.now()
  const data = renderer.info.render
  let est = 0,
    seen = new Set()
  for (let list of [...bank.values(), [...floorMaps, path, timber, palm, poreDetail]])
    for (let t of list) {
      if (t.image && !seen.has(t)) {
        seen.add(t)
        est += (t.image.width * t.image.height * 4 * 4) / 3
      }
    }
  const scope = solo
    ? (solo === 'left' ? 'Left alone' : 'Right alone') + ' · full canvas'
    : comparison
      ? 'Both sides · combined frame'
      : 'Full canvas · ' + sideName(false)
  $('scope').textContent = scope
  let attrs = [
    ['Canvas', cv.width + ' × ' + cv.height],
    ['GPU draw time', lastGPU != null ? lastGPU.toFixed(2) + ' ms' : ext ? 'Measuring…' : 'Unavailable'],
    ['Draw calls', data.calls],
    ['Triangles', data.triangles.toLocaleString()],
    ['Points', data.points.toLocaleString()],
    ['All loaded maps ≈', Math.round(est / 1048576) + ' MiB'],
    [
      'Web assets loaded',
      Math.round(
        performance.getEntriesByType('resource').reduce((sum, e) => sum + e.encodedBodySize, 0) /
          1048576,
      ) + ' MiB · lab',
    ],
  ]
  $('stats').innerHTML = attrs
    .map(([k, v]) => '<div class="row"><span>' + k + '</span><span>' + v + '</span></div>')
    .join('')
  $('cost').textContent =
    (comparison ? 'Left · ' + sideName(true) + '\nRight · ' + sideName(false) + '\n' : '') +
    (solo
      ? 'Each side runs for five seconds at full size.'
      : comparison
        ? 'Live totals include both passes.'
        : gpuNotes[sideMaterial(false).tech][1]) +
    ' Map memory includes cached lab textures only.'
}
$('speed').onclick = () => {
  $('meter').hidden = !$('meter').hidden
  stats(true)
  if (!$('meter').hidden) invalidate()
}
$('dismiss').onclick = () => {
  if (benchmark) endTest('Measurement stopped.')
  $('meter').hidden = true
}
function resetRun() {
  epoch++
  lastGPU = null
  stamp = 0
  historyFrames = []
  gpuHistory = []
  beginTime = performance.now() + 800
  $('split').hidden = solo !== null || !comparison
  stats(true)
}
function startRun(pair) {
  if (benchmark) {
    endTest('Measurement stopped.')
    return
  }
  summary = []
  benchmark = true
  solo = pair ? 'left' : null
  runState = sceneState()
  $('pairResults').hidden = true
  $('score').textContent = 'Keep the view and settings still.'
  $('runPair').disabled = true
  resetRun()
}
function endTest(message) {
  epoch++
  benchmark = false
  solo = null
  lastGPU = null
  $('score').textContent = message
  $('runPair').disabled = false
  $('runTest').textContent = comparison ? 'Measure split · 5 s' : 'Measure again'
  $('split').hidden = !comparison
  oldResults = sceneState()
  invalidate()
}
$('runTest').onclick = () => startRun(false)
$('runPair').onclick = () => startRun(true)
function captureFrame() {
  let now = performance.now()
  if (sceneState() !== runState || document.hidden) {
    endTest('View or settings changed. Measure again.')
    return
  }
  $('runTest').textContent =
    'Stop · ' +
    (solo ? solo + ' · ' : '') +
    (now < beginTime ? 'warming up' : Math.ceil(Math.max(0, 5000 - now + beginTime) / 1000) + ' s')
  if (now < beginTime) return
  if (stamp) historyFrames.push(now - stamp)
  stamp = now
  if (now - beginTime >= 5000 && historyFrames.length) {
    const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length
    let frame = avg(historyFrames),
      label = solo
        ? (solo === 'left' ? 'Left' : 'Right') + ' · ' + sideName(solo === 'left')
        : comparison
          ? 'Combined split'
          : sideName(false)
    let result =
      label +
      '\n' +
      (1000 / frame).toFixed(1) +
      ' FPS · ' +
      frame.toFixed(1) +
      ' ms/frame' +
      (gpuHistory.length ? ' · ' + avg(gpuHistory).toFixed(1) + ' ms GPU' : ' · GPU timer unavailable')
    summary.push(result)
    if (solo === 'left') {
      solo = 'right'
      resetRun()
      return
    }
    $('pairResults').textContent = summary.join('\n\n')
    $('pairResults').hidden = false
    endTest(solo ? 'Separate full-canvas results' : 'Five-second average')
  }
}

function restore(m) {
  if (m.family !== family || !catalogue[m.chosen] || !m.mods[m.chosen] || !rig[m.rig]) throw Error()
  const copy = checkedBank(m.mods),
    other = checkedBank(m.leftBank || m.mods)

  if (
    !Number.isInteger(m.chosen) ||
    ![0, 1, 2, 3].includes(m.zoom) ||
    ![0, 1, 2, 3].includes(m.rig) ||
    ![0, 1].includes(m.detail) ||
    !Number.isInteger(m.ref) ||
    !catalogue[m.ref] ||
    !Number.isFinite(m.split) ||
    !Number.isInteger(m.left) ||
    m.left < 0 ||
    m.left > 7
  )
    throw Error()
  if (
    !['exp', 'az', 'alt'].every((k) => Number.isFinite(m.lighting[k])) ||
    !['yaw', 'pitch', 'x', 'y', 'r'].every((k) => Number.isFinite(m.view[k]))
  )
    throw Error()
  if (
    !['az', 'alt', 'exp'].every((k) => m.lighting[k] >= +$(k).min && m.lighting[k] <= +$(k).max) ||
    m.view.r < 0.2 ||
    m.view.r > 60 ||
    Math.abs(m.view.x) > 10 ||
    Math.abs(m.view.y) > 10
  )
    throw Error()
  if (catalogue[m.chosen].kind !== catalogue[m.ref].kind) throw Error()
  historyByKind.clear()
  drafts = [checkedDraft(m.drafts?.[0], m.ref), checkedDraft(m.drafts?.[1], m.chosen)]
  leftBank = other
  editLeft = m.editLeft === true
  seeded = new Set(
    Array.isArray(m.seeded)
      ? m.seeded.filter((i) => Number.isInteger(i) && catalogue[i])
      : [0, 1, 2, 3, 4],
  )
  if (!m.leftBank && m.left) leftBank[m.ref].tech = m.left - 1
  if (m.comparison) seeded.add(m.ref)
  mods.splice(0, mods.length, ...copy)
  chosen = m.chosen
  $('light').selectedIndex = m.rig
  lighting = m.lighting
  $('foliage').checked = m.foliage
  comparison = !!m.comparison
  split = clamp(m.split, 0.13, 0.87)
  refIndex = m.ref
  setView(m.zoom)
  view = m.view
  relight()
  leftTech.selectedIndex = m.left || 0
  $('detail').selectedIndex = m.detail || 0
  resize()
  sync()
}
// A stationary sun sees the same occluders when only the camera, paint or normal strength changes.
let shadowKey = ''
function drawView(i, m = mods[i], tech = m.tech) {
  studio(m, m === sideMaterial(true) ? 0 : 1)
  if (m.kind) {
    wall.visible = points.visible = proxy.visible = false
    const key = [m.kind, lighting.az, lighting.alt, context.visible].join('|')
    renderer.shadowMap.needsUpdate = shadowKey !== key
    renderer.render(scene, camera)
    shadowKey = key
    return
  }
  paint(i, tech, m)

  const attributes =
    tech === 5
      ? 'field'
      : tech < 2 || tech === 6
        ? 'base'
        : [
            i,
            tech === 4,
            m.relief,
            m.scale,
            m.scaleX,
            m.scaleY,
            m.repeatX,
            m.repeatY,
            m.angle,
            m.offsetX,
            m.offsetY,
            +!!bank.get(m.map)?.[2].image,
          ].join('|')
  let key = [lighting.az, lighting.alt, context.visible, attributes].join('|')
  renderer.shadowMap.needsUpdate = shadowKey !== key
  renderer.render(scene, camera)
  shadowKey = key
}
function render() {
  measureStart()
  frameCamera()
  let w = cv.clientWidth,
    h = cv.clientHeight,
    middle = Math.round(w * split)
  let both = comparison && solo === null
  renderer.setScissorTest(both)
  if (both) {
    renderer.setScissor(0, 0, middle, h)
    drawView(leftIndex(), sideMaterial(true))
    renderer.setScissor(middle, 0, w - middle, h)
  }
  if (solo === 'left') drawView(leftIndex(), sideMaterial(true))
  else drawView(chosen, sideMaterial(false))
  renderer.setScissorTest(false)
  dirty = false
  measureEnd()
  if (!$('meter').hidden) stats()
}
function loop() {
  pollGpu()
  if ((dirty || benchmark) && $('building').hidden) {
    render()
    frames++
    if (benchmark) captureFrame()
  }
  let now = performance.now()
  if (now - then > 800) {
    $('fps').value = frames > 6 ? Math.round((1000 * frames) / (now - then)) + ' FPS' : ''
    frames = 0
    then = now
  }
  requestAnimationFrame(loop)
}
window.onresize = resize
new ResizeObserver(resize).observe(stage)
fillLibrary()
$('light').onchange()
resize()
setView(0)
paint(chosen)
let bootKey = window.houseFirst ? finalKey : prefs.lab
if (bootKey && memory[bootKey])
  try {
    restore(structuredClone(memory[bootKey].config))
    selectedKey = bootKey
  } catch {}
if (window.houseFirst) showHouse(!selectedKey)
T.DefaultLoadingManager.onLoad = () => {
  $('loading').hidden = true
  invalidate()
}
requestAnimationFrame(loop)
