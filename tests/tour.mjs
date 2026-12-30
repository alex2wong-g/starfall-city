import { session } from './session.mjs'
import assert from 'node:assert/strict'
const { page, browser, errors } = await session(1380, 830)
try {
  const run = fn => page.evaluate(fn)
  console.log(
    'Scene',
    await run(() => {
      const gl = art.renderer.getContext()
      return [
        gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
        art.city.breakables.length,
        art.city.halos.length
      ]
    })
  )
  console.log(
    'Ground route',
    await run(() => {
      const g = art.game,
        p = g.player
      const results = []
      for (let i = 0; i < 670; i++) {
        p.update(1 / 60, { forward: 1 })
        if (i % 30 === 29)
          results.push([
            p.pos.z.toFixed(1),
            p.pos.y.toFixed(1),
            g.city.solids.blocked(p.pos.x, p.pos.y, p.pos.z)
          ])
      }
      g.teleport('bridge', true)
      return results
    })
  )
  console.log(
    'fps',
    await run(async () => {
      const start = performance.now()
      const times = []
      let t0 = start
      for (let i = 0; i < 72; i++) {
        await new Promise(r => requestAnimationFrame(r))
        const t = performance.now()
        times.push(t - t0)
        t0 = t
      }
      return { avg: 72000 / (t0 - start), p97ms: times.sort((a, b) => a - b)[69] }
    })
  )
  console.log(
    'All landings',
    await run(() => {
      const g = art.game
      return ['bridge', 'wind', 'sun', 'bird', 'cat', 'eagle', 'arch', 'north', 'vortex'].map(id => {
        g.teleport(id, true)
        const p = g.player.pos
        return [
          id,
          g.city.solids.blocked(p.x, p.y, p.z),
          p.y - g.city.solids.floor(p.x, p.z, p.y + 0.01),
          g.nearest()?.id
        ]
      })
    })
  )
  await run(() => art.game.teleport('bridge', true))
  const shot = async name => {
    await page.waitForTimeout(330)
    await page.screenshot({ path: 'checks/' + name + '.png' })
  }
  await page.click('#map')
  await shot('map')
  await page.keyboard.press('Escape')
  await page.click('#help')
  await shot('help')
  console.log('Errors', errors)
} finally {
  await browser.close()
}
for (const [w, h, kind] of [
  [390, 844, 'portrait'],
  [844, 390, 'landscape'],
  [667, 375, 'iphone-se'],
  [568, 320, 'compact']
]) {
  const { page, browser } = await session(w, h, true)
  try {
    await page.screenshot({ path: 'checks/' + kind + '.png' })
    await page.tap('#map')
    await page.waitForTimeout(300)
    await page.screenshot({ path: 'checks/' + kind + '-map.png' })
    const size = await page
      .locator('#panel')
      .evaluate(el => [el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth])
    assert(
      size.every(n => n < 2),
      kind + ' map clipping ' + size
    )
    await page.locator('.place[data-place="vortex"]').tap()
    assert(await page.evaluate(() => art.player.flying && art.player.pos.y > 45))
    console.log(kind, 'map fits and sky travel works')
  } finally {
    await browser.close()
  }
}
