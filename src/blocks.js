import * as T from 'three'
import { CEILING, EDGE, EYE, PLACES, SEA, vec } from './core.js'
import { compose, createBatch, writePart } from './paint.js'

export const materials = [
  { name: '青玉', color: 0x16ad9e, glow: 0.25 },
  { name: '日金', color: 0xf4ab3d, glow: 0.46 },
  { name: '夜石', color: 0x384775, glow: 0.08 },
  { name: '回纹石', color: 0xffffff, glow: 0.25, style: 2 },
  { name: '星晶', color: 0x63f8ff, glow: 0.89 }
]
const CAP = 512
const round = n => Math.round(n * 1000) / 1000

function occupied(x, y, z, person) {
  return (
    Math.abs(person.x - x) < 0.82 &&
    Math.abs(person.z - z) < 0.82 &&
    y + 0.998 > person.y &&
    y < person.y + EYE + 0.128
  )
}
function overlap(x, y, z, o) {
  return (
    x + 0.499 > o.x0 &&
    x - 0.499 < o.x1 &&
    z + 0.499 > o.z0 &&
    z - 0.499 < o.z1 &&
    y + 0.999 > o.y0 &&
    y + 0.001 < o.y1
  )
}

// Placement uses the face actually touched by the ray. Surface level can be fractional
// on steps and on the floating island. Neighbours snap to the same lattice.
export function site(hit) {
  if (!hit) return null
  const { p, b } = hit
  if (b.altar || b.reward) return null
  let x = Math.round(p.x),
    z = Math.round(p.z),
    y
  if (Math.abs(p.y - b.y1) < 0.00001) y = b.y1
  else if (Math.abs(p.y - b.y0) < 0.00001) y = b.y0 - 1
  else {
    y = b.built ? b.y0 : Math.floor(p.y)
    if (Math.abs(p.x - b.x0) < 0.00001) x = Math.floor(b.x0 - 0.499)
    else if (Math.abs(p.x - b.x1) < 0.00001) x = Math.ceil(b.x1 + 0.499)
    else if (Math.abs(p.z - b.z0) < 0.00001) z = Math.floor(b.z0 - 0.499)
    else z = Math.ceil(b.z1 + 0.499)
  }
  return [x + 0, round(y) + 0, z + 0]
}
export class Blocks {
  constructor(game) {
    this.game = game
    const { mat, cityScene, scene } = game.app
    this.items = []
    this.mesh = createBatch('box', mat, CAP)
    this.mesh.name = 'Built blocks'
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    cityScene.add(this.mesh)
    this.slot = 0
    this.active = false
    const edges = new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1))
    this.outline = new T.LineSegments(
      edges,
      new T.LineBasicMaterial({
        color: 0xafffed,
        transparent: true,
        opacity: 0.91,
        depthWrite: false
      })
    )
    this.outline.visible = false
    scene.add(this.outline)
  }
  get enabled() {
    return !this.game.forest && this.game.app.voxels.on
  }
  choose(slot) {
    if (!this.enabled || !materials[slot]) return
    this.slot = slot
    this.game.ui.palette()
    this.game.save()
  }
  toggle(on = !this.active) {
    this.active = on && this.enabled
    this.outline.visible = false
    this.game.ui.palette()
    if (this.active)
      this.game.ui.notify(
        this.game.ui.touch ? '点按石面放置方块，点「完成」退出' : '点击石面放置方块，按 Esc 退出',
        2.2
      )
    else if (this.game.ui && !this.game.overlay && this.game.ui.noticeTime > 0) this.game.ui.noticeTime = 0
  }
  valid(x, y, z, initial = false) {
    if (!Number.isInteger(x) || !Number.isInteger(z) || !Number.isFinite(y)) return false
    if (
      this.items.length >= CAP ||
      Math.max(Math.abs(x), Math.abs(z)) > EDGE - 1 ||
      y < SEA - 0.001 ||
      y > CEILING - 1
    )
      return false
    if (!initial && occupied(x, y, z, this.game.player.pos)) return false
    if (PLACES.some(p => occupied(x, y, z, p))) return false
    let free = true
    this.game.city.solids.nearby(x, z, 0.71, b => {
      if (overlap(x, y, z, b)) free = false
    })
    return free
  }
  conflict(b) {
    return this.items.some(m => overlap(m.x, m.y0, m.z, b))
  }
  candidate(point) {
    const hit = this.game.trace(point)
    if (hit) return site(hit)
    // The lake is walkable but has no solid box. A block on it makes a quay.
    const ray = this.game.ray.ray
    const d = (SEA - ray.origin.y) / ray.direction.y
    if (d >= 0 && d <= 18) {
      const p = ray.at(d, vec())
      return [Math.round(p.x) + 0, SEA, Math.round(p.z) + 0]
    }
    return null
  }
  preview(point) {
    this.outline.visible = false
    if (!this.active || this.game.overlay || this.game.hide || this.game.touring || this.game.app.picture)
      return
    const s = this.candidate(point)
    if (!s || !this.valid(...s)) return
    this.outline.position.set(s[0], s[1] + 0.5, s[2])
    this.outline.visible = true
  }
  place(point) {
    const g = this.game
    if (!this.enabled || g.touring || g.overlay || g.mount || g.intro) return
    if (this.items.length >= CAP) {
      g.ui.notify('已放置 512 块，拆下一块再继续')
      return
    }
    const s = this.candidate(point)
    if (!s) {
      g.ui.notify('瞄准近处的地面、石墙或方块')
      return
    }
    if (!this.valid(...s)) {
      g.ui.notify('这里放不下，换一个位置试试')
      return
    }
    const b = this.add(...s, this.slot)
    g.hover(null)
    g.app.fx.debris.burst(vec(b.x, b.y, b.z), b.color, 10, 0.51)
    g.sound.place(this.slot, g.sound.pan(b))
    g.save()
  }
  add(x, y, z, slot) {
    const g = this.game,
      m = materials[slot]
    const piece = {
      mesh: this.mesh,
      i: this.items.length,
      visible: true,
      glow: m.glow,
      style: m.style || 0,
      seed: Math.abs((x * 0.236 + z * 0.533 + y * 0.119) % 1),
      color: m.color,
      m: compose(new T.Matrix4(), x, y + 0.5, z, 0.995, 0.995, 0.995, 0)
    }
    const b = g.city.solids.add(x, y + 0.5, z, 1, 1, 1, {
      name: m.name,
      built: true,
      pieces: [piece],
      slot,
      color: m.color
    })
    if (m.glow > 0.8) b.lamp = g.app.field.stamp(x, y + 0.5, z, 2.8, 0x2addff, 0.47)
    this.items.push(b)
    this.mesh.count = this.items.length
    writePart(piece)
    g.dirtyShadow = true
    if (b.lamp) g.app.field.texture.needsUpdate = true
    return b
  }
  remove(b, point) {
    if (!b?.built || b.disabled) return
    const g = this.game
    g.hover(null)
    const last = this.items.pop()
    if (last !== b) {
      const i = b.pieces[0].i
      this.items[i] = last
      last.pieces[0].i = i
      writePart(last.pieces[0])
    }
    this.mesh.count = this.items.length
    g.city.solids.remove(b)
    if (b.lamp) {
      const f = g.app.field
      f.brushes.splice(f.brushes.indexOf(b.lamp), 1)
      f.dirty = true
    }
    g.dirtyShadow = true
    if (point) {
      g.app.fx.debris.burst(point, b.color, 29, 1.01)
      g.sound.shatter(b, g.sound.pan(b))
      g.save()
    }
  }
  clear() {
    while (this.items.length) this.remove(this.items.at(-1))
    this.toggle(false)
  }
  save() {
    return this.items.map(b => [b.x, round(b.y0), b.z, b.slot])
  }
  load(blocks, slot) {
    if (Number.isInteger(slot) && materials[slot]) this.slot = slot
    if (!Array.isArray(blocks)) return
    for (const entry of blocks.slice(0, CAP)) {
      if (!Array.isArray(entry)) continue
      const [x, y, z, i] = entry
      if (Number.isInteger(i) && materials[i] && this.valid(x, y, z, true)) this.add(x, y, z, i)
    }
  }
}
