import * as T from 'three'

// Indices point to the same colour, normal and packed maps used by the house.
export const targets = {
  wood: 'Timber furniture and cabinetry',
  glass: 'Garden doors, clerestories and shower screens',
  bamboo: 'Bamboo supports, ribs and chair frames',
  furniture: 'Lounge sofa and bedroom ottomans',
  floor: 'Main floor and bathroom floors',
}
function finish(kind, tag, name, source, paint, rough, grain, scale, note, extra = {}) {
  return {
    kind,
    tag,
    name,
    source,
    paint,
    rough,
    grain,
    scale,
    note,
    tech: 1,
    cover: 1,
    relief: 0,
    ...extra,
  }
}
export const swatches = [
  finish(
    'wood',
    'Walnut',
    'Smoked walnut',
    4,
    '#cf9773',
    0.56,
    0.54,
    1.25,
    'Deep, warm grain with a quiet lacquer sheen.',
    { coat: 0.19 },
  ),
  finish(
    'wood',
    'Oak',
    'White oak',
    5,
    '#fff5de',
    0.82,
    0.68,
    1.18,
    'An open oak grain in a pale natural finish.',
  ),
  finish(
    'wood',
    'Ebony',
    'Ebonised timber',
    4,
    '#57463e',
    0.35,
    0.55,
    0.94,
    'Dark stained grain under a polished oil finish.',
    { coat: 0.32 },
  ),
  finish(
    'wood',
    'Boards',
    'Oiled oak boards',
    10,
    '#ecc596',
    0.68,
    0.8,
    1.72,
    'Individual boards with a satin oil finish.',
  ),
  finish(
    'wood',
    'Ash',
    'Silvered oak',
    5,
    '#c0cbd0',
    0.96,
    1.32,
    0.95,
    'A cooler wash with pronounced open pores.',
  ),
  finish(
    'glass',
    'Clear',
    'Clear garden glass',
    'clear',
    '#e3faf9',
    0.035,
    0.15,
    1,
    'A clear sheet with a faint green cast and polished edges.',
    { opacity: 0.09 },
  ),
  finish(
    'glass',
    'Fluted',
    'Fluted glass',
    'flutes',
    '#c9e5dc',
    0.18,
    0.98,
    0.86,
    'Vertical ribs bend the light across the garden view.',
    { opacity: 0.22 },
  ),
  finish(
    'glass',
    'Frost',
    'Satin privacy glass',
    'frost',
    '#fcf7ee',
    0.69,
    0.74,
    0.36,
    'An etched finish that diffuses details behind the panel.',
    { opacity: 0.68 },
  ),
  finish(
    'glass',
    'Bronze',
    'Bronze glass',
    'clear',
    '#a65b27',
    0.12,
    0.15,
    1,
    'A warm solar tint with crisp reflections.',
    { opacity: 0.47 },
  ),
  finish(
    'glass',
    'Smoke',
    'Smoked grey glass',
    'clear',
    '#464e5a',
    0.09,
    0.15,
    1,
    'A cool grey filter over the garden.',
    { opacity: 0.59 },
  ),
  finish(
    'bamboo',
    'Natural',
    'Honey bamboo',
    1,
    '#ffdca2',
    0.75,
    0.85,
    1.24,
    'Golden fibres under a light oil finish.',
  ),
  finish(
    'bamboo',
    'Roasted',
    'Carbonised bamboo',
    1,
    '#b5794b',
    0.45,
    0.74,
    0.97,
    'A deeper caramel colour with a fine satin sheen.',
    { coat: 0.14 },
  ),
  finish(
    'bamboo',
    'Cane',
    'Woven cane',
    'basket',
    '#d29b68',
    0.88,
    1.1,
    0.44,
    'Alternating woven strips with recessed seams.',
  ),
  finish(
    'bamboo',
    'Satin',
    'Bleached bamboo',
    1,
    '#fff9ef',
    0.34,
    0.48,
    0.53,
    'Close grain and a pale satin lacquer.',
    { coat: 0.28 },
  ),
  finish(
    'furniture',
    'Leather',
    'Saddle leather',
    'hide',
    '#9b4d2b',
    0.39,
    0.84,
    0.22,
    'A fine pebbled hide with soft, broken highlights.',
    { coat: 0.14 },
  ),
  finish(
    'furniture',
    'Bouclé',
    'Bouclé cushion',
    'loops',
    '#ffe6c7',
    0.93,
    1.32,
    0.19,
    'Raised loops in warm ivory yarn.',
    { sheen: 0.55 },
  ),
  finish(
    'furniture',
    'Linen',
    'Linen cushion',
    'linen',
    '#d6b58b',
    0.86,
    0.82,
    0.31,
    'A fine plain weave with alternating warp and weft.',
    { sheen: 0.3 },
  ),
  finish(
    'furniture',
    'Velvet',
    'Forest velvet',
    'velvet',
    '#204739',
    0.78,
    0.36,
    0.42,
    'A deep green pile that catches light at the edges.',
    { sheen: 0.94 },
  ),
  finish(
    'furniture',
    'Fur',
    'Faux fur',
    'fur',
    '#d0ae92',
    0.94,
    1.17,
    0.29,
    'A brushed pile with layered fibres and a soft grazing sheen.',
    { sheen: 0.72 },
  ),
  finish(
    'furniture',
    'Ink',
    'Ink leather',
    'hide',
    '#262738',
    0.29,
    1.27,
    0.29,
    'Dark pebbled upholstery with a polished surface.',
    { coat: 0.22 },
  ),
  finish(
    'floor',
    'Marble',
    'Marble tile',
    6,
    '#fff8ed',
    0.41,
    0.64,
    1.88,
    'Pale stone with fine veins and a honed sheen.',
    { coat: 0.21 },
  ),
  finish(
    'floor',
    'Terrazzo',
    'Cream terrazzo',
    9,
    '#f6e5d4',
    0.66,
    0.48,
    2.14,
    'Small stone chips suspended in a mineral binder.',
  ),
  finish(
    'floor',
    'Mosaic',
    'Marble mosaic',
    7,
    '#ffe7cc',
    0.51,
    0.84,
    1.09,
    'Small pieces of stone with recessed grout.',
  ),
  finish(
    'floor',
    'Porcelain',
    'Long porcelain',
    8,
    '#ebf5fa',
    0.39,
    1.08,
    1.23,
    'Slender tiles and a cool ceramic glaze.',
    { coat: 0.23 },
  ),
  finish(
    'floor',
    'Concrete',
    'Honed concrete',
    3,
    '#e9e1d9',
    0.78,
    0.39,
    1.91,
    'A continuous matt floor with mottled mineral colour.',
  ),
  finish(
    'floor',
    'Timber',
    'Oak floorboards',
    10,
    '#edc89d',
    0.61,
    0.84,
    2.26,
    'Warm oak with visible board joints.',
  ),
]

// Tileable micro-height fields for fibres, hide and textured glass. Generate
// each source once and derive its normal map from wrapping neighbours.
const synthetic = new Map()
function generate(type) {
  if (synthetic.has(type)) return synthetic.get(type)
  const n = 512,
    size = n * n,
    h = new Float32Array(size)
  let seed = 371
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const field = Float32Array.from({ length: size }, random)
  const ix = (x, y) => (x & 511) + (y & 511) * n
  const { sin, cos, floor, abs } = Math,
    tau = Math.PI * 2
  function noise(x, y, N, rows = N) {
    let u = x * N,
      v = y * rows,
      i = floor(u),
      j = floor(v),
      a = u - i,
      b = v - j
    a = a * a * (3 - 2 * a)
    b = b * b * (3 - 2 * b)
    function row(y) {
      return (1 - a) * field[(i % N) + (y % rows) * n] + a * field[((i + 1) % N) + (y % rows) * n]
    }
    return (1 - b) * row(j) + b * row(j + 1)
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let x = i / n,
        y = j / n,
        speck = random() - 0.5,
        p = 0
      if (type === 'flutes') p = 0.5 - 0.46 * cos(tau * 32 * x)
      else if (type === 'basket' || type === 'linen') {
        const f = type === 'linen' ? 64 : 16,
          a = cos(tau * x * f),
          b = cos(tau * y * f)
        p = 0.55 + 0.25 * (a + b) + 0.15 * cos(tau * f * x * 0.5) * cos(tau * f * y * 0.5) + 0.08 * speck
      } else if (type === 'fur') {
        const wave = 0.009 * sin(tau * 4 * y + sin(tau * x * 3)) + 0.004 * sin(tau * (x * 7 + y * 11))
        p =
          0.2 +
          0.45 * noise(x + 1 + wave, y, 256, 16) +
          0.18 * noise(x + 1 + wave, y, 128, 16) +
          speck * 0.13
      } else if (type === 'hide') {
        // Worley-cell edge distance gives a fine branching network of creases.
        let u = x * 54 + noise(x, y, 9),
          v = y * 54 + noise(y, x, 9),
          a = 2,
          b = 2
        for (let l = floor(v) - 1; l <= floor(v) + 1; l++)
          for (let k = floor(u) - 1; k <= floor(u) + 1; k++) {
            const id = ((k + 54) % 54) + 54 * ((l + 54) % 54)
            const d = (k + field[id] - u) ** 2 + (l + field[id + 4000] - v) ** 2
            if (d < a) {
              b = a
              a = d
            } else if (d < b) b = d
          }
        p = 0.69 - 0.37 * Math.exp(-7 * (b - a)) + 0.1 * speck + 0.12 * noise(x, y, 24)
      } else if (type === 'loops')
        p = 0.78 - 0.49 * abs(2 * noise(x, y, 78) - 1) + 0.12 * speck + 0.18 * (noise(x, y, 24) - 0.5)
      else if (type === 'velvet') p = 0.58 + 0.09 * speck + 0.18 * noise(x, y, 13)
      else if (type === 'frost') p = 0.5 + 0.19 * speck
      else p = 0.55
      h[ix(i, j)] = p
    }
  const pixels = new Uint8Array(size * 4),
    rgb = new Uint8Array(size * 4)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = ix(i, j),
        gain = type === 'flutes' ? 4.7 : 1.5
      const a = (h[ix(i - 1, j)] - h[ix(i + 1, j)]) * gain,
        b = (h[ix(i, j - 1)] - h[ix(i, j + 1)]) * gain,
        z = 127 / Math.hypot(1, a, b)
      pixels.set([128 + a * z, 128 + b * z, 128 + z, 255], 4 * k)
      const v = Math.min(255, 146 + h[k] * 142)
      rgb.set([v, v, v, 255], 4 * k)
    }
  const data = new T.DataTexture(rgb, n, n),
    norm = new T.DataTexture(pixels, n, n)
  data.colorSpace = T.SRGBColorSpace
  for (let t of [data, norm]) {
    t.generateMipmaps = true
    t.minFilter = T.LinearMipmapLinearFilter
    t.magFilter = T.LinearFilter
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 4
    t.needsUpdate = true
  }
  const maps = [data, norm]
  synthetic.set(type, maps)
  return maps
}

export function sampleMaps(source, scan) {
  return typeof source === 'number' ? scan(source) : generate(source)
}

// Each side has its own transforms. Texture clones share the underlying image.
export function makeFinish(m, sources, { lab = false, env = null } = {}) {
  const mat = new T.MeshPhysicalMaterial({ side: T.DoubleSide })
  const glass = m.kind === 'glass',
    maps = sources.map((t) => t.clone())
  if (!glass) mat.map = maps[0]
  if (m.tech) {
    mat.normalMap = maps[1]
    if (maps[2]) {
      mat.roughnessMap = mat.aoMap = maps[2]
      mat.aoMapIntensity = 0.41
    }
    mat.clearcoat = m.coat || 0
    mat.clearcoatRoughness = 0.32
    mat.sheen = m.sheen || 0
    mat.sheenRoughness = 0.75
  }
  if (glass) {
    mat.transparent = true
    mat.depthWrite = false
    mat.forceSinglePass = true
    mat.ior = 1.49
    mat.envMapIntensity = 0.58
    if (lab) {
      mat.envMap = env
      mat.transmission = 0.96
      mat.thickness = 0.065
      mat.side = T.FrontSide
    }
  }
  function update(cfg) {
    mat.color.set('#ffffff').lerp(new T.Color(cfg.paint), cfg.cover)
    if (mat.sheen) mat.sheenColor.copy(mat.color).lerp(new T.Color(0xfff0d6), 0.23)
    mat.roughness = cfg.rough
    mat.normalScale.setScalar(cfg.grain)
    if (glass) {
      if (lab) {
        mat.opacity = 1
        mat.transmission = 1 - 0.48 * cfg.opacity * cfg.cover
      } else
        mat.opacity = Math.min(0.97, 0.045 + cfg.opacity * (0.35 + 0.65 * cfg.cover) + 0.25 * cfg.rough)
    }
    for (let t of maps) {
      t.center.set(0.5, 0.5)
      t.rotation = (cfg.angle * Math.PI) / 180
      t.repeat.set(cfg.repeatX / (cfg.scale * cfg.scaleX), cfg.repeatY / (cfg.scale * cfg.scaleY))
      t.offset.set(cfg.offsetX, cfg.offsetY)
    }
  }
  update(m)
  return {
    mat,
    maps,
    update,
    dispose() {
      mat.dispose()
      for (let t of maps) t.dispose()
    },
  }
}
