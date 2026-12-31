import * as T from 'three'
import { clamp, TAU, vec } from './core.js'
import { inks } from './hollows.js'

const varieties = ['绯霞莲', '碧光菇', '铃兰灯']
const $ = id => document.getElementById(id)

// Keep the seed ledger separate from spending. Reclaiming a planted seed never
// destroys collection progress or invalidates an already earned story petal.
export class Garden {
  constructor(quest, height) {
    this.quest = quest
    this.height = height
    this.species = 0
    this.mesh = new T.InstancedMesh(
      new T.SphereGeometry(0.5, 7, 5),
      new T.MeshLambertMaterial({ emissive: 0x190b2d }),
      240 * 17
    )
    this.mesh.frustumCulled = false
    quest.f.scene.add(this.mesh)
    this.obj = new T.Object3D()
    this.color = new T.Color()
    $('hud').insertAdjacentHTML(
      'beforeend',
      '<div id="planting"><button id="species" title="切换花种 1–3"></button><button id="plant" title="在面前种下星籽 Z">种下</button><button id="dig" title="收回上一株 R">收回</button></div>'
    )
    $('species').onclick = () => this.select((this.species + 1) % 3)
    $('plant').onclick = () => this.sow()
    $('dig').onclick = () => this.undo()
    this.select(0)
    this.redraw()
  }
  get beds() {
    return this.quest.state.beds
  }
  select(i) {
    this.species = i
    $('species').textContent = varieties[i] + '  ↻'
    $('species').style.color = ['#ff9caa', '#70ffec', '#ffce7a'][i]
  }
  sow() {
    const q = this.quest,
      g = q.g,
      p = g.player
    if (this.beds.length >= q.state.pods.length) return g.ui.notify('先击碎一枚星荚，取得星籽')
    const x = p.pos.x - 2.85 * Math.sin(p.yaw),
      z = p.pos.z - 2.85 * Math.cos(p.yaw),
      y = this.height(x, z)
    if (
      p.flying ||
      Math.abs(x) > 103 ||
      Math.abs(z) > 103 ||
      y < -0.68 ||
      p.solids.blocked(x, y + 0.1, z, 0.47, 1.7)
    )
      return g.ui.notify('请在林中空地上播种')
    if (this.beds.some(([u, v]) => Math.hypot(x - u, z - v) < 1.16))
      return g.ui.notify('离上一株远一点，给它留点阳光')
    this.beds.push([x, z, this.species])
    this.growing.set(this.beds.length - 1, 0)
    q.art.burst(vec(x, y + 0.35, z), inks[this.species])
    g.sound.ping(360, 2.4, 0.54, 0.09)
    q.save()
    this.controls()
    g.ui.notify('种下' + varieties[this.species] + '　·　已栽种 ' + this.beds.length + ' 株')
  }
  undo() {
    if (!this.beds.length) return this.quest.g.ui.notify('还没有种下星籽')
    this.beds.pop()
    this.quest.g.sound.ping(612, 0.38, 0.37, 0.09)
    this.quest.g.ui.notify('收回一颗星籽')
    this.quest.save()
    this.redraw()
  }
  controls() {
    $('planting').hidden = !this.quest.state.pods.length
    $('dig').hidden = !this.beds.length
    $('plant').textContent = '种下 ' + (this.quest.state.pods.length - this.beds.length)
  }
  redraw() {
    this.controls()
    this.growing = new Map()
    this.beds.forEach((_, i) => this.draw(i, 1))
    this.upload()
  }
  draw(i, k) {
    const [x, z, j] = this.beds[i],
      y = this.height(x, z)
    const c = inks[j],
      h = [1.1, 1.48, 2.42][j]
    let idx = i * 17
    const part = (u, v, w, a, b, d, col, rx = 0, ry = 0, rz = 0) => {
      const obj = this.obj
      obj.position.set(x + u * k, y + v * k, z + w * k)
      obj.rotation.set(rx, ry, rz, 'YXZ')
      obj.scale.set(a * k, b * k, d * k)
      obj.updateMatrix()
      this.mesh.setMatrixAt(idx, obj.matrix)
      this.mesh.setColorAt(idx++, this.color.set(col).multiplyScalar(1.65))
    }
    part(0, h / 2, 0, 0.13, h + 0.07, 0.13, 0x51b98c)
    for (let n = 0; n < 6; n++) part(0, 0.21, 0, 0.41, 0.23, 1.48, 0x17ce89, -0.55, (n * TAU) / 6)
    part(0, h, 0, j === 1 ? 1.57 : 0.63, j === 1 ? 0.85 : 0.68, j === 1 ? 1.57 : 0.65, j === 0 ? 0xffd333 : c)
    for (let n = 0; n < 9; n++) {
      const a = (n * TAU) / 9,
        r = j === 1 ? 0.61 : 0.46
      part(
        r * Math.sin(a),
        h + (j === 1 ? 0.21 : j === 0 ? 0.14 : -0.33),
        r * Math.cos(a),
        j === 1 ? 0.18 : 0.36,
        j === 2 ? 0.84 : 0.17,
        j === 1 ? 0.18 : 0.83,
        j === 1 ? 0xeefdee : c,
        -0.38,
        a
      )
    }
  }
  upload() {
    this.mesh.count = this.beds.length * 17
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
  update(dt) {
    if (!this.growing.size) return
    for (const [i, t] of this.growing) {
      const k = clamp(t + dt * 0.57, 0, 1)
      this.draw(i, k * k * (3 - 2 * k))
      if (k === 1) this.growing.delete(i)
      else this.growing.set(i, k)
    }
    this.upload()
  }
}
