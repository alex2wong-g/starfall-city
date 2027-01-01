import { Journey } from './journey.js'
import * as T from 'three'
import { Resolution } from './quality.js'
import { Walker } from './core.js'
import { LightField, loadPaint, makeShadow, paintMaterial } from './paint.js'
import { makeSky, makeLake } from './horizon.js'
import { effects } from './effects.js'
import { legends } from './legends.js'
import { stellarWinds } from './vortex.js'
import { starlight } from './starlight.js'
import { Play } from './play.js'
import { UI } from './ui.js'
import { City } from './city.js'
import { VoxelWorld } from './voxels.js'

const canvas = document.querySelector('#world')
const loading = document.querySelector('#load')
async function main() {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance'
  })
  renderer.info.autoReset = false
  const camera = new T.PerspectiveCamera(64, 1, 0.065, 420)
  const scene = new T.Scene(),
    cityScene = new T.Scene()
  camera.rotation.order = 'YXZ'
  const clock = { value: 0 },
    festival = { value: 0 }
  const tex = await loadPaint(renderer)
  const shadow = makeShadow(),
    field = new LightField()
  const blocky = { value: false }
  const mat = paintMaterial(tex, field, shadow, clock, festival, blocky)
  const city = new City(cityScene, mat, field)
  shadow.draw(renderer, cityScene)
  scene.add(cityScene)
  const sky = makeSky(scene, tex, clock, festival, blocky)
  const lake = makeLake(scene, tex, clock, festival, blocky)
  const player = new Walker(city.solids)
  const app = {
    city,
    player,
    renderer,
    camera,
    scene,
    cityScene,
    clock,
    festival,
    field,
    blocky,
    sky,
    mat,
    lake,
    shadow,
    canvas
  }
  const quality = (app.quality = new Resolution(app, () => {
    app.lakeDirty = true
  }))
  canvas.addEventListener('webglcontextrestored', () => {
    play.dirtyShadow = true
    app.lakeDirty = true
  })
  app.fx = effects(app)
  app.voxels = new VoxelWorld(app)
  const play = (app.game = new Play(app))
  const ui = (app.ui = new UI(play))
  play.setup(ui)
  const wonder = legends(app),
    constellations = starlight(app)
  app.winds = stellarWinds(app)
  const journey = new Journey(app)
  function paintFrame(dt) {
    clock.value += dt
    play.update(dt)
    if (!play.forest || play.mount) wonder(dt)
    if (play.mount || play.intro) journey.camera()
    renderer.info.reset()
    if (play.forest) {
      app.dragon.group.visible = play.mount === 'dragon'
      app.hummingbird.group.visible = play.mount === 'bird'
      play.forest.update(dt)
      renderer.render(play.forest.scene, camera)
    } else {
      app.fx.update(dt)
      constellations(dt)
      if (!play.mount && !play.intro) app.winds.update(dt)
      else app.winds.mesh.visible = camera.position.y > 31.5
      lake.draw(renderer, scene, camera, clock.value, app.lakeDirty)
      renderer.render(scene, camera)
    }
    app.lakeDirty = false
    if (app.picture) {
      canvas.toBlob(app.picture, 'image/png')
      app.picture = null
    }
  }
  let last = performance.now()
  function frame(time) {
    const elapsed = Math.max(0, (time - last) / 1000)
    last = time
    if (!document.hidden && (!play.overlay || app.lakeDirty || app.picture)) {
      quality.measure(elapsed)
      paintFrame(play.overlay ? 0 : Math.min(0.08, elapsed))
    }
    requestAnimationFrame(frame)
  }
  const query = new URLSearchParams(location.search)
  const debug = query.has('debug')
  play.sound.fixed = debug && query.has('fixed')
  let startBlocks = false
  try {
    startBlocks = localStorage.getItem('night.style') === 'blocks'
  } catch {}
  if (debug && query.has('voxel')) startBlocks = query.get('voxel') === '1'
  play.style(startBlocks, true)
  if (debug) window.art = Object.assign(app, { paintFrame })
  if (!debug || query.has('intro')) journey.first()
  paintFrame(0)
  if (!debug || !query.has('fixed')) requestAnimationFrame(frame)
  loading.classList.add('ready')
  document.body.dataset.ready = 'true'
}
main().catch(error => {
  console.error(error)
  if (error?.target instanceof HTMLImageElement) {
    document.body.dataset.ready = 'network'
    return
  }
  loading.querySelector('span').textContent = '暂时无法绘制星空。请用开启硬件加速、支持 WebGL 2 的浏览器打开。'
  document.body.dataset.ready = 'error'
})
