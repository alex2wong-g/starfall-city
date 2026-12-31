import groveArt from './art/portal-grove.webp'
import lakeArt from './art/portal-lake.webp'
import * as T from 'three'
import { clamp, vec, EYE, SPAWN } from './core.js'
import { clearings, forestWorld, flowers } from './forest.js'
import { icon, seal } from './glyphs.js'

const $ = id => document.getElementById(id)
const cuts = [0, 5.8, 10.4, 16.2, 21.8, 28]
const lines = [
  '月光越过长桥，落在沉睡的城上。',
  '日轮转动，石头记起了风。',
  '羽蛇展开长尾，托起整片夜空。',
  '铜羽轻颤，花园的心跳再次响起。',
  '穿过画中之门，还有一片森林等你唤醒。'
]
const panel = `<section id="prologue" hidden>
  <div id="opening-copy">${seal()}<small>星 夜 之 城　　·　　序 章</small><h2>群星初醒</h2>
  <button id="begin">${icon('play', 18)}开启序章<span>28 秒</span></button>
  <button id="bypass">直接漫游 ${icon('arrow', 16)}</button></div>
  <div id="subtitles"></div><button id="skip">跳过序章 ${icon('next', 14)}</button><div id="film-time"></div>
  </section>
  <div id="fade" aria-hidden="true"></div>
  <div id="saddle" hidden><strong></strong><button id="pace">加速</button><button id="switch-mount">换乘</button><button id="dismount">离开坐骑</button></div>`

const mountNames = { dragon: '羽蛇龙', bird: '机关蜂鸟' }
export function passages(game, locations = false) {
  const stops = clearings
    .map(
      ([name], i) =>
        `<button data-stop="${i}">${icon('pin', 17)}${name}<small>${i === 0 ? '溪谷起点' : i === 4 ? '回到星城' : game.forest?.lit.has(i - 1) ? '已绽放' : flowers[i - 1][3]}</small></button>`
    )
    .join('')
  if (locations)
    return `<p class="journey-text">沿溪寻找三朵梦花，靠近按 E，或点按晶石。三花齐放时，金蝶会为你引路。</p><div class="grove-links">${stops}</div><button class="return-city" data-trip="city">返回星夜之城 ${icon('arrow', 16)}</button>`
  return `<div class="portals">
 <button data-trip="city" class="lake-card" style="background-image:linear-gradient(0deg,#02101df7,#04143230),url('${lakeArt}')"><small>梵高 · 星月夜</small><b>星夜之城</b><span>${game.forest ? '回到长桥' : '当前画境 · 回到长桥'} ${icon('arrow', 15)}</span></button>
 <button data-trip="grove" class="grove-card" style="background-image:linear-gradient(0deg,#02101df7,#04143230),url('${groveArt}')"><small>卢梭 · 梦</small><b>月影秘林</b><span>${game.forest ? '当前画境 · 回到溪谷' : '穿过画门'} ${icon('arrow', 15)}</span></button>
 </div>
 <p class="journey-text">选一位同行的守护者。乘坐时拖动画面环顾四周，按住 W 加速，S 放慢，Esc 离开。</p>
 <div class="ride-links"><button data-trip="dragon">${icon('wings')}骑乘羽蛇龙 <small>G</small></button><button data-trip="bird">${icon('wings')}乘坐机关蜂鸟 <small>K</small></button></div>
 <button data-trip="opening" class="return-city">${icon('play', 15)}重看序章 · 群星初醒</button>`
}

export class Journey {
  constructor(app) {
    this.app = app
    this.g = app.game
    this.g.journey = this
    this.age = 0
    this.speed = 1
    this.heading = vec()
    this.bird = vec()
    this.rail = new T.CatmullRomCurve3(
      [
        vec(0, 13, 38),
        vec(19, 18, 10),
        vec(38, 22, -8),
        vec(26, 31, -35),
        vec(-8, 34, -51),
        vec(-47, 16, -31),
        vec(-56, 12, -5),
        vec(-45, 18, 28),
        vec(-9, 23, 51)
      ],
      true
    )
    $('stage').insertAdjacentHTML('beforeend', panel)
    $('begin').onclick = () => this.start()
    $('skip').onclick = $('bypass').onclick = () => this.finish()
    $('dismount').onclick = () => this.leave()
    $('switch-mount').onclick = () => this.mount(this.g.mount === 'bird' ? 'dragon' : 'bird')
    $('pace').onclick = () => {
      this.fast = !this.fast
      $('pace').textContent = this.fast ? '常速' : '加速'
    }
    $('panel').addEventListener('click', e => {
      const b = e.target.closest('button')
      if (!b) return
      const { trip, stop } = b.dataset
      if (stop !== undefined) this.world(true, Number(stop))
      if (trip === 'grove' || trip === 'city') this.world(trip === 'grove')
      if (trip === 'dragon' || trip === 'bird') this.mount(trip)
      if (trip === 'opening') {
        if (this.g.forest) this.world(false)
        this.open()
        this.start()
      }
    })
  }
  first() {
    let seen = false
    try {
      seen = localStorage.getItem('starfall.prologue') === '1'
    } catch {}
    if (!seen) this.open()
  }
  flash() {
    $('fade').animate([{ opacity: 0.94 }, { opacity: 0 }], { duration: 720, easing: 'ease-out' })
  }
  open() {
    const g = this.g
    this.leave()
    g.tour(false)
    g.ui.close()
    g.intro = 'title'
    this.age = 0
    g.clearMotion()
    if (g.locked) document.exitPointerLock()
    $('prologue').hidden = false
    $('prologue').className = ''
    $('hud').classList.add('watching')
    this.app.camera.rotation.order = 'YXZ'
  }
  start() {
    const g = this.g,
      m = g.sound.music
    g.intro = 'film'
    this.age = 0
    this.shot = -1
    $('prologue').className = 'roll'
    if (m.mode === 'scene' && m.audible) m.change(5, 8, 0.72)
    g.sound.unlock()
    m.tick()
  }
  finish() {
    const g = this.g
    if (!g.intro) return
    g.intro = false
    $('prologue').hidden = true
    $('hud').classList.remove('watching')
    $('fade').style.opacity = 0
    this.flash()
    g.clearMotion()
    g.updateCamera()
    this.app.lakeDirty = true
    try {
      localStorage.setItem('starfall.prologue', '1')
    } catch {}
    if (g.sound.music.mode === 'scene') g.sound.music.arrive(g.sound.music.scene())
    this.app.canvas.focus({ preventScroll: true })
  }
  world(forest, index = 0) {
    const g = this.g,
      app = this.app
    this.finish()
    this.leave()
    g.tour(false)
    g.ui.close()
    g.clearMotion()
    g.near = null
    g.hover(null)
    g.blocks.toggle(false)
    if (forest && !app.forest) app.forest = forestWorld(app)
    g.forest = forest ? app.forest : null
    const parent = forest ? app.forest.scene : app.scene
    parent.add(app.dragon.group, app.hummingbird.group)
    app.player.solids = forest ? g.forest.solids : app.city.solids
    $('hud').classList.toggle('in-forest', forest)
    $('brand').querySelector('h1').textContent = forest ? '月影秘林' : '星夜之城'
    $('click-hint').textContent = forest ? '点花' : '击碎'
    g.ui.ceremony = 0
    if (forest) g.forest.move(index)
    else app.player.warp(SPAWN)
    g.ui.mode()
    g.updateCamera()
    g.ui.updateStats()
    g.guideTime = 0
    g.ui.notify(forest ? clearings[index][0] + '  ·  在地图中寻找三朵梦花' : '重返星河长桥', 3)
    g.sound.gate()
    app.lakeDirty = true
    this.flash()
  }
  mount(type) {
    const g = this.g
    this.finish()
    g.tour(false)
    g.ui.close()
    g.clearMotion()
    g.hover(null)
    g.near = null
    if (g.locked) document.exitPointerLock()
    g.mount = type
    this.age = this.orbit = this.tilt = 0
    this.fast = false
    this.speed = 1
    this.travel = 0
    g.blocks.toggle(false)
    $('hud').classList.add('riding')
    $('saddle').hidden = false
    $('saddle').querySelector('strong').textContent = mountNames[type]
    $('pace').textContent = '加速'
    this.flash()
    g.sound.flight(true)
    g.sound.call(type === 'bird' ? 'bird' : 'wind')
  }
  leave() {
    const g = this.g
    if (!g.mount) return
    const p = g.player,
      cam = this.app.camera
    g.mount = null
    g.clearMotion()
    $('saddle').hidden = true
    $('hud').classList.remove('riding')
    const { x, y, z } = cam.position
    let floor = Math.min(69, y - EYE)
    while (floor < 69 && p.solids.blocked(x, floor, z)) floor += 0.5
    p.warp({ x, z, y: floor, yaw: cam.rotation.y, pitch: cam.rotation.x })
    p.flying = true
    p.grounded = false
    g.updateCamera()
    g.ui.mode()
    g.sound.flight(false)
    g.ui.notify('已离开坐骑 · 自由飞行', 1.6)
  }
  key(e) {
    const g = this.g,
      k = e.code
    if (g.intro) {
      if (k === 'KeyV') {
        if (!e.repeat) g.ui.volume()
        return true
      }
      if ((k === 'Space' || k === 'Enter') && document.activeElement === $('bypass')) return false
      if (k === 'Space' || k === 'Enter') {
        if (!e.repeat) g.intro === 'title' ? this.start() : this.finish()
        return true
      }
      if (k === 'Escape') {
        this.finish()
        return true
      }
      if (
        ![
          'KeyW',
          'KeyA',
          'KeyD',
          'KeyS',
          'KeyF',
          'KeyB',
          'KeyM',
          'KeyN',
          'KeyJ',
          'KeyT',
          'KeyG',
          'KeyK'
        ].includes(k)
      )
        return true
      this.finish()
    }
    if (g.overlay) return false
    if (k === 'KeyG' || k === 'KeyK') {
      const type = k === 'KeyG' ? 'dragon' : 'bird'
      if (!e.repeat) g.mount === type ? this.leave() : this.mount(type)
      return true
    }
    if (k === 'KeyJ') {
      if (!e.repeat) g.ui.panel('journey')
      return true
    }
    if (g.mount) {
      if (k === 'Escape' || k === 'KeyF') {
        this.leave()
        return true
      }
      if (['KeyM', 'Slash', 'F1', 'KeyN', 'KeyV', 'KeyP'].includes(k)) return false
      g.buttons.add(k)
      return true
    }
    return false
  }
  advance(dt) {
    const g = this.g
    this.age += dt
    if (!g.mount) return
    const k = key => Number(g.buttons.has(key))
    this.speed += ((k('KeyS') ? 0.34 : this.fast || k('KeyW') ? 1.68 : 1) - this.speed) * dt * 4
    this.orbit += dt * 1.34 * (k('KeyA') - k('KeyD') + k('ArrowLeft') - k('ArrowRight'))
    this.tilt = clamp(this.tilt + dt * (k('ArrowUp') - k('ArrowDown')), -0.45, 0.58)
    this.travel += dt * this.speed
    const f = (this.travel / 30) % 1
    this.rail.getPointAt(f, this.bird)
    this.heading
      .copy(this.rail.getPointAt((f + 0.012) % 1))
      .sub(this.bird)
      .normalize()
    this.bird.y += Math.sin(this.age * 2.56) * 0.27 + (g.forest ? 19 : 0)
  }
  camera() {
    const { camera: cam, dragon, hummingbird, city } = this.app,
      g = this.g
    const look = (eye, target) => {
      cam.position.copy(eye)
      cam.lookAt(target)
      cam.updateMatrixWorld()
    }
    if (g.mount) {
      const bird = g.mount === 'bird'
      const target = bird ? this.bird : dragon.position
      const dir = bird ? this.heading : dragon.direction
      const back = dir.clone().multiplyScalar(-1)
      back.y = 0
      back.normalize().applyAxisAngle(vec(0, 1, 0), this.orbit + (bird ? 0.21 : 0.32))
      const eye = target.clone().addScaledVector(back, bird ? 8.5 : 11)
      eye.y += (bird ? 3.2 : 5.3) + this.tilt * 8
      const aim = target.clone().addScaledVector(dir, 2.5)
      aim.y += 1.55
      look(eye, aim)
      return
    }
    if (!g.intro) return
    const t = this.age
    if (g.intro === 'title') {
      const u = Math.sin(t * 0.106)
      look(vec(8 * u, 6.4 + 1.18 * Math.cos(t * 0.15), 42 + u * 3), vec(0, 18, -12))
      return
    }
    if (t >= 28) {
      this.finish()
      return
    }
    const j = cuts.findLastIndex(start => t >= start)
    const u = (t - cuts[j]) / (cuts[j + 1] - cuts[j])
    if (j !== this.shot) {
      this.shot = j
      $('subtitles').textContent = lines[j]
      g.sound.call(['wind', 'sun', 'wind', 'bird', 'eagle'][j])
      if (j === 2 && g.sound.music.mode === 'scene') g.sound.music.arrive(1)
    }
    const fade = clamp(1 - Math.min(t - cuts[j], cuts[j + 1] - t) / 0.54, 0, 1)
    $('fade').style.opacity = fade
    $('subtitles').style.opacity = 1 - fade
    $('film-time').style.transform = 'scaleX(' + t / 28 + ')'
    if (j === 0) look(vec(-3 + 4 * u, 2 + 6 * u, 39 - 22 * u), vec(0, 11 + 6 * u, -13))
    if (j === 1) look(city.wheel.p.clone().add(vec(5 - 7 * u, 1.6 - u, 10 - 3 * u)), city.wheel.p)
    if (j === 2) {
      const side = vec(-dragon.direction.z, 0, dragon.direction.x).normalize()
      const eye = dragon.position
        .clone()
        .addScaledVector(side, 10 + u * 5)
        .addScaledVector(dragon.direction, 12 - 15 * u)
      eye.y += 1 + 4 * u
      look(eye, dragon.position.clone().addScaledVector(dragon.direction, -4 * u))
    }
    if (j === 3) {
      const at = hummingbird.state.position
      const a = hummingbird.state.angle - 0.37 - 0.74 * u
      const eye = at.clone().add(vec(3.44 * Math.sin(a), 0.64 + u * 0.4, 3.44 * Math.cos(a)))
      look(eye, at)
    }
    if (j === 4) look(vec(7 - 7 * u, 22 - 19 * u, 9 + 26 * u), vec(0, 24 - 13 * u, -16))
  }
}
