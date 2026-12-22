import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { makeFinish, sampleMaps } from './finishes.js'
import assets from './house-assets.json'

const urls = assets.pics.slice(8, 20).concat(assets.pics.slice(32, 53))
export function preview(tile, m) {
  const bg = tile.style
  bg.backgroundColor = m.paint
  bg.backgroundBlendMode = 'multiply'
  bg.filter = 'none'
  if (typeof m.source === 'number') bg.backgroundImage = 'url(' + urls[m.source * 3] + ')'
  else if (m.source === 'clear')
    bg.backgroundImage = 'linear-gradient(125deg,#50676566,white 58%,#7a929dcc 60%,white)'
  else if (m.source === 'flutes')
    bg.backgroundImage = 'repeating-linear-gradient(90deg,#40484988,white 3px,white 4px)'
  else {
    const map = sampleMaps(m.source)[0].image
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 70
    const ctx = canvas.getContext('2d')
    ctx.putImageData(new ImageData(new Uint8ClampedArray(map.data), map.width, map.height), 0, 0)
    bg.backgroundImage = 'url(' + canvas.toDataURL() + ')'
  }
}

export function makeStudio(scene, bank, load, garden, bronze, wood, lime) {
  const sets = {},
    slots = [],
    neutral = new T.MeshStandardMaterial({ color: 0xf1dfc5, roughness: 0.86 })
  let env
  function build(kind) {
    const group = new T.Group(),
      parts = []
    scene.add(group)
    function add(geometry, x, y, z, mat) {
      const mesh = new T.Mesh(geometry, mat || neutral)
      mesh.position.set(x, y, z)
      mesh.castShadow = kind !== 'glass' || !!mat
      mesh.receiveShadow = true
      group.add(mesh)
      if (!mat) {
        parts.push(mesh)
        const { uv, position } = geometry.attributes
        if (geometry.type === 'CylinderGeometry') {
          const { radiusTop, height } = geometry.parameters
          for (let i = 0; i < uv.count; i++)
            uv.setXY(i, uv.getX(i) * radiusTop * 6.28, uv.getY(i) * height)
        } else if (geometry.parameters.width) {
          const { width, height } = geometry.parameters
          for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width, uv.getY(i) * height)
        } else {
          geometry.computeBoundingBox()
          const size = geometry.boundingBox.getSize(new T.Vector3())
          for (let i = 0; i < position.count; i++) uv.setXY(i, uv.getX(i) * size.x, uv.getY(i) * size.y)
        }
      }
      return mesh
    }
    function panel(x, y, z, w, h, d, r, mat) {
      return add(new RoundedBoxGeometry(w, h, d, 5, r), x, y, z, mat)
    }
    if (kind === 'floor') {
      for (const x of [-1.67, 1.67]) {
        panel(x, 0.223, -1.48, 0.54, 0.436, 0.54, 0.129, wood)
        panel(x, 0.481, -1.48, 0.62, 0.117, 0.62, 0.053, lime)
      }
      const plane = add(new T.PlaneGeometry(14, 14), 0, 0.004, 0)
      plane.rotation.x = -Math.PI / 2
      panel(0, 0.075, -2, 6, 0.15, 0.11, 0.01, wood)
      panel(0, 1.58, -2.14, 6, 3.16, 0.2, 0.015, neutral)
    }
    if (kind === 'wood') {
      panel(-0.38, 1.445, 0.115, 2.84, 2.89, 0.13, 0.023)
      for (let i = 0; i < 13; i++) panel(1.098 + 0.083 * i, 1.445, 0.077, 0.069, 2.89, 0.207, 0.03)
      panel(-0.38, 0.77, 0.372, 2.8, 0.215, 0.42, 0.054)
      panel(-0.38, 0.776, 0.584, 2.6, 0.008, 0.009, 0.003, bronze)
      for (let x of [-1.817, 2.156]) panel(x, 1.445, 0.073, 0.022, 2.89, 0.211, 0.01, bronze)
    }
    if (kind === 'glass') {
      panel(0, 1.43, 0.154, 3.49, 2.86, 0.05, 0.009)
      for (let x of [-1.755, 1.755]) panel(x, 1.43, 0.14, 0.029, 2.86, 0.101, 0.01, bronze)
      for (let y of [0.021, 2.856]) panel(0, y, 0.14, 3.55, 0.042, 0.096, 0.009, bronze)
      for (let j = 0; j < 13; j++)
        panel(-1.63 + j * 0.27, 1.146, -1.19, 0.049, 2.292, 0.131, 0.016, wood)
      panel(0, 0.51, -0.93, 3.85, 0.91, 0.34, 0.092, lime)
    }
    if (kind === 'bamboo') {
      panel(-0.551, 1.435, 0.116, 2.481, 2.87, 0.126, 0.033)
      for (let i = 0; i < 12; i++) {
        const x = 0.759 + 0.126 * i
        add(new T.CylinderGeometry(0.061, 0.061, 2.87, 48), x, 1.435, 0.119)
        for (let j = 0; j < 5; j++)
          add(
            new T.CylinderGeometry(0.064, 0.066, 0.021, 48),
            x,
            0.127 + 0.49 * j + 0.46 * ((i * 0.63) % 1),
            0.119,
          )
      }
      for (let y of [0.062, 2.81]) panel(0.17, y, 0.134, 4.01, 0.124, 0.156, 0.024, wood)
    }
    if (kind === 'furniture') {
      panel(0, 0.22, -0.046, 2.21, 0.44, 0.83, 0.085, wood)
      panel(0, 0.553, -0.041, 2.26, 0.29, 0.948, 0.135)
      for (let d of [-1, 1]) panel(d * 1.071, 0.782, -0.036, 0.23, 0.61, 0.941, 0.105)
      const pad = panel(0, 1.097, -0.028, 1.897, 0.972, 0.324, 0.16)
      const p = pad.geometry.attributes.position
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i),
          y = p.getY(i)
        const loft = Math.max(0, 1 - (x / 0.95) ** 2) * Math.max(0, 1 - (y / 0.49) ** 2)
        p.setZ(i, p.getZ(i) + Math.sign(p.getZ(i)) * loft * 0.057)
      }
      pad.geometry.computeVertexNormals()
      pad.rotation.x = -0.09
      panel(0, 1.4, -0.675, 6.2, 2.8, 0.25, 0.09, neutral)
    }
    return { parts, group }
  }
  function scan(index) {
    return urls.slice(index * 3, index * 3 + 3).map((url, j) => load(url, !j))
  }
  return (m, side) => {
    for (const set of Object.values(sets)) set.group.visible = false
    if (!m.kind) return
    const set = (sets[m.kind] ??= build(m.kind))
    set.group.visible = true
    const id = 'study-' + m.source
    if (!bank.has(id)) bank.set(id, sampleMaps(m.source, scan))
    const maps = bank.get(id)
    if (m.kind === 'glass' && !env) {
      env = garden.clone()
      env.mapping = T.EquirectangularReflectionMapping
      env.needsUpdate = true
    }
    const key = m.kind + '-' + m.tag + '-' + m.tech + '-' + maps.every((t) => !!t.image)
    if (slots[side]?.key !== key) {
      slots[side]?.dispose()
      slots[side] = { key, ...makeFinish(m, maps, { lab: true, env }) }
    }
    slots[side].update(m)
    for (const part of set.parts) part.material = slots[side].mat
  }
}
