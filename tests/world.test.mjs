import test from 'node:test'
import assert from 'node:assert/strict'
import { Solids, Walker, SEA, EYE, vec, SPAWN } from '../src/core.js'

test('A high floating island has a walkable underside and a landable upper face', () => {
  const s = new Solids()
  s.add(0, 10, 0, 5, 1, 5)
  const p = new Walker(s)
  p.warp({ ...SPAWN, z: 0, y: SEA })
  p.toggle()
  for (let i = 0; i < 190; i++) p.update(0.01, { up: 1 })
  assert(Math.abs(p.pos.y - (9.5 - EYE - 0.13)) < 0.01)
  p.pos.set(0, 26, 0)
  p.toggle()
  for (let i = 0; i < 300; i++) p.update(0.01, {})
  assert.equal(p.pos.y, 10.5)
})
test('Disabling a block clears physics and the ray behind it hits the next stone', () => {
  const s = new Solids()
  const a = s.add(0, 1, 3, 1, 2, 1),
    b = s.add(0, 1, -1, 2, 2, 1)
  const p = vec(0, 1, 6),
    dir = vec(0, 0, -1)
  assert.equal(s.ray(p, dir).b, a)
  assert.equal(s.blocked(0, 0, 3), true)
  a.disabled = true
  assert.equal(s.ray(p, dir).b, b)
  assert.equal(s.blocked(0, 0, 3), false)
})
test('A held jump key does not create a second jump', () => {
  const s = new Solids()
  s.add(0, -0.5, 34, 16, 1, 16)
  const p = new Walker(s)
  p.jump()
  let apex = 0
  for (let i = 0; i < 150; i++) {
    p.update(0.01, { up: 1 })
    apex = Math.max(apex, p.pos.y)
    if (i > 90) assert.equal(p.pos.y, 0)
  }
  assert(apex > 1.1 && apex < 1.45)
})
test('Walking, running and flying stop against a wall even on a 12 fps update', () => {
  const s = new Solids()
  s.add(0, -0.5, 20, 16, 1, 35)
  s.add(0, 35, 27, 12, 70, 0.15)
  for (const fly of [true, false]) {
    const p = new Walker(s)
    p.pitch = 0
    if (fly) p.toggle()
    for (let i = 0; i < 38; i++) p.update(0.08, { forward: 1, fast: true })
    assert(p.pos.z >= 27.38 && p.pos.z < 27.53)
  }
})
