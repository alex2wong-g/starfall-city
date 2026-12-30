import { session } from './session.mjs'
const { page, browser, errors } = await session(1440, 900)
try {
  const go = id => page.evaluate(id => art.game.teleport(id, true), id)
  const shot = async name => {
    await page.waitForTimeout(280)
    await page.screenshot({ path: 'checks/' + name + '.png' })
  }
  await go('wind')
  await page.keyboard.press('e')
  await go('bridge')
  await page.waitForTimeout(2150)
  await shot('serpent')
  await page.evaluate(() => {
    art.player.warp({ x: 1, y: 12, z: 35, yaw: 0, pitch: 0.13 })
    art.player.flying = true
    art.ui.hide(true)
  })
  await shot('dragon')
  console.log('woken', await page.evaluate(() => Array.from(art.game.woken)))
  for (const id of ['sun', 'bird', 'cat', 'eagle']) {
    await go(id)
    await page.waitForTimeout(230)
    if (id === 'cat') {
      await page.keyboard.down('w')
      await page.waitForFunction(() => art.game.near?.id === 'cat', null, { timeout: 9000 })
      await page.keyboard.up('w')
    }
    await page.keyboard.press('e')
    await page.waitForTimeout(1150)
    await shot('awakened-' + id)
  }
  await go('bridge')
  await page.waitForTimeout(2100)
  await shot('shower')
  console.log('woken', await page.evaluate(() => Array.from(art.game.woken)), errors)
} finally {
  await browser.close()
}
