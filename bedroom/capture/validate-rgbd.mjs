import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const require = createRequire(resolve('package.json'))
const { EXRLoader } = await import(pathToFileURL(require.resolve('three/addons/loaders/EXRLoader.js')))
const { FloatType, Vector3, Quaternion } = require('three')
const folder = process.argv[2] || 'capture'
const fileBytes = (file) => readFileSync(resolve(folder, file))
const { frames } = JSON.parse(fileBytes('frames.json'))
assert.equal(frames.length, 28)
const grid = frames.map(({ imageFile, depthFile, camera }) => {
  const photo = fileBytes(imageFile),
    bytes = fileBytes(depthFile)
  assert.equal(photo.readUInt16BE(0), 0xffd8)
  const sof = photo.indexOf(Buffer.from([255, 192]))
  assert.ok(sof > 0)
  assert.equal(photo.readUInt16BE(sof + 5), 720)
  assert.equal(photo.readUInt16BE(sof + 7), 1280)
  const exr = new EXRLoader()
    .setDataType(FloatType)
    .parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length))
  assert.equal(exr.width, 1280)
  assert.equal(exr.height, 720)
  const { intrinsics: k, extrinsics: e } = camera
  assert.equal(e.coordinateSystem, 'rub')
  const q = new Quaternion(...e.quaternion)
  assert.ok(Math.abs(q.length() - 1) < 1e-5)
  const stride = exr.data.length / 1280 / 720
  const read = (x, y) => exr.data[((719 - y) * 1280 + x) * stride]
  let valid = 0
  for (let y = 0; y < 720; y += 12) for (let x = 0; x < 1280; x += 12) if (read(x, y) > 0) valid++
  assert.ok(valid > 3200)
  return { q, k, p: new Vector3(...e.position), read }
})
const p = new Vector3()
let candidates = 0,
  match = 0
for (let i = 0; i < grid.length; i++) {
  const a = grid[i],
    b = grid[i < 16 ? ((i + 1) % 8) + (i >= 8 ? 8 : 0) : [0, 12, 0, 5, 4, 5, 0, 0, 6, 3, 6, 2][i - 16]]
  const inverse = b.q.clone().invert()
  for (let y = 6; y < 720; y += 12)
    for (let x = 6; x < 1280; x += 12) {
      const z = a.read(x, y)
      if (!Number.isFinite(z)) continue
      p.set(((x + 0.5 - a.k.cx) * z) / a.k.fx, ((a.k.cy - y - 0.5) * z) / a.k.fy, -z)
      p.applyQuaternion(a.q).add(a.p).sub(b.p).applyQuaternion(inverse)
      const X = Math.floor(b.k.cx - (b.k.fx * p.x) / p.z),
        Y = Math.floor(b.k.cy + (b.k.fy * p.y) / p.z)
      if (p.z >= 0 || X < 0 || Y < 0 || X > 1279 || Y > 719) continue
      const d = b.read(X, Y)
      if (!Number.isFinite(d) || d < -p.z - 0.045) continue
      candidates++
      if (Math.abs(d + p.z) < 0.045) match++
    }
}
console.log(
  frames.length,
  'JPEG / EXR pairs,',
  candidates,
  'overlapping depth samples,',
  ((100 * match) / candidates).toFixed(2) + '% within 45 mm after occlusion filtering',
)
assert.ok(candidates > 10000 && match / candidates > 0.9)
