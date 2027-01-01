import { session } from './session.mjs'
import { strict as assert } from 'node:assert'
import { writeFile } from 'node:fs/promises'
const { page, browser, errors } = await session(1440, 900)
const run = (fn, a) => page.evaluate(fn, a)
const key = k => page.keyboard.press(k)
const until = (fn, t = 6000) => page.waitForFunction(fn, null, { timeout: t })
const jump = async id => {
  await key('m')
  await page.locator('.place[data-place="' + id + '"]').click()
  await page.waitForTimeout(185)
}
const shot = name => page.screenshot({ path: 'checks/wonders-' + name + '.png' })
const results = []
try {
  await jump('bird')
  const target = await run(() => {
    const p = art.hummingbird.state.position.clone().project(art.camera)
    return [((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2]
  })
  await page.keyboard.down('Alt')
  await page.mouse.move(...target)
  await until(() => art.game.target?.altar?.id === 'bird')
  await page.mouse.click(...target)
  await page.keyboard.up('Alt')
  await until(() => art.hummingbird.state.lift > 0.97)
  assert(await run(() => art.game.woken.has('bird') && art.game.score === 12))
  await shot('liftoff')
  await key('b')
  await until(() => art.hummingbird.state.position.z < -11.7)
  await key('e')
  assert(await run(() => art.hummingbird.state.hold > 6.6))
  await until(() => art.hummingbird.state.lift < 0.01, 6500)
  const drift = await run(() => {
    const b = art.city.altars.find(a => a.id === 'bird').perch,
      p = art.hummingbird.state.position
    return Math.hypot(p.x - b.x, p.z - b.z)
  })
  assert(drift < 0.01)
  assert.equal(await run(() => art.game.score), 12)
  results.push({ returnError: drift })
  await shot('perched')
  console.log(
    '✓ Tapping the animated bird wakes its shrine. A second call brings it back to its own perch in the other style'
  )
  for (const voxel of [false, true]) {
    if (voxel !== (await run(() => art.voxels.on))) await key('b')
    await jump('vortex')
    assert(await run(() => art.player.flying && art.player.pos.y > 46 && art.winds.mesh.visible))
    const instances = await run(() => art.winds.mesh.geometry.instanceCount)
    assert.equal(instances, 10088)
    await shot('sky-' + Number(voxel))
    await page.keyboard.down('w')
    await until(() => art.winds.resonance.value.x > 0.8, 9400)
    const state = await run(() => ({
      distance: art.camera.position.distanceTo(art.winds.center[0]),
      pulse: art.winds.resonance.value.x,
      style: art.voxels.on,
      gl: art.renderer.getContext().getError()
    }))
    assert(state.distance < 3.4 && state.gl === 0 && state.style === voxel)
    await until(() => art.player.pos.z < -10)
    await page.keyboard.up('w')
    results.push(state)
    console.log('✓ From the sky map pin, flying straight through the physical core activates a wave', state)
    assert.equal(await run(() => art.game.score), 12)
  }
  await key('Home')
  await until(() => !art.player.flying && !art.winds.mesh.visible)
  assert.equal(await run(() => art.city.solids.blocked(0, 0, 34)), false)
  assert.deepEqual(errors, [])
  await writeFile('checks/wonders.json', JSON.stringify(results, null, 2))
} finally {
  await browser.close()
}
