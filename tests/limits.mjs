import { session } from './session.mjs'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
const { page, browser, errors } = await session(1280, 800)
const run = fn => page.evaluate(fn)
try {
  const count = () =>
    run(() => [art.city.solids.blocks.length, art.city.solids.cells.size, art.field.brushes.length])
  const base = await count()
  await page.click('#voxel')
  const destructive = await run(() => {
    const g = art.game
    const b = art.city.breakables.find(b => b.name === '星晶' && Math.abs(b.x + 2.73) < 0.01)
    g.shatter(b, art.camera.position.clone().set(b.x, b.y, b.z))
    const model = g.blocks
    if (!model.valid(-3, 0, 27)) throw new Error('Unable to occupy vacated site')
    const substitute = model.add(-3, 0, 27, 4)
    g.rebuild()
    const refused = b.disabled && g.score === 5
    model.remove(substitute)
    g.rebuild()
    const returned = !b.disabled && g.score === 0
    const visible = p => {
      const k = p.i * 16,
        m = p.mesh.instanceMatrix.array
      return m[k] !== 0 || m[k + 1] !== 0 || m[k + 2] !== 0
    }
    let tested = 0
    const broken = art.city.breakables.filter(b => {
      g.setStone(b, false)
      const parts = b.pieces.flatMap(p => [p, ...p.cells])
      tested += parts.length
      const disabled = b.disabled && !parts.some(visible) && !b.halo?.visible && !b.brush?.enabled
      g.setStone(b, true)
      return !disabled || b.disabled || !parts.every(visible)
    })
    return { refused, returned, tested, objects: art.city.breakables.length, errors: broken.map(b => b.id) }
  })
  assert(destructive.refused && destructive.returned)
  assert.deepEqual(destructive.errors, [])
  console.log(
    '✓ Tested all original breakable assemblies in both representations and conflicting restorations',
    destructive
  )
  const full = await run(() => {
    const g = art.game,
      build = g.blocks
    for (let z = -100; z < 100 && build.items.length < 512; z++)
      for (let x = -100; x <= 100; x++) {
        if (build.valid(x, -1.12, z)) build.add(x, -1.12, z, build.items.length % 5)
      }
    g.save()
    return {
      capacity: build.items.length,
      visible: build.mesh.count,
      rejected: !build.valid(0, 0, 26),
      bytes: localStorage.getItem('night.city.3').length
    }
  })
  assert.deepEqual([full.capacity, full.visible, full.rejected], [512, 512, true])
  const totals = await count()
  await page.reload()
  await page.waitForFunction(() => document.body.dataset.ready === 'true')
  assert.deepEqual(await count(), totals)
  assert.equal(await run(() => art.game.blocks.items.length), 512)
  assert(
    await run(() => {
      const g = art.game
      for (let j = 0; j < 111; j++) g.blocks.remove(g.blocks.items[(j * 167) % g.blocks.items.length])
      return g.blocks.items.length === 401 && g.blocks.items.every((b, i) => b.pieces[0].i === i && !b.disabled)
    })
  )
  await run(() => art.game.reset())
  assert.deepEqual(await count(), base)
  console.log(
    '✓ 512 user blocks can be saved offline, reopened, partially dismantled and reset without residual colliders or lights',
    full
  )
  const landings = await run(() => {
    const g = art.game
    return ['bridge', 'wind', 'sun', 'bird', 'cat', 'eagle', 'arch', 'north', 'vortex'].map(id => {
      g.teleport(id, true)
      const p = art.player.pos,
        s = art.city.solids
      const floor = s.floor(p.x, p.z, p.y + 0.01)
      return { id, blocked: s.blocked(p.x, p.y, p.z), flying: art.player.flying, gap: p.y - floor }
    })
  })
  assert(
    landings.every(
      t => !t.blocked && (t.id === 'vortex' ? t.flying && t.gap > 20 : !t.flying && Math.abs(t.gap) < 0.01)
    )
  )
  assert.deepEqual(errors, [])
  console.log('✓ Eight safe standing destinations and one safe flying approach')
  await writeFile('checks/limits.json', JSON.stringify({ destructive, full, landings }, null, 2))
} finally {
  await browser.close()
}
