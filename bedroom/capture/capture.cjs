// Local file writer. Has no network submission or provider credentials.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright-core')
const { mkdirSync, writeFileSync } = require('node:fs')
const assert = require('node:assert/strict')
const dir = process.argv[2] || 'capture'
mkdirSync(dir, { recursive: true })
function exr(bytes) {
  // OpenEXR, single planar metre depth Y, full 32-bit float, uncompressed
  const w = 1280,
    h = 720
  assert.equal(bytes.length, w * h * 4)
  const cat = (...arr) => Buffer.concat(arr)
  const text = (x) => Buffer.from(x + '\0')
  const int = (x) => {
    const b = Buffer.alloc(4)
    b.writeInt32LE(x)
    return b
  }
  const f = (x) => {
    const b = Buffer.alloc(4)
    b.writeFloatLE(x)
    return b
  }
  const attr = (n, t, b) => cat(text(n), text(t), int(b.length), b)
  const box = cat(int(0), int(0), int(w - 1), int(h - 1))
  const header = cat(
    int(20000630),
    int(2),
    attr('channels', 'chlist', cat(text('Y'), int(2), int(0), int(1), int(1), Buffer.alloc(1))),
    attr('compression', 'compression', Buffer.alloc(1)),
    attr('dataWindow', 'box2i', box),
    attr('displayWindow', 'box2i', box),
    attr('lineOrder', 'lineOrder', Buffer.alloc(1)),
    attr('pixelAspectRatio', 'float', f(1)),
    attr('screenWindowCenter', 'v2f', cat(f(0), f(0))),
    attr('screenWindowWidth', 'float', f(1)),
    Buffer.alloc(1),
  )
  const table = Buffer.alloc(h * 8),
    rows = []
  for (let j = 0; j < h; j++) {
    table.writeBigUInt64LE(BigInt(header.length + table.length + j * (w * 4 + 8)), j * 8)
    rows.push(cat(int(j), int(w * 4), bytes.subarray(j * w * 4, (j + 1) * w * 4)))
  }
  return cat(header, table, ...rows)
}
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    page.on('pageerror', (e) => console.error(e.message))
    page.on('console', (e) => {
      if (e.type() === 'error') console.error(e.text().slice(0, 220))
    })
    await page.goto('http://127.0.0.1:4198/capture.html?suite=west')
    await page.waitForFunction(() => window.readyForCapture?.(), null, { timeout: 64000 })
    const views = await page.evaluate(() => window.capturePath)
    writeFileSync(dir + '/walk.json', JSON.stringify(await page.evaluate(() => window.getSpace())))
    const frames = []
    for (const [i, v] of views.entries()) {
      const name = 'west-' + String(i + 1).padStart(2, '0')
      const { image, depth, valid, camera } = await page.evaluate((coords) => window.shoot(coords), v)
      console.log(
        name,
        valid.toFixed(3),
        camera.extrinsics.position.map((x) => x.toFixed(2)),
      )
      assert.ok(valid > 0.24)
      const imageFile = name + '.jpg',
        depthFile = name + '.exr'
      writeFileSync(dir + '/' + imageFile, Buffer.from(image, 'base64'))
      writeFileSync(dir + '/' + depthFile, exr(Buffer.from(depth, 'base64')))
      frames.push({ imageFile, depthFile, camera })
      writeFileSync(dir + '/frames.json', JSON.stringify({ frames }, null, 2))
    }
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
