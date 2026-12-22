import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Texture } from 'three'
import { swatches, targets, sampleMaps, makeFinish } from '../src/finishes.js'

const scan = () => [new Texture(), new Texture(), new Texture()]
const defaults = { scaleX: 1, scaleY: 1, repeatX: 1, repeatY: 1, offsetX: 0, offsetY: 0, angle: 0 }
test('every swatch identifies exactly one house finish and has a usable normal map', () => {
  const keys = new Set()
  for (const entry of swatches) {
    assert.ok(targets[entry.kind])
    keys.add(entry.kind + '-' + entry.tag)
    const m = makeFinish({ ...defaults, ...entry }, sampleMaps(entry.source, scan))
    assert.ok(m.mat.normalMap?.isTexture)
    assert.ok(m.mat.normalMap.repeat.x > 0)
    assert.equal(m.mat.transparent, entry.kind === 'glass')
    m.dispose()
  }
  assert.equal(keys.size, swatches.length)
})
test('edits to an individual material never change the shared scan or the opposite side', () => {
  const settings = { ...defaults, ...swatches[0] }
  const source = scan()
  const left = makeFinish(settings, source)
  const right = makeFinish(settings, source)
  left.update({ ...settings, angle: 45, repeatX: 3, offsetY: 0.6 })
  for (const [i, t] of left.maps.entries()) {
    assert.equal(t.source, right.maps[i].source)
    assert.equal(t.rotation, Math.PI / 4)
    assert.equal(t.offset.y, 0.6)
    assert.equal(right.maps[i].rotation, 0)
    assert.equal(source[i].offset.y, 0)
  }
  left.dispose()
  right.dispose()
})
