import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { session } from './session.mjs'
import { tracks } from '../src/tracks.js'

const platform = (process.env.APP_URL ? 'online' : 'offline') + '-' + (process.env.TEST_BROWSER || 'chromium')
const prefix = 'checks/music/' + platform
await mkdir('checks/music', { recursive: true })
const { page, browser, errors } = await session(1366, 768)
const run = (fn, arg) => page.evaluate(fn, arg)
const wait = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 45000 })
const playing = i =>
  wait(i => {
    const m = art.game.sound.music
    return m.playing && m.index === i && m.position >= 0.14
  }, i)
const shot = async name => {
  await page.waitForTimeout(295)
  await page.screenshot({ path: prefix + '-' + name + '.png' })
}
const results = []
try {
  assert(await run(() => !art.game.sound.ctx))
  await page.locator('#music').click()
  await playing(0)
  await page.waitForTimeout(800)
  assert.equal(await page.locator('[data-song]').count(), 8)
  await shot('player')
  // The opening chord is quiet. Inspect decoded channels and a mid-piece sample at the actual mix bus.
  await run(() => {
    const s = art.game.sound
    const probe = src => {
      const node = s.ctx.createAnalyser()
      node.fftSize = 4096
      src.connect(node)
      const data = new Float32Array(node.fftSize)
      return () => {
        node.getFloatTimeDomainData(data)
        let sum = 0
        for (const v of data) sum += v * v
        return Math.sqrt(sum / data.length)
      }
    }
    window.listen = async (name, ms = 500) => {
      const read = window.taps[name]
      const start = performance.now()
      let rms = 0
      while (performance.now() - start < ms) {
        await new Promise(r => setTimeout(r, 28))
        rms = Math.max(rms, read())
      }
      return rms
    }
    window.taps = { mix: probe(s.mix), music: probe(s.music.out), fx: probe(s.out) }
  })
  await page.locator('#mix-play').click()
  const hold = await run(() => art.game.sound.music.position)
  await page.waitForTimeout(350)
  assert.equal(await run(() => art.game.sound.music.position), hold)
  assert.equal(await run(() => art.game.sound.ctx.state), 'running')
  assert.equal(await run(() => listen('music', 220)), 0)
  assert(
    (await run(() => {
      art.game.sound.place(1)
      return listen('fx', 350)
    })) > 0.005
  )
  await page.locator('#mix-play').click()
  await playing(0)
  assert(await run(hold => art.game.sound.music.position >= hold, hold))
  const level = async (id, value) => {
    await page.locator('#mix-' + id).evaluate((el, v) => {
      el.value = v
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }, value)
  }
  await level('effects', 0)
  await level('music', 62)
  await level('seek', 34)
  await page.waitForTimeout(380)
  assert(await run(() => art.game.sound.music.position >= 34))
  assert.equal(
    await run(() => {
      art.game.sound.place(4)
      return listen('fx', 280)
    }),
    0
  )
  assert((await run(() => listen('music'))) > 0.001)
  await level('effects', 78)
  await page.keyboard.press('v')
  await wait(() => art.game.sound.ctx.state === 'suspended')
  const muted = await run(() => art.game.sound.music.position)
  await page.waitForTimeout(250)
  assert.equal(await run(() => art.game.sound.music.position), muted)
  await page.locator('#mix-master').click()
  await playing(0)
  console.log('✓ Gesture unlock, pause/resume, seeking and independent music, effects and master levels')
  for (const [i, track] of tracks.entries()) {
    await page.locator('[data-song="' + i + '"]').click()
    await playing(i)
    await level('seek', 38)
    await page.waitForTimeout(310)
    const info = await run(async () => {
      const m = art.game.sound.music
      const buf = m.deck.buffer
      return {
        song: document.getElementById('mix-title').textContent,
        duration: buf.duration,
        channels: buf.numberOfChannels,
        playing: m.playing,
        rms: Number((await listen('mix', 550)).toFixed(5))
      }
    })
    results.push(info)
    assert(info.song.includes(track.name) && info.playing, JSON.stringify(info))
    assert(Math.abs(track.seconds - info.duration) < 1)
    assert(info.channels === 2 && info.rms > 0.0003 && info.rms < 0.8, JSON.stringify(info))
  }
  console.table(results)
  await writeFile(prefix + '.json', JSON.stringify(results, null, 2))
  assert.equal(await run(() => art.game.sound.music.mode), 'list')
  await level('seek', 114)
  await playing(0)
  assert(await run(() => art.game.sound.music.tail?.index === 7))
  await page.click('[data-mode=one]')
  await level('seek', 143)
  await wait(() => art.game.sound.music.position < 4 && art.game.sound.music.tail?.index === 0)
  await page.click('#mix-prev')
  await playing(7)
  await page.click('#mix-next')
  await playing(0)
  await page.click('[data-mode=scene]')
  await level('seek', 143)
  await playing(1)
  await level('seek', 28)
  console.log(
    '✓ Decoded eight stereo recordings, sounded the output, wrapped the playlist and looped a single track'
  )
  await page.keyboard.press('Escape')
  await page.keyboard.press('f')
  await page.keyboard.press('f')
  await page.waitForTimeout(1300)
  assert.equal(await run(() => art.game.sound.music.index), 1)
  await page.keyboard.press('f')
  await playing(2)
  await shot('sky')
  for (const [place, i] of [
    ['sun', 4],
    ['bird', 6],
    ['bridge', 1]
  ]) {
    await page.keyboard.press('m')
    await page.click('[data-place="' + place + '"]')
    await playing(i)
  }
  assert(await run(() => art.game.sound.music.position > 28))
  await page.click('#voxel')
  await playing(6)
  await page.click('#voxel')
  await playing(1)
  console.log(
    '✓ Brief flight stays put, scenes change the music and returning to the bridge resumes the previous take'
  )
  await page.keyboard.press('n')
  // A lost song must never stop the current voice or break the game.
  await run(() => {
    window.originalFetch = window.fetch
    window.fetch = async () => {
      throw new TypeError('simulated offline')
    }
  })
  await page.click('[data-song="3"]')
  await wait(() => art.game.sound.music.error)
  assert.equal(await run(() => art.game.sound.music.deck.index), 1)
  await run(() => {
    window.fetch = window.originalFetch
  })
  await page.click('#mix-play')
  await playing(3)
  await run(() => {
    for (const i of [0, 1, 2, 6, 3, 4, 7, 0, 5]) art.game.sound.music.select(i)
  })
  await playing(5)
  await page.waitForTimeout(850)
  assert(await run(() => !art.game.sound.music.tail && !art.game.sound.music.loading))
  await page.click('[data-mode=one]')
  await page.click('#mix-play')
  await page.click('#mix-master')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await wait(() => document.body.dataset.ready === 'true')
  await page.click('#music')
  const saved = await run(() => {
    const s = art.game.sound,
      m = s.music
    return [s.enabled, !!s.ctx, m.mode, m.index, m.paused, m.level, s.effects]
  })
  assert.deepEqual(saved, [false, false, 'one', 5, true, 0.62, 0.78])
  await page.click('#mix-master')
  await page.click('#mix-play')
  await playing(5)
  assert.deepEqual(errors, [])
  console.log('✓ Load failure recovery, cancellation and saved settings, including mute before first play')
} finally {
  await browser.close()
}

const mobile = await session(390, 844, true)
try {
  const phone = mobile.page
  await phone.tap('#music')
  await phone.waitForFunction(() => art.game.sound.music.playing)
  for (const [width, height] of [
    [390, 844],
    [320, 680],
    [430, 932],
    [844, 390],
    [667, 375],
    [568, 320]
  ]) {
    await phone.setViewportSize({ width, height })
    await phone.waitForTimeout(245)
    const layout = await phone.evaluate(() => {
      const el = document.getElementById('panel')
      const rect = id => document.getElementById(id).getBoundingClientRect()
      return [
        el.scrollHeight - el.clientHeight,
        el.scrollWidth - el.clientWidth,
        rect('brand').right - rect('tools').left,
        rect('panel-title').height - 29
      ]
    })
    assert(
      layout.every(n => n < 2),
      width + 'x' + height + ' overlap ' + layout
    )
    await phone.screenshot({ path: prefix + '-' + width + '.png' })
  }
  await phone.tap('[data-song="6"]')
  await phone.waitForFunction(() => art.game.sound.music.playing && art.game.sound.music.index === 6)
  await phone.tap('#mix-play')
  assert(await phone.evaluate(() => art.game.sound.music.paused))
  await phone.tap('[data-command=close]')
  await phone.tap('#mode')
  assert(await phone.evaluate(() => art.player.flying && art.game.sound.music.paused))
  assert.deepEqual(mobile.errors, [])
  console.log('✓ Touch controls and six portrait/landscape layouts including 320×680 and 568×320')
} finally {
  await mobile.browser.close()
}
