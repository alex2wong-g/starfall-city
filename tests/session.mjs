import { chromium, webkit } from 'playwright'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
export async function session(width = 1440, height = 900, mobile = false, params = '') {
  mkdirSync('checks', { recursive: true })
  let binary = process.env.CHROME
  const dir = homedir() + '/Library/Caches/ms-playwright'
  if (
    !binary &&
    process.env.TEST_BROWSER !== 'chrome' &&
    !existsSync(chromium.executablePath()) &&
    existsSync(dir)
  ) {
    for (const name of readdirSync(dir).sort().reverse()) {
      const path = dir + '/' + name + '/chrome-headless-shell-mac-arm64/chrome-headless-shell'
      if (existsSync(path)) {
        binary = path
        break
      }
    }
  }
  const browser =
    process.env.TEST_BROWSER === 'webkit'
      ? await webkit.launch()
      : await chromium.launch({
          executablePath: binary,
          channel: process.env.TEST_BROWSER === 'chrome' ? 'chrome' : undefined,
          args:
            process.platform === 'darwin'
              ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
              : ['--enable-unsafe-swiftshader']
        })
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: mobile,
    isMobile: mobile,
    deviceScaleFactor: 1
  })
  const errors = []
  page.on('pageerror', e => {
    errors.push(e.message)
    console.log('PAGE', e.message)
  })
  page.on('console', m => {
    if (m.type() === 'error' || !m.text().includes('ReadPixels')) console.log(m.type(), m.text().slice(0, 1700))
    if (m.type() === 'error') errors.push(m.text())
  })
  const address = process.env.APP_URL || pathToFileURL(resolve('dist/星夜之城.html')).href
  if (address.startsWith('file:')) {
    // WebKit's offline switch also blocks file: navigations. Deny HTTP(S) there.
    if (process.env.TEST_BROWSER === 'webkit') await page.route(/^https?:/, route => route.abort())
    else await page.context().setOffline(true)
  }
  try {
    const response = await page.goto(params === null ? address : address + '?debug=1' + params, {
      waitUntil: 'domcontentloaded',
      timeout: 60000
    })
    if (response && !response.ok()) throw new Error('HTTP ' + response.status() + ' at ' + address)
    await page.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60000 })
    await page.waitForTimeout(600)
    return { page, browser, errors }
  } catch (error) {
    await browser.close()
    throw error
  }
}
