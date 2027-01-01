import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { session } from './session.mjs'
await mkdir('checks', { recursive: true })
const report = []
const ok = (test, data = null) => {
  console.log('✓', test, data ?? '')
  report.push({ test, data })
}

async function desktop() {
  const { browser, page, errors } = await session()
  const run = (fn, arg) => page.evaluate(fn, arg)
  const key = k => page.keyboard.press(k)
  const wait = t => page.waitForTimeout(t)
  const until = (fn, timeout = 6000) => page.waitForFunction(fn, null, { timeout })
  const shot = name => page.screenshot({ path: 'checks/' + name + '.png' })
  const hit = async (x, y, z, button = 'right') => {
    const [a, b] = await run(
      ([x, y, z]) => {
        const v = art.player.pos.clone().set(x, y, z).project(art.camera)
        return [((v.x + 1) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2]
      },
      [x, y, z]
    )
    assert(a > 0 && a < 1440 && b > 0 && b < 900, 'target inside viewport')
    assert.equal(await run(([a, b]) => document.elementFromPoint(a, b).id, [a, b]), 'world')
    await page.keyboard.down('Alt')
    await page.mouse.click(a, b, { button })
    await page.keyboard.up('Alt')
  }
  const inventory = () => run(() => art.game.blocks.save())
  try {
    assert.equal(await run(() => art.voxels.on), false)
    await shot('oil-bridge')
    const first = await run(() => [art.city.solids.blocks.length, art.field.brushes.length])
    await page.keyboard.down('Alt')
    await page.mouse.click(455, 639)
    await page.keyboard.up('Alt')
    await until(() => art.game.score === 5)
    await wait(280)
    const pos = () =>
      run(() => [
        ...art.player.pos.toArray(),
        art.player.yaw,
        art.player.pitch,
        art.player.flying,
        art.game.score
      ])
    const before = await pos()
    const t = Date.now()
    await page.locator('#voxel').click()
    await until(() => art.voxels.on && !art.game.dirtyShadow)
    const styleTime = Date.now() - t
    assert.deepEqual(await pos(), before)
    assert.equal(await page.locator('#voxel').getAttribute('aria-pressed'), 'true')
    const vox = await run(() => {
      const v = art.voxels,
        b = art.game.history[0][0],
        cells = b.pieces.flatMap(p => p.cells)
      return {
        oilHidden: [...v.oil].every(m => !m.visible),
        active: v.group.visible,
        instances: v.instances,
        volume: v.cells,
        disabled: b.disabled,
        removed: cells.every(
          c => c.mesh.instanceMatrix.array[c.i * 16 + 15] === 1 && c.mesh.instanceMatrix.array[c.i * 16] === 0
        ),
        descendants: cells.length
      }
    })
    assert(
      vox.oilHidden &&
        vox.active &&
        vox.disabled &&
        vox.removed &&
        vox.descendants > 16 &&
        vox.volume > 50000 &&
        vox.instances > 30000
    )
    ok('One-click swap uses a second set of actual meshes, maintains pose, broken objects and score', {
      ...vox,
      clickToReadyMs: styleTime
    })
    await key('r')
    assert(await run(() => art.game.history.length === 0 && art.city.solids.blocked(-2.73, 0, 26.65)))
    await page.mouse.move(720, 430)
    await wait(2780)
    await shot('voxel-bridge')
    await page.keyboard.down('Alt')
    await page.mouse.click(1023, 684)
    await page.keyboard.up('Alt')
    await until(() => art.game.score === 3)
    await key('b')
    assert(!(await run(() => art.voxels.on)))
    assert(await run(() => art.game.history[0][0].pieces.every(q => !q.visible)))
    await key('r')
    await key('b')
    assert.equal(await run(() => art.voxels.on), true)
    ok('Cross-mode smash, undo and shared colliders')
    await key('5')
    await hit(0, 0, 26)
    assert.deepEqual(await inventory(), [[0, 0, 26, 4]])
    assert(await run(() => art.city.solids.blocked(0, 0, 26) && art.city.solids.floor(0, 26) === 1))
    await page.click('#slot-1')
    await hit(0, 1, 26)
    assert.deepEqual(await inventory(), [
      [0, 0, 26, 4],
      [0, 1, 26, 1]
    ])
    await key('4')
    await hit(0, 0.5, 26.5)
    assert.deepEqual((await inventory()).at(-1), [0, 0, 27, 3])
    await page.click('#build')
    await page.keyboard.down('Alt')
    await page.mouse.move(567, 707)
    await until(() => art.game.blocks.outline.visible)
    await hit(-1, 0, 26, 'left')
    assert.deepEqual((await inventory()).at(-1), [-1, 0, 26, 3])
    await key('Escape')
    await page.click('[data-command=leave]')
    assert(!(await run(() => art.game.blocks.active)))
    await key('1')
    await hit(1, 0, 26)
    await hit(1, 1, 26)
    await hit(-1, 1, 26)
    await wait(1050)
    await shot('voxel-building')
    assert.equal((await inventory()).length, 7)
    await hit(0, 0.5, 27, 'left')
    assert.equal((await inventory()).length, 6)
    assert.equal(await run(() => art.city.solids.floor(0, 27)), 0)
    assert.equal(await run(() => art.game.score), 0)
    assert.deepEqual(
      await run(() =>
        [
          [0, 0, 34],
          [0, 0, 26],
          [0, 0, 23],
          [0, 100, 35],
          [0, 4, 110]
        ].map(x => art.game.blocks.valid(...x))
      ),
      [false, false, false, false, false]
    )
    ok(
      'Face snapping on top and side, selected material, click-to-place preview, dismantling, collision and safe zones'
    )
    await page.keyboard.down('w')
    await until(() => art.player.pos.z < 27)
    await wait(350)
    await page.keyboard.up('w')
    const stopped = await run(() => art.player.pos.z)
    assert(stopped > 26.79 && stopped < 26.94)
    await key('Home')
    await key('b')
    assert.equal(await run(() => art.game.blocks.mesh.count), 6)
    await hit(0, 1.35, 26, 'left')
    assert.equal((await inventory()).length, 5)
    await hit(0, 0.54, 26, 'left')
    assert.equal(await run(() => art.field.brushes.length), first[1])
    await hit(0, 0, 27)
    assert.equal((await inventory()).length, 4)
    await key('b')
    await key('5')
    await hit(0, 0, 26)
    await key('m')
    await page.locator('.place[data-place=bird]').click()
    await key('e')
    await until(() => art.game.woken.has('bird'))
    await key('f')
    await until(() => art.player.pos.y > 0.96)
    const altitude = await run(() => art.player.pos.y)
    await key('b')
    assert(await run(() => art.player.flying && art.game.count === 1 && !art.voxels.on))
    assert(Math.abs((await run(() => art.player.pos.y)) - altitude) < 0.65)
    await key('b')
    assert(await run(() => art.game.woken.has('bird') && art.voxels.on))
    ok('Built walls stop motion, dismantling works in either style, flying altitude and awakened idols persist')
    const saved = await inventory()
    await page.reload()
    await until(() => document.body.dataset.ready === 'true')
    assert(await run(() => art.voxels.on && art.game.woken.has('bird') && art.game.blocks.slot === 4))
    assert.deepEqual(await inventory(), saved)
    assert.equal(await run(() => art.city.solids.floor(0, 26)), 1)
    await key('t')
    await until(() => art.game.tourTime > 0.3)
    await key('b')
    assert(await run(() => art.game.touring && !art.voxels.on && !art.game.blocks.mesh.visible))
    await key('t')
    assert(await run(() => !art.game.touring && art.game.blocks.mesh.visible))
    ok('Offline reload restores style, placed blocks and progress. Cinematic tours accept the live toggle')
    await key('/')
    await page.locator('[data-command=reset]').click()
    await page.locator('[data-command=confirm]').click()
    assert.deepEqual(await inventory(), [])
    assert.equal(await run(() => art.game.count), 0)
    assert.deepEqual(await run(() => [art.city.solids.blocks.length, art.field.brushes.length]), first)
    await key('b')
    await wait(280)
    const perf = await run(async () => {
      const start = performance.now(),
        before = art.renderer.info.memory.geometries
      for (let i = 0; i < 100; i++) await new Promise(r => requestAnimationFrame(r))
      const avg = 100000 / (performance.now() - start)
      for (let i = 0; i < 12; i++) {
        art.game.style(!art.voxels.on)
        await new Promise(r => requestAnimationFrame(r))
      }
      return {
        fps: Math.round(avg),
        before,
        after: art.renderer.info.memory.geometries,
        gl: art.renderer.getContext().getError()
      }
    })
    assert.equal(perf.gl, 0)
    assert(perf.after - perf.before < 5)
    assert.deepEqual(errors, [])
    ok('Reset clears user blocks and lights. Repeated style changes keep GPU geometry allocations stable', perf)
  } catch (e) {
    console.log(
      'debug',
      await run(() => ({
        b: art.game.blocks.save(),
        score: art.game.score,
        overlay: art.game.overlay,
        pos: art.player.pos,
        voxel: art.voxels.on,
        hint: document.querySelector('#notice').textContent
      }))
    )
    await shot('voxel-failure')
    throw e
  } finally {
    await browser.close()
  }
}
async function touch() {
  const { browser, page, errors } = await session(390, 844, true)
  try {
    await page.tap('#voxel')
    await page.waitForFunction(() => art.voxels.on)
    await page.tap('#slot-4')
    await page.tap('#build')
    await page.touchscreen.tap(195, 650)
    await page.waitForTimeout(300)
    const item = await page.evaluate(() => art.game.blocks.save()[0])
    assert(item && item[3] === 4)
    await page.tap('#build')
    await page.touchscreen.tap(195, 650)
    assert.equal(await page.evaluate(() => art.game.blocks.items.length), 0)
    await page.waitForTimeout(2300)
    for (const [width, height] of [
      [390, 844],
      [320, 680],
      [844, 390],
      [420, 840]
    ]) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(180)
      await page.screenshot({ path: 'checks/mobile-voxel-' + width + '.png' })
      const overlap = await page.evaluate(() => {
        const box = id => document.getElementById(id).getBoundingClientRect()
        return ['brand', 'vault'].map((name, i) => box(name).right - box(['tools', 'palette'][i]).left)
      })
      assert(
        overlap.every(n => n < 1),
        String(width) + ' HUD overlap ' + overlap
      )
    }
    await page.tap('#voxel')
    assert.equal(await page.isVisible('#palette'), false)
    assert.deepEqual(errors, [])
    ok('Touch toggle, construction and removal. No overlapping controls on four narrow and rotated viewports')
  } finally {
    await browser.close()
  }
}
await desktop()
await touch()
await writeFile('checks/voxel.json', JSON.stringify(report, null, 2))
