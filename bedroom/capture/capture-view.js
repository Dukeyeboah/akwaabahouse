// This entry runs only in the offline capture build. Freeze all motion.
R.setAnimationLoop(null)
R.setPixelRatio(1)
R.setSize(1280, 720)
composer.setPixelRatio(1)
composer.setSize(1280, 720)
C.aspect = 1280 / 720
C.fov = 69
C.updateProjectionMatrix()
setLook(3)
for (const mirror of reflections) {
  // Reflected objects have no consistent physical depth. Fit a quiet cover
  // and restore the live reflector in the editable room after reconstruction.
  mirror.visible = false
  const disk = new T.Mesh(
    mirror.geometry,
    new T.MeshStandardMaterial({ color: 0xe7ddcf, roughness: 0.65 }),
  )
  disk.position.copy(mirror.position)
  disk.quaternion.copy(mirror.quaternion)
  disk.scale.copy(mirror.scale)
  mirror.parent.add(disk)
}
const captureDepth = new T.WebGLRenderTarget(1280, 720)
captureDepth.depthTexture = new T.DepthTexture(1280, 720, T.UnsignedIntType)
const captureLinear = new T.WebGLRenderTarget(1280, 720, { type: T.FloatType, depthBuffer: false })
const convertDepth = new FullScreenQuad(
  new T.ShaderMaterial({
    uniforms: { d: { value: captureDepth.depthTexture }, a: { value: C.near }, b: { value: C.far } },
    vertexShader: 'varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:
      'uniform sampler2D d;uniform float a,b;varying vec2 coord;void main(){float t=texture2D(d,coord).x;float z=a*b/(b-t*(b-a));gl_FragColor=vec4(z,0.,0.,1.);}',
  }),
)
const rgbdWidth = 1280,
  rgbdHeight = 720
const capturePixels = new Float32Array(rgbdWidth * rgbdHeight * 4)
const singleDepth = new Float32Array(rgbdWidth * rgbdHeight)
window.shoot = ([X, Z, h, turn, down]) => {
  if (!free(X, Z)) throw Error('Capture obstructed ' + X + ' ' + Z)
  C.position.set(X * K, h, Z * K)
  C.rotation.set(-down, turn, 0, 'YXZ')
  C.updateMatrixWorld(true)
  composer.render()
  const image = el.toDataURL('image/jpeg', 0.966).split(',')[1]
  R.setRenderTarget(captureDepth)
  R.render(S, C)
  R.setRenderTarget(captureLinear)
  convertDepth.render(R)
  R.readRenderTargetPixels(captureLinear, 0, 0, rgbdWidth, rgbdHeight, capturePixels)
  R.setRenderTarget(null)
  let valid = 0
  for (let j = 0; j < 720; j++)
    for (let i = 0; i < 1280; i++) {
      const d = capturePixels[((719 - j) * 1280 + i) * 4]
      singleDepth[j * 1280 + i] = d > 0.02 && d < 22 ? d : NaN
      if (d > 0.02 && d < 22) valid++
    }
  const u8 = new Uint8Array(singleDepth.buffer)
  let result = ''
  for (let i = 0; i < u8.length; i += 32768) result += String.fromCharCode(...u8.subarray(i, i + 32768))
  const fx = 360 / Math.tan((C.fov * Math.PI) / 360)
  return {
    image,
    depth: btoa(result),
    valid: valid / singleDepth.length,
    camera: {
      intrinsics: { width: 1280, height: 720, cx: 640, cy: 360, fx, fy: fx },
      extrinsics: {
        position: C.position.toArray(),
        quaternion: C.quaternion.toArray(),
        coordinateSystem: 'rub',
      },
    },
  }
}
window.capturePath = []
for (let pass = 0; pass < 2; pass++)
  for (let i = 0; i < 8; i++) {
    const t = Math.PI + 0.39 + i * Math.PI * 0.25 + pass * 0.28
    let radius = 0.432,
      X,
      Z
    do {
      X = -3.93 + radius * Math.sin(t + 0.45)
      Z = -0.363 + radius * Math.cos(t + 0.45)
      radius -= 0.04
    } while (!free(X, Z) && radius > 0.03)
    window.capturePath.push([X, Z, pass ? 1.677 : 1.304, t, pass ? -0.364 : 0.325])
  }
window.capturePath.push(
  [-3.866, -0.315, 1.48, 0, 1.415],
  [-3.971, -0.366, 1.4, 0.38, -1.426],
  [-3.982, 0.198, 1.46, Math.PI + 0.401, 0.061],
  [-3.801, -1.069, 1.46, Math.PI * 2 - 0.526, 0.102],
)
// Offset views fill the gaps at the sides of the bed and behind the pouffe.
window.capturePath.push(
  [-3.24, -1.61, 1.24, 0.18, 0.306],
  [-4.39, -1.59, 1.68, -0.86, 0.24],
  [-4.5, 0.82, 1.36, 4.15, 0.23],
  [-3.32, 0.71, 1.27, 3.18, 0.28],
  [-4.27, 1.64, 1.58, 5.05, 0.37],
  [-3.13, -1.12, 1.21, 1.1, 0.23],
  [-4.53, -0.61, 1.55, -1.68, -0.14],
  [-3.36, 0.1, 1.3, 1.41, 0.046],
)
window.readyForCapture = () => photoWeaves.length > 0
window.getSpace = () =>
  Array.from({ length: 341 }, (_, j) => {
    let row = ''
    for (let i = 0; i <= 120; i++) {
      const X = -5.16 + 0.02 * i,
        Z = -3.4 + 0.02 * j
      row +=
        Math.hypot(X, Z) < 5.03 && Math.abs(Z) < 1.72 + 0.595 * (-X - 2.76) && free(X, Z) ? '1' : '0'
    }
    return row
  })
