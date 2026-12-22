import { Box3, BufferGeometry, Frustum, Matrix4, Plane, Vector3 } from 'three'

// A convex volume behind a solid piece of plaster. An object is only hidden if
// its entire world box lies behind the wall AND inside all four sight planes.
export class WallOccluder {
  constructor(a, b, height) {
    this.vertices = [a, b, b.clone().setY(height), a.clone().setY(height)]
    this.bounds = new Box3().setFromPoints(this.vertices)
    this.planes = Array.from({ length: 5 }, () => new Plane())
    this.face = new Plane().setFromCoplanarPoints(a, b, this.vertices[2])
  }

  update(eye, view) {
    if (!view.intersectsBox(this.bounds)) return false
    const distance = this.face.distanceToPoint(eye)
    if (Math.abs(distance) < 0.12) return false
    this.planes[0].copy(this.face)
    if (distance > 0) this.planes[0].negate()
    for (let i = 0; i < 4; i++) {
      const plane = this.planes[i + 1]
      plane.setFromCoplanarPoints(eye, this.vertices[i], this.vertices[(i + 1) % 4])
      if (plane.distanceToPoint(this.vertices[(i + 2) % 4]) < 0) plane.negate()
    }
    return true
  }

  hides({ min, max }) {
    for (const { normal: n, constant } of this.planes) {
      const distance =
        constant +
        n.x * (n.x < 0 ? max.x : min.x) +
        n.y * (n.y < 0 ? max.y : min.y) +
        n.z * (n.z < 0 ? max.z : min.z)
      if (distance < 0.003) return false
    }
    return true
  }
}

// Reuse the original vertex attributes, including UVs, normals and displacement
// masks. Store only a second, coarser triangle list for each distance band.
function gridIndices(g, stride, rounded) {
  const { widthSegments: w, heightSegments: h, depthSegments: d } = g.parameters
  const isBox = g.type === 'BoxGeometry'
  const grid = isBox
    ? [
        [d, h],
        [d, h],
        [w, d],
        [w, d],
        [w, h],
        [w, h],
      ]
    : [[w, h]]
  let offset = 0
  const ids = []
  for (let i = 0; i < grid.length; i++) {
    const [cols, rows] = grid[i]
    if (!rounded || i >= 2) {
      // The closely spaced rows at a partition sill and the curved ends
      // of the atrium must survive at every detail level.
      const stepY = isBox && d > w && i < 2 ? 1 : stride
      const stepX = rounded || (isBox && i >= 2 && w < 40) ? 1 : stride
      for (let y = 0; y < rows; y += stepY) {
        const dy = Math.min(stepY, rows - y) * (cols + 1)
        for (let x = 0; x < cols; x += stepX) {
          const a = offset + y * (cols + 1) + x
          const dx = Math.min(stepX, cols - x)
          ids.push(a, a + dy, a + dx, a + dy, a + dy + dx, a + dx)
        }
      }
    }
    offset += (cols + 1) * (rows + 1)
  }
  if (offset !== g.attributes.position.count || ids.length >= g.index.count) return g
  const result = new BufferGeometry()
  for (const [key, attr] of Object.entries(g.attributes)) result.setAttribute(key, attr)
  result.setIndex(ids)
  return result
}

export function createViewDetail(scene, blockers, arch, makeArch) {
  const frustum = new Frustum(),
    matrix = new Matrix4(),
    bounds = new Box3()
  const variants = new WeakMap(),
    levels = new WeakMap()
  const hidden = [],
    swapped = [],
    originals = [],
    active = []
  const stats = { skipped: 0, reduced: 0, near: 0, outside: 0 }
  const expanded = (o) => (o.geometry.attributes.rim ? 0.1 : 0.002)
  let eye, focus
  function inspect(o) {
    if (
      !o.isMesh ||
      !o.frustumCulled ||
      o.isSkinnedMesh ||
      o.isInstancedMesh ||
      o.isReflector ||
      o.children.length
    )
      return
    const g = o.geometry
    if (!g.boundingBox) g.computeBoundingBox()
    bounds.copy(g.boundingBox).applyMatrix4(o.matrixWorld).expandByScalar(expanded(o))
    // A world box is tighter than the default sphere for long, narrow parts.
    if (!frustum.intersectsBox(bounds)) {
      o.visible = false
      hidden.push(o)
      stats.outside++
      return
    }
    for (const wall of active) {
      if (wall.hides(bounds)) {
        o.visible = false
        hidden.push(o)
        return
      }
    }
    const grid =
      g.index?.count >= 3000 &&
      (g.type === 'SphereGeometry' ||
        (g.type === 'PlaneGeometry' && !o.userData.junction) ||
        (g.type === 'BoxGeometry' && (g.groups.length === 6 || o.userData.roundedReturn)))
    if (!grid && g !== arch) return
    const distance = bounds.distanceToPoint(eye) / focus
    const last = levels.get(o) || 0
    // Hysteresis keeps the two levels stable when walking along a threshold.
    const level = distance > (last === 2 ? 12 : 14) ? 2 : distance > (last ? 5.5 : 6.5) ? 1 : 0
    levels.set(o, level)
    if (!level) return
    let set = variants.get(g)
    if (!set) variants.set(g, (set = []))
    const coarse = (set[level] ??=
      g === arch
        ? makeArch(level)
        : gridIndices(g, level === 2 && g.type !== 'SphereGeometry' ? 4 : 2, o.userData.roundedReturn))
    if (coarse === g) return
    originals.push(g)
    swapped.push(o)
    o.geometry = coarse
  }
  return {
    stats,
    prepare(camera) {
      eye = camera.position
      // Zooming in extends the full-detail radius. Use distance to the closest
      // point on the mesh, so a long wall remains detailed when approached.
      focus = Math.max(1, camera.projectionMatrix.elements[5] / 1.38)
      stats.near = 5.5 * focus
      frustum.setFromProjectionMatrix(
        matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      )
      active.length = 0
      for (const wall of blockers) if (wall.update(eye, frustum)) active.push(wall)
      stats.outside = 0
      scene.traverseVisible(inspect)
      stats.skipped = hidden.length - stats.outside
      stats.reduced = swapped.length
    },
    restore() {
      for (const object of hidden) object.visible = true
      for (let i = 0; i < swapped.length; i++) swapped[i].geometry = originals[i]
      hidden.length = swapped.length = originals.length = 0
    },
  }
}
