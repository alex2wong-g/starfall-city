// Capture the same deterministic in-engine flight path seen from the map. No camera or image interpolation.
import { session } from '../tests/session.mjs'
import { DURATION } from '../src/voyage.js'
import { record } from './recording.mjs'
import { mkdir } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import sharp from 'sharp'
const sheet = process.argv.includes('--frames'),
  fps = 30
const w = sheet ? 960 : 1920,
  h = (w * 9) / 16
const { browser, page, errors } = await session(w, h, false, '&fixed=1')
const file = 'preview/星夜之城.mp4'
await mkdir('preview', { recursive: true })
try {
  // Start from a locally completed exploration so all five guardians are visible.
  await page.evaluate(() => {
    for (const a of art.city.altars) art.game.setGuardian(a, true)
    art.festival.value = 1
    art.game.tour(true)
    art.ui.hide(true)
    art.paintFrame(0)
  })
  if (sheet) {
    const tiles = []
    let prev = 0
    for (const time of [0, 2.4, 4.9, 6.8, 9.5, 13, 16.6, 20.2, 23.6, 27.4, 31, 34.8, 39, 43, 46, 49]) {
      const data = await page.evaluate(dt => {
        art.paintFrame(dt)
        return art.canvas.toDataURL('image/jpeg', 0.94).split(',')[1]
      }, time - prev)
      prev = time
      const j = tiles.length
      tiles.push({
        input: await sharp(Buffer.from(data, 'base64')).resize(420).png().toBuffer(),
        left: (j % 4) * 420,
        top: Math.floor(j / 4) * 236
      })
    }
    await sharp({ create: { width: 1680, height: 944, channels: 3, background: '#0a112c' } })
      .composite(tiles)
      .png()
      .toFile('checks/film-grid.png')
  } else {
    await record(page, file, DURATION, fps, '星夜之城 · 全城巡游')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
