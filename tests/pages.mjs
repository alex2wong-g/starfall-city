import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import { preview } from 'vite'
import { session } from './session.mjs'

// Exercise the ordinary public URL without the debug helpers or a logged-in profile.
const live = Boolean(process.env.APP_URL)
const server = live
  ? null
  : await preview({
      configFile: false,
      base: '/starfall-city/',
      publicDir: false,
      build: { outDir: 'dist/pages' },
      preview: { host: '127.0.0.1', port: 0 }
    })
if (server) process.env.APP_URL = server.resolvedUrls.local[0]
const url = new URL(process.env.APP_URL)
const prefix = 'checks/' + (live ? 'live' : 'pages')
let browser
try {
  const game = await session(1024, 640, false, null)
  browser = game.browser
  const { page, errors } = game
  assert.equal(page.url(), url.href)
  const ready = async () => {
    await page.waitForFunction(() => document.body.dataset.ready === 'true', null, { timeout: 60000 })
    await page.locator('#load').waitFor({ state: 'hidden' })
  }
  await ready()
  const report = await page.evaluate(() => {
    const canvas = document.querySelector('#world')
    const gl = canvas.getContext('webgl2')
    return {
      location: location.href,
      revision: document.querySelector('meta[name="revision"]').content,
      debug: !!window.art,
      gl: gl && !gl.isContextLost() && gl.getError() === gl.NO_ERROR,
      resources: performance
        .getEntriesByType('resource')
        .filter(x => x.name.startsWith('http'))
        .map(x => ({ url: x.name, bytes: x.decodedBodySize, status: x.responseStatus })),
      readyMs: Math.round(performance.now())
    }
  })
  console.log(report)
  assert(!report.debug && report.gl)
  const version = process.env.EXPECTED_SHA || process.env.GITHUB_SHA
  if (version) assert.equal(report.revision, version)
  for (const file of report.resources) {
    assert(file.url.startsWith(url.href + 'assets/'), file.url)
    assert.equal(file.status, 200)
    assert(file.bytes > 0)
  }
  assert.equal(report.resources.filter(f => f.url.endsWith('.webp')).length, 5)
  assert.equal(report.resources.filter(f => f.url.endsWith('.js')).length, 1)
  assert.equal(report.resources.filter(f => f.url.endsWith('.mp3')).length, 0)
  const snap = async name => {
    const stats = await sharp(
      await page.screenshot({ path: prefix + '-' + name + '.png', timeout: 60000 })
    ).stats()
    for (const channel of stats.channels.slice(0, 3)) assert(channel.stdev > 25)
  }
  await snap('prologue')
  await page.click('#bypass')
  await page.waitForTimeout(880)
  await snap('oil')
  await page.click('#music')
  await page.locator('.dialog-music.has-music').waitFor({ timeout: 60000 })
  await page.waitForFunction(() => Number(document.getElementById('mix-seek').value) > 0.5)
  assert.equal(await page.locator('[data-song]').count(), 8)
  const songs = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .filter(x => x.name.endsWith('.mp3'))
      .map(x => ({ url: x.name, status: x.responseStatus, bytes: x.decodedBodySize }))
  )
  assert.equal(songs.length, 1)
  assert.equal(songs[0].status, 200)
  assert(songs[0].url.startsWith(url.href + 'assets/bridge-') && songs[0].bytes > 1000000)
  report.firstSong = songs[0]
  await page.screenshot({ path: prefix + '-music.png' })
  await page.keyboard.press('Escape')
  console.log('✓ Music waits for input, then plays exactly one local recording', songs[0])
  await page.keyboard.press('f')
  await page.locator('#hud.flying').waitFor()
  await page.click('#voxel')
  await page.locator('#hud.block-mode.flying').waitFor()
  await page.keyboard.press('m')
  assert.equal(await page.locator('.place').count(), 9)
  await page.click('.place[data-place=vortex]')
  await page.locator('#hud.block-mode.flying').waitFor()
  await page.waitForTimeout(850)
  await snap('sky')
  await page.reload({ timeout: 60000, waitUntil: 'domcontentloaded' })
  await ready()
  await page.locator('#hud.block-mode').waitFor()
  await page.keyboard.press('b')
  await page.waitForFunction(() => !document.querySelector('#hud').classList.contains('block-mode'))
  assert.deepEqual(errors, [])
  console.log('✓ WebGL 2, image files, flight, style change, sky travel and saved style at the public entry')
  if (!live) {
    // Test recovery on a separate page so the intentional failures do not mask errors in play.
    // Release the first WebGL context before running recovery on the CI software renderer.
    await page.close()
    const retry = await browser.newPage({ viewport: { width: 640, height: 400 } })
    for (const glob of ['**/assets/main-*.js', '**/assets/sky-*.webp']) {
      await retry.route(glob, route => route.abort())
      await retry.goto(url.href)
      await retry.locator('body[data-ready=network] #retry').waitFor()
      await retry.unroute(glob)
      await retry.click('#retry')
      await retry.locator('body[data-ready=true] #begin').waitFor({ timeout: 120000 })
      console.log('✓ Recovery after interrupted request', glob)
    }
    await retry.close()
  }
  await writeFile(prefix + '.json', JSON.stringify(report, null, 2))
} finally {
  await browser?.close()
  await server?.close()
}
