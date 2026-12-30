import { session } from './session.mjs'
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { mkdtemp, copyFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
const { page, browser, errors } = await session(1280, 800)
const temp = await mkdtemp(tmpdir() + '/isolated-starfall-')
await copyFile('dist/星夜之城.html', temp + '/trial.html')
try {
  const network = []
  page.on('request', r => {
    if (/^https?:/.test(r.url())) network.push(r.url())
  })
  for (const path of ['index.html', 'dist/index.html', temp + '/trial.html']) {
    const url = pathToFileURL(resolve(path)).href
    await page.goto(url)
    await page.waitForFunction(() => document.body.dataset.ready === 'true')
    await page.waitForTimeout(560)
    await page.keyboard.press('f')
    await page.waitForSelector('#hud.flying')
    assert.equal(await page.evaluate(() => window.art === undefined), true)
    console.log(path.split('/').at(-1), 'works offline', await page.locator('#flight-label').innerText())
  }
  assert.deepEqual(network, [])
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
