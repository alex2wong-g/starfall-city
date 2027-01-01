import { session } from './session.mjs'
import { strict as assert } from 'node:assert'
import { writeFile, mkdir, stat } from 'node:fs/promises'
import sharp from 'sharp'
await mkdir('checks', { recursive: true })
const passed = []
function ok(text) {
  console.log('✓', text)
  passed.push(text)
}
async function desktop() {
  const { browser, page, errors } = await session(1440, 900)
  const run = (fn, arg) => page.evaluate(fn, arg)
  const until = (fn, t = 6500) => page.waitForFunction(fn, null, { timeout: t })
  const press = key => page.keyboard.press(key)
  const wait = t => page.waitForTimeout(t)
  const shot = name => page.screenshot({ path: 'checks/' + name + '.png' })
  const jumpTo = async id => {
    await press('m')
    await page.locator('.place[data-place="' + id + '"]').click()
    await wait(132)
    assert.equal(await run(() => art.game.overlay), '')
  }
  try {
    assert.equal(await run(() => document.body.dataset.ready), 'true')
    const scene = await run(() => {
      const gl = art.renderer.getContext(),
        list = art.city.breakables
      const vendor = gl.getExtension('WEBGL_debug_renderer_info')
      return {
        gpu: vendor ? gl.getParameter(vendor.UNMASKED_RENDERER_WEBGL) : 'unavailable',
        parts: art.city.parts.length,
        breakables: list.length,
        unique: new Set(list.map(b => b.id)).size,
        stars: art.city.gates.length,
        idols: art.city.altars.length
      }
    })
    console.log(scene)
    assert.equal(scene.breakables, scene.unique)
    assert.equal(scene.stars, 9)
    assert.equal(scene.idols, 5)
    const stats = await sharp(await page.screenshot({ path: 'checks/start.png' })).stats()
    for (const c of stats.channels.slice(0, 3)) assert(c.stdev > 25)
    ok('Offline HTML draws in WebGL with five guardians, nine gates and unique breakable IDs')
    await page.keyboard.down('Alt')
    await page.mouse.move(455, 639)
    await until(() => art.game.target?.name === '星晶')
    await shot('hover')
    await page.mouse.click(455, 639)
    await page.keyboard.up('Alt')
    await until(() => art.game.score === 5)
    const outcome = await run(() => {
      const b = art.game.history.at(-1)[0]
      return [
        b.disabled,
        b.pieces.every(p => !p.visible),
        art.fx.debris.items.length > 0,
        art.city.solids.blocked(b.x, 0, b.z),
        document.querySelector('#score').textContent
      ]
    })
    assert.deepEqual(outcome, [true, true, true, false, '5'])
    await shot('burst')
    await press('r')
    await until(() => art.game.score === 0)
    assert(await run(() => art.city.solids.blocked(-2.73, 0, 26.65)))
    await page.keyboard.down('Alt')
    await page.mouse.click(1023, 684)
    await until(() => art.game.score === 3)
    ok('Mouse selects and shatters crystals and pottery. Fragments, points, collision removal and undo match')
    await page.mouse.move(640, 428)
    await page.keyboard.up('Alt')
    await page.mouse.move(740, 382, { steps: 8 })
    const view = await run(() => [art.player.yaw, art.player.pitch, art.game.history.length])
    assert(view[0] < -0.2 && view[1] > 0.25 && view[2] === 1)
    await press('Home')
    await press('Space')
    await until(() => art.player.pos.y > 0.65)
    await until(() => art.player.grounded)
    await page.keyboard.down('d')
    await until(() => art.player.pos.x > 0.9)
    await page.keyboard.up('d')
    await page.keyboard.down('a')
    await until(() => art.player.pos.x < 0.5)
    await page.keyboard.up('a')
    await press('Home')
    ok('Hands-free mouse look, jump, strafe and home')
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    await until(() => art.game.near?.id === 'wind')
    await page.keyboard.up('w')
    await press('e')
    await until(() => art.game.woken.has('wind'))
    await wait(320)
    await shot('wake')
    await page.keyboard.down('w')
    await until(() => art.player.pos.y >= 12.59 && art.player.pos.z < -12.1, 13000)
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
    await until(() => art.game.near?.id === 'sun')
    await press('e')
    await until(() => art.game.count === 2)
    assert(Math.abs((await run(() => art.player.pos.y)) - 12.6) < 0.01)
    ok('Uninterrupted walk up the 42-step temple, including wind and sun interactions')
    await press('f')
    assert(await run(() => art.player.flying))
    await page.keyboard.down('Space')
    await until(() => art.player.pos.y > 21)
    await page.keyboard.up('Space')
    await page.keyboard.down('q')
    await until(() => art.player.pos.y < 18)
    await page.keyboard.up('q')
    await press('f')
    await until(() => art.player.grounded)
    await press('Home')
    await page.click('#mode')
    await page.keyboard.down('Space')
    await until(() => art.player.pos.y >= 5.25)
    await page.keyboard.up('Space')
    await page.keyboard.down('s')
    await until(() => art.player.pos.z > 47.1)
    await page.keyboard.up('s')
    await wait(420)
    const firstGate = await run(() => [art.player.pos.toArray(), art.game.unlocked.size, art.player.boost])
    console.log('Gate crossing', firstGate)
    assert.equal(firstGate[1], 1)
    assert(await run(() => art.player.boost > 0))
    ok('Flight toggles, ascent, descent, landing and aerial speed gate')
    for (const id of ['bird', 'cat', 'eagle']) {
      await jumpTo(id)
      if (id === 'cat') {
        await page.keyboard.down('w')
        await until(() => art.game.near?.id === 'cat')
        await page.keyboard.up('w')
      }
      await until(() => !!art.game.near)
      await press('e')
      assert(await run(id => art.game.woken.has(id), id))
    }
    await until(() => art.festival.value === 1)
    await shot('celebration')
    const score = await run(() => art.game.score)
    assert.equal(score, 69)
    await press('e')
    assert.equal(await run(() => art.game.score), 69)
    ok('Five distinct activations, map travel, celebration, no duplicate rewards')
    await page.click('#volume')
    await until(() => art.game.sound.ctx?.state === 'suspended')
    await page.click('#volume')
    await until(() => art.game.sound.ctx?.state === 'running')
    await page.click('#expand')
    await until(() => !!document.fullscreenElement)
    await page.click('#expand')
    await until(() => !document.fullscreenElement)
    await press('h')
    assert(await run(() => getComputedStyle(document.querySelector('#hud')).visibility === 'hidden'))
    await press('h')
    const save = page.waitForEvent('download', { timeout: 7000 })
    await press('p')
    const dl = await save
    await dl.saveAs('checks/photo-mode.png')
    assert((await stat('checks/photo-mode.png')).size > 150000)
    ok('Audio context toggles, full screen, HUD toggle, actual PNG download')
    await page.reload()
    await until(() => window.art && document.body.dataset.ready === 'true', 30000)
    assert.deepEqual(
      await run(() => [art.game.score, art.game.count, art.game.unlocked.size, art.game.history.length]),
      [69, 5, 1, 1]
    )
    await press('r')
    assert.equal(await run(() => art.game.score), 66)
    await page.click('#help')
    await page.click('[data-command=reset]')
    await page.click('[data-command=back]')
    assert.equal(await run(() => art.game.score), 66)
    await page.click('[data-command=reset]')
    await page.click('[data-command=confirm]')
    assert.deepEqual(
      await run(() => [art.game.score, art.game.count, art.game.unlocked.size, art.game.history.length]),
      [0, 0, 0, 0]
    )
    ok('Persistence, reset cancellation and confirmed world reset')
    const wall = await run(() => {
      const b = art.city.breakables.find(b => b.above?.above)
      art.game.shatter(b, art.camera.position.clone().set(b.x, b.y, b.z))
      const batch = art.game.history.at(-1)
      const result = [batch.length, batch.every(b => b.disabled)]
      art.game.rebuild()
      return [...result, batch.every(b => !b.disabled), art.game.score]
    })
    assert(wall[0] >= 3 && wall[1] && wall[2] && wall[3] === 0)
    ok('Stacked ruins collapse and reconstruct as a group')
    assert.deepEqual(errors, [])
    return scene
  } catch (e) {
    await shot('failure')
    console.error(
      await run(() => ({
        pos: art?.player.pos.toArray(),
        score: art?.game.score,
        near: art?.game.near?.id,
        hover: art?.game.target?.name,
        mode: art?.player.flying,
        errors: document.body.dataset.ready
      }))
    )
    throw e
  } finally {
    await browser.close()
  }
}
async function touch() {
  const { page, browser, errors } = await session(844, 390, true)
  const until = fn => page.waitForFunction(fn, null, { timeout: 4200 })
  try {
    const sid = await page.context().newCDPSession(page)
    const touch = (type, ps) =>
      sid.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: ps.map(([x, y], i) => ({ x, y, id: i, radiusX: 2, radiusY: 2 }))
      })
    await page.touchscreen.tap(308, 279)
    await until(() => art.game.score === 5)
    await touch('touchStart', [[77, 288]])
    await until(() => art.player.pos.z < 32.1)
    await touch('touchStart', [
      [77, 288],
      [546, 192]
    ])
    await touch('touchMove', [
      [77, 288],
      [624, 144]
    ])
    await touch('touchEnd', [])
    await until(() => art.player.yaw < -0.2 && art.player.pitch > 0.22)
    await page.tap('#mode')
    await until(() => art.player.flying)
    const control = await page.locator('#touch-up').boundingBox()
    await touch('touchStart', [[control.x + 21, control.y + 21]])
    await until(() => art.player.pos.y > 3)
    await touch('touchEnd', [])
    await page.setViewportSize({ width: 390, height: 844 })
    await page.tap('#map')
    await page.locator('.place[data-place=wind]').tap()
    await until(() => art.game.near?.id === 'wind')
    await page.tap('#touch-act')
    await until(() => art.game.count === 1)
    await page.tap('#help')
    await page.locator('[data-command=restore]').tap()
    await until(() => art.game.score === 12)
    assert.deepEqual(errors, [])
    ok('Mobile emulation with multitouch movement, flight, steering, tapping, map travel and undo')
  } finally {
    await browser.close()
  }
}
const scene = await desktop()
await touch()
await writeFile('checks/playtest.json', JSON.stringify({ scene, passed }, null, 2))
