import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { blockShape, surface } from '../src/lattice.js'
import { Solids, vec } from '../src/core.js'

function volumeAndWinding(g) {
  const read = (name, i) => new T.Vector3().fromBufferAttribute(g.attributes[name], g.index.getX(i))
  let v = 0
  for (let i = 0; i < g.index.count; i += 3) {
    const a = read('position', i),
      b = read('position', i + 1),
      c = read('position', i + 2)
    const n = b.clone().sub(a).cross(c.clone().sub(a))
    assert(n.dot(read('normal', i)) > 0)
    v += a.dot(b.cross(c)) / 6
  }
  return v
}

test('A solid lattice collapses to six quads, with no internal surfaces', () => {
  const g = surface([17, 8, 13], () => true)
  assert.equal(g.index.count, 36)
  assert.equal(g.userData.volume, 17 * 8 * 13)
  assert(Math.abs(volumeAndWinding(g) - 1) < 1e-6)
})
test('Empty pockets, seams and exposed faces conserve the exact occupied volume', () => {
  const cells = surface([9, 12, 5], (x, y, z, i, j, k) => (i + j + k) % 3 && (j !== 6 || k === 2))
  assert(Math.abs(volumeAndWinding(cells) - cells.userData.volume / (9 * 12 * 5)) < 1e-6)
  for (const name of [
    'disc',
    'ring',
    'gem',
    'cylinder',
    'cone',
    'bowl',
    'blade',
    'rock',
    'cut',
    'urn',
    'cypress'
  ]) {
    const g = blockShape(name)
    assert(volumeAndWinding(g) > 0)
    assert.equal(g, blockShape(name))
    assert(g.attributes.uv.array.every(v => v >= 0 && v <= 1))
  }
})
test('The centre of a star ring is open for flight and the calendar is solid', () => {
  const ray = new T.Raycaster(vec(0, 0, 1), vec(0, 0, -1))
  const ring = new T.Mesh(blockShape('ring'))
  const disc = new T.Mesh(blockShape('disc'))
  assert.equal(ray.intersectObject(ring).length, 0)
  assert(ray.intersectObject(disc).length > 0)
  ray.ray.origin.x = 0.48
  assert(ray.intersectObject(ring).length > 0)
})
test('Repeated construction on cell boundaries does not leak physics entries', () => {
  const s = new Solids()
  const base = s.add(0, -0.5, 0, 32, 1, 32)
  const original = s.cells.size
  for (let x = -50; x < 50; x += 4) {
    const b = s.add(x, 1, x, 1, 2, 1)
    assert.equal(s.floor(x, x), 2)
    s.remove(b)
    s.remove(b)
    assert(!s.blocked(x, 0, x))
  }
  assert.deepEqual(s.blocks, [base])
  assert.equal(s.cells.size, original)
})
