const suite = new URLSearchParams(location.search).get('suite')
window.suiteQuery = suite ? '?suite=' + encodeURIComponent(suite) : ''
// The house and lab share the same origin. On a first visit load just the house
// and keep the running scene when the user starts their first material study.
const get = (id) => document.getElementById(id)
const panel = get('building')
const loading = get('loading')
const status = get('openStatus')
window.failScene = () => {
  loading.hidden = false
  loading.style.cssText = 'text-align:center;padding:24px;line-height:1.5'
  loading.innerHTML =
    'Could not start the 3D view.<br>Check your connection and WebGL 2 support.<a style="color:#efd8a8" href="/gallery">Browse the gallery →</a>'
}
const launchLab = () =>
  import('./lab.js').catch((e) => {
    console.error(e)
    window.failScene()
  })
const fromHouse =
  (location.pathname !== '/lab' && location.pathname !== '/index.html') || location.hash === '#house'
let starred
try {
  const key = 'akwaaba.earth.setups.2'
  const id = JSON.parse(localStorage.getItem(key + '.choice'))?.final
  starred = id && JSON.parse(localStorage.getItem(key))?.[id]
} catch {}
if (!fromHouse || starred) {
  window.houseFirst = fromHouse
  if (!fromHouse) document.title = 'Wall Lab · Akwaaba House'
  launchLab()
} else {
  const frame = document.createElement('iframe')
  frame.title = 'Akwaaba walkthrough'
  frame.allowFullscreen = true
  frame.allow = 'xr-spatial-tracking'
  const send = (event) => frame.contentWindow.postMessage(event, location.origin)
  function toLab() {
    window.removeEventListener('message', onHouse)
    get('backLab').onclick = null
    send('earth.pause')
    history.replaceState(null, '', '/lab')
    document.title = 'Wall Lab · Akwaaba House'
    loading.textContent = 'Preparing the plaster studies…'
    loading.hidden = false
    panel.hidden = true
    launchLab()
  }
  function onHouse(event) {
    if (event.source !== frame.contentWindow || event.origin !== location.origin) return
    const message = event.data
    if (message?.progress) status.textContent = message.progress
    if (message === 'earth.ready') send('earth.original')
    if (message === 'earth.failed') window.failScene()
    if (message === 'earth.applied') {
      status.hidden = true
      get('backLab').hidden = false
      get('backLab').onclick = toLab
      frame.focus()
    }
    if (message === 'earth.lab') toLab()
  }
  window.addEventListener('message', onHouse)
  loading.hidden = true
  panel.hidden = false
  get('backLab').hidden = true
  get('appliedName').textContent = 'Original walls'
  status.textContent = 'Opening Akwaaba House…'
  frame.src = '/Walkthrough.html' + window.suiteQuery
  panel.append(frame)
}
