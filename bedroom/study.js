import * as T from 'three'
import grid from './walk.json'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const $ = (id) => document.getElementById(id)
const canvas = $('view')
const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
const camera = new T.PerspectiveCamera(48, 1, 0.03, 32)
const surfaces = new T.Scene(),
  cloud = new T.Scene(),
  photo = new T.Scene()
const stillCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
stillCamera.position.z = 1
const W = 1672,
  H = 941,
  focal = 950,
  eye = 1.6
const clamp = T.MathUtils.clamp
const roundTrip = new T.Scene()
roundTrip.background = new T.Color('#c6d4dc')
let entirePromise,
  entireReady = false,
  dressing = false
const metres = 2.15
const walk = { x: -3.982 * metres, z: 0.198 * metres, yaw: Math.PI + 0.401, pitch: 0.061, zoom: 60 }
function place(closet = false) {
  dressing = closet
  Object.assign(
    walk,
    closet
      ? { x: -3.801 * metres, z: -1.069 * metres, yaw: -0.526, pitch: 0.102, zoom: 61 }
      : { x: -3.982 * metres, z: 0.198 * metres, yaw: Math.PI + 0.401, pitch: 0.061, zoom: 60 },
  )
  dirty = true
}
function possible(x, z) {
  const col = Math.round((x / metres + 5.16) * 50),
    row = Math.round((z / metres + 3.4) * 50)
  return grid[row]?.[col] === '1'
}
function travel(across, ahead) {
  const cs = Math.cos(walk.yaw),
    sn = Math.sin(walk.yaw)
  const n = Math.max(1, Math.ceil(Math.hypot(across, ahead) / 0.028))
  for (let j = 0; j < n; j++) {
    const X = walk.x + (across * cs - ahead * sn) / n
    const Z = walk.z - (across * sn + ahead * cs) / n
    if (possible(X, walk.z)) walk.x = X
    if (possible(walk.x, Z)) walk.z = Z
  }
  dirty = true
}
const descriptions = {
  walk: '28 views · 1.61M synthetic splats',
  reference: 'Source image · Fixed camera',
  mesh: 'Two textured surfaces · Estimated depth',
  splats: '873,980 synthetic splats · Spark',
  depth: 'Light is near · Dark is far',
}
const depth = new T.ShaderMaterial({
  side: T.DoubleSide,
  vertexShader: `
    varying float d;
    void main() {
      vec4 p = modelViewMatrix * vec4(position,1.);
      d = -p.z;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    varying float d;
    void main() {
      float t = smoothstep(2.,9.1,d);
      vec3 c = mix(vec3(1.,.88,.57),vec3(.33,.085,.02),min(1.,2.*t));
      gl_FragColor=vec4(mix(c,vec3(.008,.016,.021),smoothstep(.5,1.,t)),1.);
      #include <colorspace_fragment>
    }`,
})
let mode = 'mesh',
  bed,
  flat,
  roomReady = false,
  sparkReady = false,
  sparkPromise,
  dirty = true
const target = { x: 0, y: 0, z: 0, yaw: 0 },
  pose = { ...target }
let glide = false,
  phase = 0,
  pointer = null,
  last = 0
const held = new Set()

function resize() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8, 2300 / Math.max(w, h)))
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  if (flat) flat.scale.set(Math.min(1, W / H / camera.aspect), Math.min(1, (camera.aspect * H) / W), 1)
  dirty = true
}

async function data(name) {
  // A portable build may embed the same assets as the hosted page.
  const url = window.bedroomFiles?.[name] || '/bedroom/' + name
  const response = await fetch(url)
  if (!response.ok) throw Error('Could not read ' + name)
  return response.arrayBuffer()
}

async function loadRoom() {
  const gltf = await new GLTFLoader().parseAsync(await data('west.glb'), '')
  bed = gltf.scene.getObjectByName('west')
  surfaces.add(gltf.scene)
  gltf.scene.traverse((o) => {
    if (o.isMesh) o.material.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  })
  const plane = new T.PlaneGeometry(2, 2)
  const uv = plane.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i))
  flat = new T.Mesh(plane, new T.MeshBasicMaterial({ map: bed.material.map }))
  photo.add(flat)
  roomReady = true
  resize()
  controls()
}

async function loadCloud(whole = false) {
  const [{ SplatMesh, SplatFileType, SparkRenderer }, bytes] = await Promise.all([
    import('@sparkjsdev/spark'),
    data(whole ? 'west-room.spz' : '0-world-full_res.spz'),
  ])
  const spark = new SparkRenderer({
    renderer,
    enableLod: false,
    encodeLinear: false,
    onDirty: () => {
      dirty = true
    },
  })
  const points = new SplatMesh({
    fileBytes: new Uint8Array(bytes),
    fileType: SplatFileType.SPZ,
    raycastable: false,
    enableLod: false,
  })
  await points.initialized
  if (whole) {
    roundTrip.add(spark, points)
    entireReady = true
  } else {
    cloud.add(spark, points)
    sparkReady = true
  }
  controls()
  dirty = true
}

function setGlide(enabled) {
  glide = enabled
  phase = Math.asin(clamp(pose.x / 0.36, -1, 1))
  $('tour').textContent = glide ? 'Pause' : mode === 'walk' ? 'Turn' : 'Glide'
  $('tour').setAttribute('aria-pressed', String(glide))
}

function controls() {
  const locked = mode === 'reference'
  const walking = mode === 'walk'
  $('source').textContent = walking ? 'Room capture' : 'Single-view study'
  const pending = walking ? !entireReady : mode === 'splats' ? !sparkReady : !roomReady
  for (const b of document.querySelectorAll('[data-mode]')) {
    b.setAttribute('aria-pressed', String(b.dataset.mode === mode))
  }
  for (const b of document.querySelectorAll('.tray button')) b.disabled = locked
  $('bed').disabled = walking ? false : locked || mode === 'splats' || !roomReady
  $('bed').textContent = bed?.visible === false && !$('bed').disabled ? 'Bed off' : 'Bed on'
  if (walking) $('bed').textContent = dressing ? 'Bed view' : 'Dresser view'
  $('bed').setAttribute('aria-pressed', String($('bed').textContent === 'Bed on'))
  $('tour').textContent = glide ? 'Pause' : walking ? 'Turn' : 'Glide'
  $('description').textContent =
    mode === 'mesh' && !bed?.visible ? 'Room only · Estimated depth' : descriptions[mode]
  $('hint').textContent = walking
    ? matchMedia('(pointer:coarse)').matches
      ? 'Drag to look · Use arrows to step'
      : 'WASD to walk · Drag to look · Q / E to turn · Scroll to zoom'
    : locked
      ? 'Choose a 3D view to move around'
      : matchMedia('(pointer:coarse)').matches
        ? 'Drag sideways to move · Drag up to approach'
        : 'Drag to move  ·  Scroll to approach  ·  WASD  ·  Q / E to turn'
  $('status').textContent = walking
    ? 'Preparing the full room…'
    : mode === 'splats'
      ? 'Loading the point cloud…'
      : 'Preparing the West bedroom…'
  $('status').hidden = !pending
  canvas.style.cursor = locked ? 'default' : ''
  if (!pending) canvas.dataset.ready = mode
  else delete canvas.dataset.ready
  dirty = true
}

function select(next) {
  setGlide(false)
  mode = next
  canvas.classList.toggle('whole', mode === 'walk')
  resize()
  held.clear()
  if (mode === 'walk' && !entirePromise) {
    entirePromise = loadCloud(true).catch((error) => {
      entirePromise = null
      console.error(error)
      if (mode === 'walk') {
        select('mesh')
        $('description').textContent = 'Room cloud unavailable · Showing the single view'
      }
    })
  }
  if (mode === 'reference') setGlide(false)
  if (mode === 'splats' && bed) bed.visible = true
  if (mode === 'splats' && !sparkPromise) {
    sparkPromise = loadCloud().catch((error) => {
      sparkPromise = null
      console.error(error)
      if (mode === 'splats') {
        select('mesh')
        $('description').textContent = 'Splats unavailable · Showing the textured mesh'
      }
    })
  }
  controls()
}

function reset() {
  setGlide(false)
  held.clear()
  if (mode === 'walk') {
    place()
    controls()
    return
  }
  Object.keys(target).forEach((k) => (target[k] = 0))
  dirty = true
}
function nudge(dx = 0, dz = 0) {
  if (mode === 'walk') return travel(dx, dz)
  target.x = clamp(target.x + dx, -0.38, 0.38)
  target.z = clamp(target.z + dz, 0, 1.5)
}
function stop() {
  held.clear()
  pointer = null
  setGlide(false)
}
for (const [id, k] of [
  ['forward', 'w'],
  ['backward', 's'],
]) {
  const btn = $(id)
  btn.onpointerdown = (event) => {
    btn.setPointerCapture(event.pointerId)
    setGlide(false)
    held.add(k)
  }
  btn.onlostpointercapture = btn.onpointercancel = btn.onpointerup = () => held.delete(k)
  btn.onclick = (e) => {
    if (e.detail === 0) nudge(0, k === 'w' ? 0.19 : -0.19)
  }
}
for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => select(b.dataset.mode)
$('bed').onclick = () => {
  if (mode === 'walk') {
    stop()
    place(!dressing)
    controls()
    return
  }
  bed.visible = !bed.visible
  controls()
}
$('left').onclick = () => {
  setGlide(false)
  nudge(-0.17)
}
$('right').onclick = () => {
  setGlide(false)
  nudge(0.17)
}
$('reset').onclick = reset
$('tour').onclick = () => setGlide(!glide)
canvas.addEventListener('pointerdown', (e) => {
  if (mode === 'reference' || !e.isPrimary) return
  setGlide(false)
  canvas.focus({ preventScroll: true })
  canvas.setPointerCapture(e.pointerId)
  pointer = [e.clientX, e.clientY]
})
canvas.addEventListener('pointermove', (e) => {
  if (!pointer || !e.isPrimary || mode === 'reference') return
  if (mode === 'walk') {
    walk.yaw -= (e.clientX - pointer[0]) * 0.004
    walk.pitch = clamp(walk.pitch + (e.clientY - pointer[1]) * 0.004, -1.54, 1.54)
    dirty = true
  } else
    nudge(
      ((pointer[0] - e.clientX) * 1.45) / canvas.clientWidth,
      ((pointer[1] - e.clientY) * 2.6) / canvas.clientHeight,
    )
  pointer = [e.clientX, e.clientY]
})
canvas.addEventListener('lostpointercapture', () => (pointer = null))
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    if (mode === 'reference') return
    setGlide(false)
    if (mode === 'walk') {
      walk.zoom = clamp(walk.zoom + e.deltaY * 0.055, 34, 85)
      dirty = true
      return
    }
    nudge(0, -e.deltaY * (e.deltaMode === 1 ? 0.035 : 0.0018))
  },
  { passive: false },
)
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || mode === 'reference') return
  const k = e.key.toLowerCase()
  if (k === 'r') return reset()
  if (k === 'escape') return stop()
  if (['w', 'a', 's', 'd', 'q', 'e', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) {
    e.preventDefault()
    setGlide(false)
    held.add(k)
  }
})
addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()))
addEventListener('blur', stop)
document.addEventListener('visibilitychange', stop)
addEventListener('resize', resize)

function render(t) {
  requestAnimationFrame(render)
  const dt = Math.min(0.065, (t - last) * 0.001)
  last = t
  const hit = (k, alt) => Number(held.has(k) || held.has(alt))
  if (mode === 'walk') {
    if (held.size) {
      walk.yaw += (hit('q') - hit('e')) * dt * 1.52
      travel(
        (hit('d', 'arrowright') - hit('a', 'arrowleft')) * dt * 1.37,
        (hit('w', 'arrowup') - hit('s', 'arrowdown')) * dt * 1.37,
      )
    }
    if (glide) {
      walk.yaw += dt * 0.315
      dirty = true
    }
    if (!dirty || !entireReady) return
    dirty = false
    camera.fov = walk.zoom
    camera.updateProjectionMatrix()
    camera.position.set(walk.x, eye - 0.14, walk.z)
    camera.rotation.set(-walk.pitch, walk.yaw, 0, 'YXZ')
    renderer.render(roundTrip, camera)
    return
  }
  if (held.size) {
    nudge(
      (hit('d', 'arrowright') - hit('a', 'arrowleft')) * 0.43 * dt,
      (hit('w', 'arrowup') - hit('s', 'arrowdown')) * 0.92 * dt,
    )
    target.yaw = clamp(target.yaw + (hit('q') - hit('e')) * dt * 0.14, -0.1, 0.1)
  }
  if (glide) {
    phase += dt * 0.68
    target.x = 0.36 * Math.sin(phase)
    target.z = 0.44 + 0.36 * Math.sin(phase * 0.72)
    target.y = 0.06 * Math.cos(phase)
    target.yaw = 0
  }
  for (const k in pose) {
    if (Math.abs(target[k] - pose[k]) > 1e-5) {
      pose[k] = T.MathUtils.damp(pose[k], target[k], 11, dt)
      dirty = true
    }
  }
  if (!dirty || !roomReady || (mode === 'splats' && !sparkReady)) return
  dirty = false
  if (mode === 'reference') return renderer.render(photo, stillCamera)
  // Keep a small safe margin for a single camera capture. Pivot around the bedding.
  const halfView = Math.min(W / camera.aspect, H) / 2 / focal
  camera.fov =
    2 *
    T.MathUtils.radToDeg(
      Math.atan(halfView * (0.958 - 0.85 * Math.abs(pose.yaw) - 0.11 * Math.abs(pose.x))),
    )
  camera.updateProjectionMatrix()
  camera.position.set(pose.x, eye + pose.y, -pose.z)
  camera.lookAt(0, eye, -5.8)
  camera.rotateY(pose.yaw)
  surfaces.overrideMaterial = mode === 'depth' ? depth : null
  renderer.render(mode === 'splats' ? cloud : surfaces, camera)
}
resize()
select('walk')
requestAnimationFrame(render)
loadRoom().catch((error) => {
  console.error(error)
  $('status').textContent = 'Bedroom could not load. Reload the page to try again.'
  $('status').hidden = false
})
