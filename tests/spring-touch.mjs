import { mkdir } from 'node:fs/promises'
import { session } from './session.mjs'
import { strict as assert } from 'node:assert'
await mkdir('checks/spring', { recursive: true })
const { page, browser, errors } = await session(390, 844, true)
const shot = async tag => {
  await page.waitForTimeout(1010)
  await page.screenshot({ path: 'checks/spring/m-' + tag + '.png' })
}
const tap = s => page.tap(s, { timeout: 6000 })
const go = async i => {
  await tap('#map')
  await tap('[data-stop="' + i + '"]')
}
try {
  await tap('#journey')
  await tap('[data-trip=grove]')
  await shot('start')
  await tap('#touch-act')
  await shot('seed')
  await tap('#plant')
  assert.equal(await page.evaluate(() => art.forest.quest.state.beds.length), 1)
  await tap('#dig')
  await tap('#thread')
  await shot('map')
  await tap('[data-stop="11"]')
  await tap('#touch-act')
  await shot('ufo')
  for (let j = 0; j < 4; ++j) {
    const coord = await page.evaluate(() => {
      const d = art.forest.quest.discs.find(d => d.visible)
      const q = d.p.clone().project(art.camera)
      return [((1 + q.x) * innerWidth) / 2, ((1 - q.y) * innerHeight) / 2]
    })
    await page.touchscreen.tap(...coord)
    await page.waitForTimeout(210)
  }
  assert(await page.evaluate(() => art.forest.quest.game.count > 0))
  await tap('#quit')
  await page.setViewportSize({ width: 740, height: 360 })
  await go(10)
  await tap('#touch-act')
  await shot('song')
  await tap('#quit')
  await shot('wide')
  await go(13)
  await tap('#touch-act')
  assert(!(await page.evaluate(() => art.forest.quest.state.end)))
  await page.setViewportSize({ width: 320, height: 568 })
  await go(5)
  await tap('#touch-act')
  await shot('small')
  assert(await page.evaluate(() => art.forest.quest.state.met))
  console.log('Passed', errors.length)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
