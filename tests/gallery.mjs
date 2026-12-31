import { session } from './session.mjs'
import { pathToFileURL } from 'node:url'
import { resolve, dirname } from 'node:path'
import { strict as assert } from 'node:assert'
import { stat, readFile } from 'node:fs/promises'
const frames = JSON.parse(await readFile('checks/gallery.json', 'utf8'))
for (const [a, b] of [
  [1, 2],
  [7, 8],
  [10, 9],
  [11, 12],
  [13, 14]
]) {
  const x = frames[a - 1],
    y = frames[b - 1]
  for (const k of ['pos', 'pitch', 'yaw', 'score', 'broken', 'guardians', 'flight'])
    assert.deepEqual(x[k], y[k])
  assert.equal(x.mode, 'oil')
  assert.equal(y.mode, 'voxel')
}
const { browser, page, errors } = await session(1440, 900)
const go = async w => page.screenshot({ path: 'checks/compare-' + w + '.png', fullPage: true })
try {
  await page.goto(pathToFileURL(resolve(process.env.GALLERY_HTML || 'preview/index.html')).href)
  await page.evaluate(() => Promise.all([...document.images].map(im => im.decode())))
  assert.equal(await page.locator('.tab').count(), 10)
  const rectangle = await page.locator('#view').boundingBox()
  await page.mouse.move(rectangle.x + rectangle.width / 2, rectangle.y + rectangle.height / 2)
  await page.mouse.down()
  await page.mouse.move(rectangle.x + rectangle.width * 0.31, rectangle.y + rectangle.height / 2, { steps: 9 })
  await page.mouse.up()
  assert(Math.abs(Number(await page.locator('#bar').inputValue()) - 31) <= 1)
  await page.mouse.click(rectangle.x + rectangle.width / 2, rectangle.y + rectangle.height / 2)
  await go(1440)
  for (let i = 0; i < 10; i++) {
    await page.locator('.tab').nth(i).click()
    await page.locator('#base').evaluate(img => img.decode())
    assert.deepEqual(
      await page.locator('#base').evaluate(img => [img.naturalWidth, img.naturalHeight]),
      [1920, 1080]
    )
    if (i < 5) {
      await page.locator('#alternate').evaluate(img => img.decode())
      for (const [name, value] of [
        ['oil', '100%'],
        ['voxel', '0%'],
        ['compare', '50%']
      ]) {
        await page.locator('button[data-mode=' + name + ']').click()
        assert.equal(await page.locator('#view').evaluate(d => d.style.getPropertyValue('--val')), value)
      }
    } else assert(!(await page.locator('#switch').isVisible()))
  }
  await page.locator('.tab').nth(2).click()
  for (const [width, height] of [
    [390, 844],
    [320, 700],
    [844, 390],
    [1152, 768]
  ]) {
    await page.setViewportSize({ width, height })
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    await go(width)
  }
  const movie = await page.locator('.movie').getAttribute('href')
  assert((await stat(resolve(dirname(process.env.GALLERY_HTML || 'preview/index.html'), movie))).size > 4000000)
  await page.click('.play')
  await page.waitForFunction(() => document.body.dataset.ready === 'true')
  await page.click('#bypass')
  await page.click('#voxel')
  await page.waitForSelector('#hud.block-mode')
  assert.deepEqual(errors, [])
  console.log(
    '✓ Local interactive gallery includes 15 full-resolution frames, all five pairs match, slider and game entry verified'
  )
} finally {
  await browser.close()
}
