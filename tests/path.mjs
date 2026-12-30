import { route, DURATION } from '../src/voyage.js'
import { session } from './session.mjs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const { page, browser, errors } = await session(960, 540)
const poses = Array.from({ length: DURATION * 60 + 1 }, (_, i) => route(i / 60))
try {
  const collides = await page.evaluate(poses => {
    const s = art.city.solids
    return poses.flatMap(({ x, y, z }, i) => (s.blocked(x, y, z) ? [i] : []))
  }, poses)
  const moments = Array.from(new Set(collides.map(i => Math.floor(i / 6) / 10)))
  console.log('Samples inside solid geometry', collides.length, moments)
  await page.click('#map')
  await page.click('button[data-command=tour]')
  await page.waitForFunction(() => art.game.touring && art.game.tourTime > 0.2)
  await page.evaluate(() => art.ui.hide(true))
  const tiles = []
  let j = 0
  for (const time of [0, 2.4, 4.9, 6.8, 9.5, 13, 16.6, 20.2, 23.6, 27.4, 31, 34.8, 39, 43, 46, 49]) {
    await page.evaluate(async t => {
      art.game.tourTime = t
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
    }, time)
    const img = await sharp(await page.screenshot())
      .resize(420)
      .png()
      .toBuffer()
    tiles.push({ input: img, left: (j % 4) * 420, top: Math.floor(j / 4) * 236 })
    j++
  }
  await sharp({ create: { width: 1680, height: 944, channels: 3, background: '#060f1d' } })
    .composite(tiles)
    .png()
    .toFile('checks/tour-grid.png')
  await page.keyboard.down('w')
  await page.waitForTimeout(380)
  await page.keyboard.up('w')
  assert.equal(await page.evaluate(() => art.game.touring), false)
  assert.equal(collides.length, 0)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
