import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, BoxGeometry, Mesh, PerspectiveCamera, Vector3, PlaneGeometry } from 'three'
import { createViewDetail, WallOccluder } from '../src/view-detail.js'

function setup() {
  const scene = new Scene()
  const camera = new PerspectiveCamera(80, 1, 0.025, 130)
  camera.position.y = 1.55
  const wall = new WallOccluder(new Vector3(-1, 0, -2), new Vector3(1, 0, -2), 3)
  const detail = createViewDetail(scene, [wall])
  const apply = () => {
    scene.updateMatrixWorld()
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    detail.prepare(camera)
  }
  function add(x, y, z, geometry = new BoxGeometry(0.5, 0.5, 0.5)) {
    const mesh = new Mesh(geometry)
    mesh.position.set(x, y, z)
    scene.add(mesh)
    return mesh
  }
  return { camera, detail, apply, add }
}

test('only complete occlusion hides objects, and restoration preserves user visibility', () => {
  const { detail, apply, add } = setup()
  const behind = add(0, 1.55, -4)
  const above = add(0, 4.4, -4)
  const beside = add(1.95, 1.55, -4)
  const front = add(0, 1.55, -1)
  const offscreen = add(0, 1.55, 2)
  const disabled = add(0, 1.55, -4)
  disabled.visible = false
  apply()
  assert.equal(behind.visible, false)
  assert.equal(offscreen.visible, false)
  assert.ok(above.visible && beside.visible && front.visible)
  assert.equal(detail.stats.skipped, 1)
  assert.equal(detail.stats.outside, 1)
  detail.restore()
  assert.ok(behind.visible && offscreen.visible)
  assert.equal(disabled.visible, false)
})

test('moving to the other side of a wall swaps what is hidden', () => {
  const { camera, detail, apply, add } = setup()
  const east = add(0, 1, -1)
  const west = add(0, 1, -3)
  apply()
  assert.ok(east.visible && !west.visible)
  detail.restore()
  camera.position.z = -4
  camera.rotation.y = Math.PI
  apply()
  assert.ok(!east.visible && west.visible)
  detail.restore()
})

test('nearby and zoomed-in surfaces keep full detail and retain edits', () => {
  const { camera, detail, apply, add } = setup()
  camera.position.x = 6
  const full = new PlaneGeometry(1, 1, 67, 39)
  const wall = add(6, 1.5, -4, full)
  apply()
  assert.equal(wall.geometry, full)
  detail.restore()
  wall.position.z = -9
  apply()
  const medium = wall.geometry
  assert.ok(medium.index.count < full.index.count)
  assert.equal(medium.attributes.position, full.attributes.position)
  assert.equal(medium.attributes.uv, full.attributes.uv)
  detail.restore()
  assert.equal(wall.geometry, full)
  camera.fov = 35
  apply()
  assert.equal(wall.geometry, full)
  detail.restore()
  camera.fov = 80
  wall.position.z = -19
  apply()
  assert.ok(wall.geometry.index.count < medium.index.count)
  assert.ok(Math.max(...wall.geometry.index.array) < full.attributes.position.count)
  detail.restore()
  assert.equal(wall.geometry, full)
})

test('small camera movement near a threshold does not alternate detail', () => {
  const { camera, detail, apply, add } = setup()
  camera.position.x = 6
  const full = new BoxGeometry(1, 1, 1, 53, 63, 1)
  const wall = add(6, 1.5, -7.2, full)
  apply()
  const lower = wall.geometry
  assert.notEqual(lower, full)
  detail.restore()
  wall.position.z = -6.8
  apply()
  assert.equal(wall.geometry, lower)
  detail.restore()
  wall.position.z = -5.6
  apply()
  assert.equal(wall.geometry, full)
  detail.restore()
})
