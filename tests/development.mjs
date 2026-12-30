import { createServer } from 'vite'
import { session } from './session.mjs'
import { strict as assert } from 'node:assert'

const server = await createServer({ server: { host: '127.0.0.1', port: 5178, open: false } })
try {
  await server.listen()
  process.env.APP_URL = server.resolvedUrls.local[0]
  const { browser, page, errors } = await session(1280, 800)
  try {
    assert.equal(await page.evaluate(() => document.body.dataset.ready), 'true')
    await page.keyboard.press('t')
    await page.waitForFunction(() => art.game.touring && art.game.tourTime > 0.35)
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.evaluate(() => art.game.touring), false)
    await page.keyboard.press('m')
    await page.locator('.place[data-place=eagle]').click()
    await page.waitForFunction(() => art.game.near?.id === 'eagle')
    assert.deepEqual(errors, [])
    console.log('Vite development entry and controls verified')
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}
