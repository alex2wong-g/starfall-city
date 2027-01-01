// Real WebGL frames from the offline build. The fixed clock allows paired screenshots
// with the same first-person pose and the same phase of the flames.
import { session } from '../tests/session.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import sharp from 'sharp'

const dir = 'preview'
const { page, browser, errors } = await session(1920, 1080, false, '&fixed=1')
await mkdir(dir + '/thumbs', { recursive: true })
const records = []
const run = (fn, arg) => page.evaluate(fn, arg)
const wait = ms => page.waitForTimeout(ms)
const key = k => page.keyboard.press(k)
const pose = (x, y, z, yaw, pitch, fly = true) =>
  run(
    ([x, y, z, yaw, pitch, fly]) => {
      const p = art.player
      if (art.city.solids.blocked(x, y, z)) throw new Error('camera inside a solid ' + [x, y, z])
      p.warp({ x, y, z, yaw, pitch })
      p.flying = fly
      art.game.guideTime = 0
      art.paintFrame(0)
    },
    [x, y, z, yaw, pitch, fly]
  )
const tick = (time = 0, n = 1) =>
  run(
    ([dt, count]) => {
      for (let i = 0; i < count; i++) art.paintFrame(dt / count)
    },
    [time, n]
  )
async function shot(name, { delay = 260 } = {}) {
  await wait(delay)
  const data = await page.screenshot({ path: dir + '/' + name + '.png', animations: 'allow' })
  const file = sharp(data)
  const { width, height } = await file.metadata()
  await file
    .clone()
    .resize(330)
    .webp({ quality: 85 })
    .toFile(dir + '/thumbs/' + name + '.webp')
  const stats = await file.stats()
  assert(width === 1920 && height === 1080)
  if (name === '15-map') {
    assert(await page.locator('dialog.dialog-map').isVisible())
    assert.equal(await page.locator('.place').count(), 9)
    assert(stats.channels.every(c => c.stdev > 10))
  } else assert(stats.channels[2].stdev > 25)
  const state = await run(() => ({
    mode: art.voxels.on ? 'voxel' : 'oil',
    pos: art.player.pos.toArray(),
    pitch: art.player.pitch,
    yaw: art.player.yaw,
    flight: art.player.flying,
    placed: art.game.blocks.items.length,
    broken: art.game.history.length,
    score: art.game.score,
    guardians: [...art.game.woken],
    particles: art.fx.debris.items.length,
    gl: art.renderer.getContext().getError()
  }))
  assert.equal(state.gl, 0)
  records.push({ name, width, height, ...state })
  console.log('Frame', name, state.mode, state.placed, state.particles)
  return state
}
async function style() {
  await key('b')
  await tick()
}
async function jump(id) {
  await key('m')
  await page.locator('.place[data-place="' + id + '"]').click()
  await tick(0.14, 2)
}
// Move the pointer without rotating the staged camera.
async function aim(x, y) {
  await page.keyboard.down('Alt')
  await page.mouse.move(x, y)
  await page.keyboard.up('Alt')
}
async function point(x, y, z, button = 'right') {
  const [a, b] = await run(
    ([x, y, z]) => {
      const v = art.player.pos.clone().set(x, y, z).project(art.camera)
      return [((v.x + 1) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2]
    },
    [x, y, z]
  )
  assert.equal(
    await run(([a, b]) => document.elementFromPoint(a, b)?.id, [a, b]),
    'world',
    'point ' + [x, y, z] + ' visible on canvas'
  )
  const before = await run(() => art.game.blocks.items.length)
  await page.keyboard.down('Alt')
  await page.mouse.click(a, b, { button })
  await page.keyboard.up('Alt')
  if (button === 'right') {
    const state = await run(
      ([x, y]) => {
        const coords = { x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }
        const result = art.game.trace(coords)
        return [
          art.game.blocks.items.length,
          art.game.blocks.save().at(-1),
          result?.p,
          result?.b.name,
          document.querySelector('#notice').textContent
        ]
      },
      [a, b]
    )
    assert.equal(state[0], before + 1, JSON.stringify({ target: [x, y, z], state }))
  }
  await tick(0.04)
}
async function awaken(id) {
  await jump(id)
  if (id === 'cat') {
    await page.keyboard.down('w')
    await run(() => {
      for (let i = 0; i < 90 && !art.game.near; i++) art.paintFrame(1 / 32)
    })
    await page.keyboard.up('w')
  }
  await key('e')
  await tick(0.18, 4)
  assert(await run(id => art.game.woken.has(id), id))
}
try {
  await aim(964, 370)
  await tick(1.7)
  const a = await shot('01-oil')
  await page.click('#voxel')
  await aim(964, 370)
  await tick()
  // Retain an identical in-engine frame for the comparison, after the switch notice clears.
  await run(() => {
    art.ui.tick(2)
  })
  const b = await shot('02-voxel', { delay: 530 })
  assert.deepEqual(a.pos, b.pos)
  assert.equal(a.pitch, b.pitch)
  assert.equal(a.yaw, b.yaw)
  assert.notEqual(a.mode, b.mode)
  if (!process.argv.includes('--pair')) {
    await style()
    await tick(2)
    await pose(-1.12, 0, 30.72, 0.374, -0.086, false)
    await point(-2.73, 1, 26.65, 'left')
    await tick(0.202, 12)
    const breakage = await shot('03-break', { delay: 143 })
    assert(breakage.score === 5 && breakage.broken === 1 && breakage.particles > 15)
    await key('r')
    await jump('bridge')
    await style()
    await tick(3.1, 8)
    // Build a little stepped, gilded gate by selecting materials and placing through pointer events.
    const wall = [
      [-2, 0, 25, 4],
      [2, 0, 25, 4],
      [-2, 1, 25, 2],
      [2, 1, 25, 2],
      [-1, 0, 25, 3],
      [1, 0, 25, 3],
      [-1, 1, 25, 4],
      [1, 1, 25, 4],
      [-1, 0, 26, 1],
      [1, 0, 26, 1]
    ]
    for (const [x, y, z, n] of wall) {
      await key(String(n))
      await point(x, y, z)
    }
    await pose(0, 3.5, 32, 0, -0.57)
    for (const side of [-1, 1]) {
      for (const [x, y, n] of [
        [2, 2, 5],
        [1, 2, 1],
        [1, 3, 2]
      ]) {
        await key(String(n))
        await point(x * side, y, 25)
      }
    }
    await key('4')
    await point(-0.5, 3.5, 25)
    await key('5')
    await point(0, 4, 25)
    assert.equal(await run(() => art.game.blocks.items.length), 18)
    await pose(1.58, 0.69, 31.47, 0.22, 0.075)
    await aim(300, 240)
    await tick(2.9, 3)
    await shot('04-build')
    await run(() => art.game.reset())
    await style()
    await awaken('bird')
    await pose(-55, 0, -4.22, 0.035, 0.236, false)
    await tick(2.19, 32)
    await shot('05-guardian')
    await awaken('sun')
    await awaken('cat')
    await awaken('eagle')
    await awaken('wind')
    await key('h')
    await pose(1, 12, 35, 0, 0.13)
    await tick(3.25, 12)
    await shot('06-serpent')
    await pose(33, 29, 61, 0.43, -0.36)
    await tick(3.44, 14)
    await shot('07-flight')
    await style()
    await shot('08-voxel-flight')
    await pose(0, 0, 69, 0, 0.31, false)
    await tick(2.85, 4)
    await shot('09-moon-gate')
    await style()
    await shot('10-moon-gate-oil')
    await run(() => art.game.reset())
    await tick(0.15, 3)
    await pose(-54.59, 0, -5.98, -0.32, 0.152, false)
    await tick(0.44, 5)
    await shot('11-clockwork')
    await style()
    await shot('12-clockwork-voxel')
    await style()
    await jump('vortex')
    await pose(2.1, 46, 32, -0.012, 0.126)
    await tick(0.48, 6)
    await shot('13-vortex')
    await style()
    await shot('14-vortex-voxel')
    await style()
    await jump('bridge')
    await key('h')
    await tick(3.8, 4)
    await key('m')
    await page.mouse.move(124, 951)
    await shot('15-map')
    await key('Escape')
    await tick(0.125)
  }
  assert.deepEqual(errors, [])
  await writeFile('checks/gallery.json', JSON.stringify(records, null, 2))
} finally {
  await browser.close()
}
