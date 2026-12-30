import * as T from 'three'
import { Builder, compose, writePart } from './paint.js'
import { alternateGeometry } from './lattice.js'
import { vec } from './core.js'

const size = vec(),
  position = vec(),
  rot = new T.Quaternion()

// Most of the built environment is masonry. Subdivide individual paving slabs, walls,
// stairs and columns in their local frame. Keep large buried structural cores merged.
function masonry(p, add) {
  const { x: w, y: h, z: d } = size
  const nx = Math.max(1, Math.round(w / 0.91)),
    ny = Math.max(1, Math.round(h / 0.91)),
    nz = Math.max(1, Math.round(d / 0.91))
  const volume = nx * ny * nz
  if (p.style !== 0 || volume <= 1 || volume > 46 || (h < 0.12 && (w > 3 || d > 3))) {
    add('box', p.m)
    return
  }
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++)
      for (let k = 0; k < nz; k++) {
        const m = compose(
          new T.Matrix4(),
          (i + 0.5) / nx - 0.5,
          (j + 0.5) / ny - 0.5,
          (k + 0.5) / nz - 0.5,
          (nx > 1 ? 0.997 : 1) / nx,
          (ny > 1 ? 0.997 : 1) / ny,
          (nz > 1 ? 0.997 : 1) / nz,
          0
        )
        add('box', m.premultiply(p.m), p.style, (p.seed + i * 0.372 + j * 0.771 + k * 0.19) % 1)
      }
}

// Project the growing axis onto a cubic lattice. A slanted leaf becomes a staircase in
// world space. Taper at the tip, overlap the steps, and let the body retain its colour.
function sprout(p, add) {
  const { x: w, y: h, z: d } = size
  const mineral = p.kind === 'cut'
  const tree = p.kind === 'cypress'
  const count = tree ? 4 : mineral || (p.glow > 0.2 && h > 1) ? 6 : h > 0.72 ? 4 : 2
  const e = p.m.elements
  const major = Math.max(Math.abs(e[4]), Math.abs(e[5]), Math.abs(e[6]))
  const pitch = major / count
  const snap = (v, axis) => (Math.abs(axis) === major ? v : Math.round(v / pitch) * pitch)
  for (let j = 0; j < count; j++) {
    const f = (j + 0.5) / count
    const arch = tree ? f * f * 0.23 : 0
    const bend = mineral || tree ? 0 : Math.max(0, f - 0.5) * 0.55
    const x = position.x + snap(e[4] * (f - 0.5) + e[0] * arch + e[8] * bend, e[4])
    const y = position.y + snap(e[5] * (f - 0.5) + e[1] * arch + e[9] * bend, e[5])
    const z = position.z + snap(e[6] * (f - 0.5) + e[2] * arch + e[10] * bend, e[6])
    const r = tree
      ? [1, 0.92, 0.68, 0.38][j]
      : mineral
        ? [0.67, 0.93, 1, 0.97, 0.78, 0.43][j]
        : 0.49 + 0.51 * Math.sin(Math.PI * f)
    const a = (tree || mineral ? w : Math.max(w, d * 0.43)) * r
    const c = (tree || mineral ? d : Math.max(w * 0.84, d * 0.52)) * r
    const block = (axis, s) => Math.max((Math.abs(axis) / count) * 1.018, s)
    const sx = block(e[4], a),
      sy = block(e[5], Math.min(a, c) * 0.94),
      sz = block(e[6], c)
    add('box', compose(new T.Matrix4(), x, y, z, sx, sy, sz, 0), p.style, (p.seed + 0.31 * j) % 1)
  }
}
function emit(p, builder) {
  p.m.decompose(position, rot, size)
  const cells = (p.cells = [])
  function add(kind, m, style = p.style, seed = p.seed) {
    const piece = { m, kind, style, seed, color: p.color, glow: p.glow, selected: p.selected, visible: true }
    builder.parts.push(piece)
    cells.push(piece)
  }
  if (p.kind === 'box') masonry(p, add)
  else if (['blade', 'cypress', 'cut'].includes(p.kind)) sprout(p, add)
  else if (
    p.kind === 'rock' ||
    p.kind === 'bud' ||
    p.kind === 'urn' ||
    (p.kind === 'gem' && p.glow < 1 && size.y > size.x * 1.25)
  ) {
    add(p.kind, compose(new T.Matrix4(), position.x, position.y, position.z, size.x, size.y, size.z, 0))
  } else if (p.kind === 'cylinder' && Math.abs(p.m.elements[5]) / size.y > 0.99) {
    // Pot bands and braziers have square sides and a projecting rim.
    add(
      'box',
      compose(new T.Matrix4(), position.x, position.y, position.z, size.x * 1.07, size.y, size.z * 1.07, 0)
    )
  } else add(p.kind, p.m)
}

export class VoxelWorld {
  constructor(app) {
    this.app = app
    this.on = false
    this.group = new T.Group()
    this.group.name = 'Block city'
    this.group.visible = false
    this.oil = new Set()
    this.swaps = []
    this.ready = false
  }
  prepare() {
    if (this.ready) return
    const { mat, city, scene, cityScene } = this.app
    const builder = new Builder(this.group, mat)
    const moving = new Set(city.wheel.parts)
    for (const p of city.parts) {
      if (moving.has(p)) continue
      this.oil.add(p.mesh)
      emit(p, builder)
    }
    // The serpent, the birds, the solar stone and the orbiting jewels have live joints.
    scene.traverse(mesh => {
      if (mesh.isInstancedMesh && mesh.material === mat && !this.oil.has(mesh)) {
        const swap = alternateGeometry(mesh)
        if (swap) this.swaps.push(swap)
      }
    })
    builder.build()
    this.cells = 0
    this.group.children.forEach(mesh => {
      alternateGeometry(mesh)?.(true)
      this.cells += mesh.count * (mesh.geometry.userData.volume ?? 1)
      mesh.computeBoundingSphere()
      mesh.boundingSphere.radius += 3
    })
    // Compute bounds with every stone present even when the save contains prior damage.
    // Restoring a distant object must never leave it outside its batch's culling sphere.
    for (const part of city.parts) if (part.cells && !part.visible) writePart(part)
    this.instances = builder.parts.length
    cityScene.add(this.group)
    this.ready = true
  }
  set(on) {
    if (this.on === on) return
    if (on) this.prepare()
    this.on = on
    this.app.blocky.value = on
    for (const mesh of this.oil) mesh.visible = !on
    this.group.visible = on
    for (const fn of this.swaps) fn(on)
    this.app.sky.switch(on)
    this.app.game.dirtyShadow = true
    this.app.lakeDirty = true
  }
}
