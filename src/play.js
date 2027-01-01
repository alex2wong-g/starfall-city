import * as T from 'three'
import { vec, EYE, SPAWN, PLACES, EDGE, clamp } from './core.js'
import { writePart } from './paint.js'
import { route, DURATION } from './voyage.js'
import { SoundFX } from './sound.js'
import { Blocks } from './blocks.js'

const STORAGE = 'night.city.3'
const isControl = el => el?.closest?.('button,dialog,input')
const center = { x: 0, y: 0 }
export class Play {
  constructor(app) {
    this.app = app
    const { city, canvas, player } = app
    this.city = city
    this.canvas = canvas
    this.player = player
    this.woken = new Set()
    this.history = []
    this.unlocked = new Set()
    this.sound = new SoundFX(this)
    this.buttons = new Set()
    this.stick = { x: 0, y: 0 }
    this.pointer = { ...center }
    this.ray = new T.Raycaster()
    this.pressed = null
    this.target = null
    this.near = null
    this.overlay = ''
    this.locked = false
    this.sensitivity = 100
    try {
      const value = Number(localStorage.getItem('starfall.sensitivity'))
      if (value >= 25 && value <= 250) this.sensitivity = value
    } catch {}
    this.hide = false
    this.dirtyShadow = false
    this.elapsed = 0
    this.vibration = 0
    this.guideTime = 0
    this.touring = false
    this.tourTime = 0
    this.blocks = new Blocks(this)
    this.read()
  }
  get count() {
    return this.woken.size
  }
  get score() {
    return (
      this.history.reduce((n, batch) => n + batch.reduce((sum, b) => sum + b.reward, 0), 0) +
      this.count * 12 +
      this.unlocked.size * 6
    )
  }
  read() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE) || '{}')
      const items = new Map(this.city.breakables.map(b => [b.id, b]))
      for (const ids of data.broken || []) {
        if (!Array.isArray(ids)) continue
        const batch = [...new Set(ids)].map(id => items.get(id)).filter(b => b && !b.disabled)
        for (const b of batch) this.setStone(b, false)
        if (batch.length) this.history.push(batch)
      }
      for (const a of this.city.altars) if (data.woken?.includes(a.id)) this.setGuardian(a, true)
      for (const id of data.gates || []) if (this.city.gates[id]) this.setGate(id, true)
      this.blocks.load(data.blocks, data.slot)
    } catch {}
  }
  save() {
    try {
      localStorage.setItem(
        STORAGE,
        JSON.stringify({
          broken: this.history.map(batch => batch.map(b => b.id)),
          woken: [...this.woken],
          gates: [...this.unlocked],
          blocks: this.blocks.save(),
          slot: this.blocks.slot
        })
      )
    } catch {}
    this.ui?.updateStats()
  }
  setStone(b, visible) {
    b.disabled = !visible
    for (const p of b.pieces) {
      p.visible = visible
      p.selected = false
      writePart(p)
    }
    if (b.halo) {
      b.halo.visible = visible
      this.app.fx.refresh()
    }
    if (b.brush) {
      b.brush.enabled = visible
      this.app.field.dirty = true
    }
    this.dirtyShadow = true
  }
  setGuardian(a, on) {
    a.awake = on
    if (on) this.woken.add(a.id)
    else this.woken.delete(a.id)
    for (const p of [...a.body.pieces, ...(a.twin?.pieces || [])]) {
      p.baseGlow ??= p.glow
      p.glow = on ? Math.min(1.2, p.baseGlow + 0.32) : p.baseGlow
      writePart(p)
    }
    a.halo.amount = on ? 1.05 : 0.28
    this.app.fx.refresh()
  }
  setGate(i, on) {
    const g = this.city.gates[i]
    if (on) this.unlocked.add(i)
    else this.unlocked.delete(i)
    g.collected = on
    for (const p of g.parts) {
      p.initialColor ??= p.color
      p.color = on ? 0x4be9da : p.initialColor
      writePart(p)
    }
  }
  shatter(b, point) {
    if (b.disabled) return
    const batch = []
    for (let piece = b; piece && !piece.disabled; piece = piece.above) {
      this.setStone(piece, false)
      batch.push(piece)
      this.app.fx.debris.burst(
        piece === b ? point : vec(piece.x, piece.y, piece.z),
        piece.color,
        piece.reward === 5 ? 47 : 29,
        1.19
      )
    }
    this.history.push(batch)
    this.vibration = 0.102
    this.sound.shatter(b, this.sound.pan(point))
    this.ui.gain(
      batch.reduce((n, b) => n + b.reward, 0),
      point
    )
    if (this.history.length === 1)
      this.ui.notify(this.ui.touch ? '在漫游指南中可复原刚击碎的物件' : '按 R 可以复原刚击碎的物件', 2.8)
    this.hover(null)
    this.save()
  }
  rebuild() {
    if (this.forest) return this.ui.notify('回到星城后可复原物件')
    const batch = this.history.at(-1)
    if (!batch) {
      this.ui.notify('还没有击碎的物件')
      return
    }
    const p = this.player.pos
    if (
      batch.some(
        b =>
          Math.abs(b.x - p.x) < b.w / 2 + 0.34 &&
          Math.abs(b.z - p.z) < b.d / 2 + 0.34 &&
          p.y < b.y1 &&
          p.y + EYE + 0.13 > b.y0
      )
    ) {
      this.ui.notify('先离开物件原来的位置，再试着复原')
      return
    }
    if (batch.some(b => this.blocks.conflict(b))) {
      this.ui.notify('原来的位置已有方块，拆除后可以复原')
      return
    }
    this.history.pop()
    for (const b of batch) {
      this.setStone(b, true)
      this.app.fx.debris.burst(vec(b.x, b.y, b.z), b.color, 13, 0.6)
    }
    this.ui.notify(batch[0].name + '已复原  ·  星屑 −' + batch.reduce((sum, b) => sum + b.reward, 0))
    this.sound.rebuild()
    this.save()
  }
  reset() {
    if (this.app.forest) {
      this.app.forest.lit.clear()
      this.app.forest.quest.reset()
    }
    try {
      localStorage.removeItem('starfall.spring.1')
    } catch {}
    try {
      localStorage.removeItem('starfall.lilies')
    } catch {}
    this.teleport('bridge', true)
    this.blocks.clear()
    while (this.history.length) for (const b of this.history.pop()) this.setStone(b, true)
    for (const a of this.city.altars) this.setGuardian(a, false)
    this.city.gates.forEach((g, i) => this.setGate(i, false))
    this.app.festival.value = 0
    this.app.winds.reset()
    this.ui.ceremony = 0
    this.app.fx.debris.items.length = 0
    this.save()
    this.ui.notify('星夜已重置，五座图腾重新入眠')
  }
  awaken(altar) {
    if (altar.awake) {
      if (altar.id === 'bird') {
        this.app.hummingbird.recall()
        this.ui.notify('机关蜂鸟正飞回青玉栖台', 3.1)
      } else this.ui.notify(altar.info, 4)
      this.sound.call(altar.id, this.sound.pan(altar.center))
      this.app.fx.debris.burst(altar.center, altar.color, 31, 1.24, true)
      return
    }
    this.setGuardian(altar, true)
    this.sound.ignite(altar.id, this.sound.pan(altar.center), this.count === 5)
    this.app.fx.debris.burst(altar.center, altar.color, 113, 1.67, true)
    if (altar.twin)
      this.app.fx.debris.burst(vec(altar.twin.x, altar.center.y, altar.twin.z), altar.color, 80, 1.4, true)
    this.ui.celebrate(altar, this.count === 5)
    this.save()
  }
  teleport(id, quiet = false) {
    this.journey?.leave()
    if (this.forest) this.journey.world(false)
    this.tour(false)
    const place = PLACES.find(p => p.id === id)
    if (!place) return
    this.clearMotion()
    this.player.warp(place)
    if (place.fly) {
      this.player.flying = true
      this.player.grounded = false
    }
    this.pointer = { ...center }
    this.hover(null)
    this.near = null
    this.ui?.close()
    if (!quiet) {
      this.ui.notify(place.fly ? '直飞穿过金色星核' : '抵达' + place.name)
      this.sound.flight(true)
    }
    this.updateCamera()
    this.app.lakeDirty = true
  }
  tour(start) {
    if (start && this.forest) return this.journey.mount('bird')
    if (start) this.journey?.leave()
    if (this.touring === start) return
    this.touring = start
    this.blocks.mesh.visible = !start
    this.dirtyShadow = true
    const p = this.player
    this.clearMotion()
    this.hover(null)
    this.near = null
    if (start) {
      this.releaseMouse()
      this.ui.close()
      this.tourTime = 0
      p.warp(SPAWN)
      p.flying = true
      p.grounded = false
      this.ui.ceremony = this.ui.noticeTime = 0
    } else if (
      this.tourTime >= DURATION ||
      p.pos.y < 0.06 ||
      this.city.solids.blocked(p.pos.x, p.pos.y, p.pos.z)
    ) {
      p.warp(SPAWN)
    }
    this.ui.touring(start)
    this.ui.mode()
    this.updateCamera()
  }
  style(on = !this.app.voxels.on, initial = false) {
    if (this.forest) return this.ui.notify('方块搭建在星夜之城开放')
    this.app.voxels.set(on)
    this.blocks.toggle(false)
    this.ui.style(on)
    if (initial) return
    try {
      localStorage.setItem('night.style', on ? 'blocks' : 'oil')
    } catch {}
    this.sound.style(on)
    if (!this.touring) this.ui.notify(on ? '方块世界' : '油画世界', 1.45)
  }
  fly() {
    this.player.toggle()
    this.sound.flight(this.player.flying)
    this.ui.mode()
    this.ui.notify(this.player.flying ? '已起飞' : '返回地面', 1.3)
  }
  hover(b) {
    if (this.target === b) return
    if (this.target?.pieces)
      for (const p of this.target.pieces) {
        p.selected = false
        writePart(p)
      }
    this.target = b
    if (b?.pieces)
      for (const p of b.pieces) {
        p.selected = true
        writePart(p)
      }
    this.canvas.classList.toggle('targeted', !!b)
  }
  trace(point = center) {
    const { camera } = this.app
    this.ray.setFromCamera(point, camera)
    if (this.forest) return null
    const ray = this.ray.ray
    const hit = this.city.solids.ray(ray.origin, ray.direction, 18)
    return this.app.hummingbird?.trace(ray, hit?.d ?? 18) || hit
  }
  nearest() {
    const eye = this.app.camera.position
    let best = 8.65,
      choice = null
    for (const a of this.city.altars) {
      for (const body of [a.body, a.twin, a.perch]) {
        if (!body) continue
        const point = vec(body.x, body === a.perch ? body.y1 + 0.54 : a.center.y, body.z)
        const d = eye.distanceTo(point)
        if (d > best) continue
        const blocker = this.city.solids.ray(eye, point.sub(eye).normalize(), Math.max(0, d - 1), body)
        if (blocker && blocker.b.y1 > eye.y - 0.67) continue
        best = d
        choice = a
      }
    }
    return choice
  }
  action(point = center, interaction = false) {
    if (this.overlay || this.mount || this.intro) return
    if (this.forest) return this.forest.quest.action(point, interaction)
    if (interaction && this.byDoor()) {
      this.journey.world(true)
      return
    }
    const hit = this.trace(point)
    const near = this.nearest()
    if (interaction && near) {
      this.awaken(near)
      return
    }
    if (hit?.b.altar) {
      if (hit.d < 8.65) {
        this.awaken(hit.b.altar)
      } else this.ui.notify('再靠近图腾一些')
    } else if (hit?.b.built && !interaction) {
      this.blocks.remove(hit.b, hit.p)
    } else if (hit?.b.reward) {
      this.shatter(hit.b, hit.p)
    } else if (interaction) {
      this.ui.notify('走近头顶有金色星晶的图腾，或打开地图寻找它们')
    } else if (hit) {
      this.app.fx.debris.burst(hit.p, 0x9fb8cc, 6, 0.39)
      this.sound.ping(129, 0.45, 0.15, 0.061)
      this.ui.notify('试试星晶、陶罐、桥栏和遗迹石块', 2.4)
    }
  }
  byDoor() {
    const p = this.player.pos
    return !this.forest && Math.hypot(p.x, p.z - 62) < 8.5 && p.y < 6
  }
  turn(dx, dy, rate) {
    if (this.mount) {
      this.journey.orbit -= dx * rate
      this.journey.tilt = clamp(this.journey.tilt + dy * rate, -0.45, 0.58)
    } else this.player.look(dx * rate, dy * rate)
  }
  clearMotion() {
    this.cursor = null
    this.freePointer(false)
    this.buttons.clear()
    this.pressed = null
    this.stick = { x: 0, y: 0 }
    this.player.velocity.set(0, 0, 0)
    this.ui?.clearStick()
  }
  releaseMouse() {
    if (document.pointerLockElement === this.canvas) {
      this.releasing = true
      document.exitPointerLock()
    }
  }
  toggleLock() {
    if (this.locked) return this.releaseMouse()
    if (this.overlay || this.intro || this.touring || this.forest?.quest.aiming || this.requesting) return
    this.requesting = true
    try {
      this.canvas.requestPointerLock()?.catch(() => this.lockFailed())
    } catch {
      this.lockFailed()
    }
  }
  lockFailed() {
    if (!this.requesting) return
    this.requesting = false
    this.ui.notify('浏览器未锁定鼠标，可移动鼠标或用方向键环视')
  }
  freePointer(on) {
    this.canvas.classList.toggle('free-pointer', on)
    if (!on) this.pointer = { ...center }
  }
  mouseLook(dx, dy) {
    this.turn(dx, dy, (0.00275 * this.sensitivity) / 100)
    if (!this.mount) this.updateCamera()
  }
  setup(ui) {
    this.ui = ui
    const canvas = this.canvas,
      p = this.player
    const pressed = this.buttons
    const controlKeys = [
      'ArrowUp',
      'ArrowDown',
      'ArrowRight',
      'ArrowLeft',
      'Space',
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyQ',
      'KeyC',
      'ControlLeft',
      'ShiftLeft',
      'ShiftRight'
    ]
    window.addEventListener('keydown', e => {
      if (e.metaKey || e.altKey || e.isComposing) return
      if (e.ctrlKey && e.code !== 'ControlLeft' && e.code !== 'ControlRight' && e.code !== 'Space') return
      if (e.code !== 'KeyV' && !(this.intro === 'title' && ['Enter', 'Space'].includes(e.code)))
        this.sound.unlock()
      if (e.code === 'Escape' && !this.intro) {
        e.preventDefault()
        if (!e.repeat) {
          if (this.overlay) ui.close()
          else ui.panel('map')
        }
        return
      }
      if (this.forest?.quest.key(e) || this.journey?.key(e)) {
        e.preventDefault()
        return
      }
      if (e.code === 'KeyV' || e.code === 'KeyN') {
        if (!e.repeat) {
          if (e.code === 'KeyV') ui.volume()
          else ui.panel('music')
        }
        return
      }
      if (e.code === 'KeyT' && !e.repeat && !this.overlay) {
        this.tour(!this.touring)
        return
      }
      if (this.touring && !this.overlay && !['KeyH', 'KeyP', 'KeyB'].includes(e.code)) this.tour(false)
      if (e.code === 'Space' && isControl(document.activeElement)) return
      if (e.code === 'KeyM' || e.code === 'Slash' || e.code === 'F1') {
        e.preventDefault()
        if (!e.repeat) ui.panel(e.code === 'KeyM' ? 'map' : 'help')
        return
      }
      if (this.overlay) return
      if (controlKeys.includes(e.code)) {
        e.preventDefault()
        pressed.add(e.code)
      }
      if (e.repeat) return
      if (e.code === 'Space') p.jump()
      if (e.code === 'KeyF') this.fly()
      if (e.code === 'KeyE') this.action(this.pointer, true)
      if (e.code === 'KeyX') this.action()
      if (e.code === 'KeyR') this.rebuild()
      if (e.code === 'KeyL') this.toggleLock()
      if (e.code === 'KeyH') ui.hide(!this.hide)
      if (e.code === 'KeyP') ui.capture()
      if (e.code === 'KeyB') this.style()
      if (e.code === 'KeyZ') this.blocks.place(this.pointer)
      if (/^Digit[1-5]$/.test(e.code)) this.blocks.choose(Number(e.code.slice(-1)) - 1)
      if (e.code === 'Home') {
        e.preventDefault()
        this.teleport('bridge')
      }
    })
    window.addEventListener('keyup', e => pressed.delete(e.code))
    window.addEventListener('blur', () => this.clearMotion())
    document.addEventListener('visibilitychange', () => {
      this.clearMotion()
      this.sound.visibility()
    })
    document.addEventListener('pointerlockchange', () => {
      const wasLocked = this.locked
      this.locked = document.pointerLockElement === canvas
      this.requesting = false
      this.cursor = null
      this.freePointer(false)
      if (this.locked) {
        if (this.overlay || this.intro || this.touring || this.forest?.quest.aiming) this.releaseMouse()
        else ui.notify('中央十字瞄准 · Esc 打开菜单', 1.8)
      } else {
        // Browsers can consume Escape themselves before dispatching keydown.
        if (wasLocked && !this.releasing && !this.overlay && !this.intro) {
          ui.panel('map')
          ui.restoreLock = true
        }
        this.releasing = false
      }
    })
    document.addEventListener('pointerlockerror', () => this.lockFailed())
    document.addEventListener('mousemove', e => {
      if (this.locked && !this.overlay && !this.intro && !this.touring && !this.forest?.quest.aiming)
        this.mouseLook(e.movementX, e.movementY)
    })
    const unlock = e => {
      if (!e.target.closest?.('#volume, #mix-master, #begin')) this.sound.unlock()
    }
    document.addEventListener('pointerdown', unlock, { capture: true })
    document.addEventListener('touchend', unlock, { capture: true, passive: true })
    const coords = e => ({ x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 })
    canvas.addEventListener('pointerdown', e => {
      if (this.overlay || this.intro || this.pressed) return
      const mouse = e.pointerType === 'mouse'
      const direct = !mouse || (!this.locked && (e.altKey || this.forest?.quest.aiming))
      if (e.button === 2) {
        e.preventDefault()
        if (!this.forest && !this.mount) this.blocks.place(direct ? coords(e) : center)
        return
      }
      if (e.button !== 0) return
      if (this.touring) {
        this.tour(false)
        return
      }
      canvas.focus({ preventScroll: true })
      if (mouse) {
        if (!direct && !this.locked) this.toggleLock()
        const at = direct ? coords(e) : center
        if (this.blocks.active) this.blocks.place(at)
        else this.action(at)
        return
      }
      this.pressed = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false }
      canvas.setPointerCapture(e.pointerId)
    })
    // Hover is the default. Reset the reference at UI boundaries to avoid snapping
    // after selecting a destination or moving back into the window.
    canvas.addEventListener('pointermove', e => {
      if (this.overlay || this.touring || this.intro) return
      if (this.locked) return
      const a = this.pressed
      if (a && a.id !== e.pointerId) return
      if (e.pointerType === 'mouse') {
        const last = this.cursor
        this.cursor = { x: e.clientX, y: e.clientY }
        if (e.altKey || this.forest?.quest.aiming) this.pointer = coords(e)
        else if (last) this.mouseLook(e.clientX - last.x, e.clientY - last.y)
        return
      }
      if (!a) return
      const dx = e.clientX - a.x,
        dy = e.clientY - a.y
      if (!a.dragging && Math.hypot(dx, dy) < 4) return
      if (!this.forest?.quest.aiming) this.turn(dx, dy, 0.0044)
      a.x = e.clientX
      a.y = e.clientY
      a.dragging = true
      this.pointer = { ...center }
    })
    window.addEventListener('keydown', e => {
      if (!this.locked && !this.overlay && e.key === 'Alt') {
        this.freePointer(true)
        if (this.cursor) this.pointer = coords({ clientX: this.cursor.x, clientY: this.cursor.y })
      }
    })
    window.addEventListener('keyup', e => {
      if (e.key === 'Alt') this.freePointer(false)
    })
    canvas.addEventListener('pointerup', e => {
      if (e.pointerId !== this.pressed?.id) return
      if (!this.pressed.dragging && !this.overlay) {
        if (this.blocks.active) this.blocks.place(coords(e))
        else this.action(coords(e))
      }
      this.pressed = null
      if (e.pointerType === 'touch') this.pointer = { ...center }
    })
    canvas.addEventListener('pointercancel', () => {
      this.pressed = null
    })
    canvas.addEventListener('pointerleave', () => {
      this.cursor = null
      if (!this.pressed) this.pointer = { ...center }
    })
    canvas.addEventListener('contextmenu', e => e.preventDefault())
  }
  updateCamera() {
    const { camera, clock } = this.app,
      p = this.player
    const shake = this.vibration * 0.275
    camera.position.set(
      p.pos.x + shake * Math.sin(clock.value * 146),
      p.eyeY + shake * Math.cos(clock.value * 136),
      p.pos.z
    )
    camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ')
    camera.updateMatrixWorld()
  }
  update(dt) {
    const { player: p, buttons: keys, app } = this
    if (this.forest?.quest.aiming) {
      this.ui.tick(dt)
      return
    }
    if (this.intro || this.mount) {
      this.journey.advance(dt)
      return
    }
    if (this.touring) {
      this.tourTime += dt
      const view = route(this.tourTime)
      p.pos.set(view.x, view.y, view.z)
      p.pitch = view.pitch
      p.yaw = view.yaw
      if (this.tourTime >= DURATION) this.tour(false)
      this.updateCamera()
    } else if (!this.overlay) {
      const k = code => Number(keys.has(code))
      p.look((k('ArrowRight') - k('ArrowLeft')) * dt * 1.58, (k('ArrowDown') - k('ArrowUp')) * dt * 1.43)
      const input = {
        forward: k('KeyW') - k('KeyS') - this.stick.y,
        right: k('KeyD') - k('KeyA') + this.stick.x,
        up: clamp(k('Space') - k('KeyQ') - k('KeyC') - k('ControlLeft'), -1, 1),
        fast: k('ShiftLeft') || k('ShiftRight')
      }
      p.update(dt, input, hard => this.sound.step(hard, p.water))
      this.vibration = Math.max(0, this.vibration - dt)
      this.updateCamera()
      this.elapsed += dt
      this.guideTime -= dt
      if (this.guideTime <= 0) {
        const at = this.trace(this.pointer)?.b
        this.hover(at && (at.reward || at.altar || at.built) && !this.blocks.active ? at : null)
        this.near = this.forest ? null : this.nearest()
        this.guideTime = 0.073
      }
      if (!this.forest)
        for (const [i, g] of this.city.gates.entries()) {
          if (g.collected || !p.flying || app.camera.position.distanceToSquared(g.p) > g.r * g.r) continue
          const v = app.camera.position.clone().sub(g.p)
          if (Math.abs(Math.sin(g.angle) * v.x + Math.cos(g.angle) * v.z) > 1.35) continue
          this.setGate(i, true)
          p.boost = 1.13
          this.app.fx.debris.burst(g.p, 0x65ffe0, 51, 1.44, true)
          this.ui.notify('穿过星环  ·  星屑 +6', 2.32)
          this.sound.gate()
          this.save()
        }
    }
    if (this.forest) {
      this.ui.tick(dt)
      return
    }
    if (!this.overlay) this.sound.travel()
    this.blocks.preview(this.pointer)
    if (app.field.dirty) app.field.repaint()
    if (this.dirtyShadow) {
      app.shadow.draw(app.renderer, app.cityScene)
      this.dirtyShadow = false
      app.lakeDirty = true
    }
    if (this.count === 5) app.festival.value = Math.min(1, app.festival.value + dt * 0.34)
    this.ui.tick(dt)
  }
}
