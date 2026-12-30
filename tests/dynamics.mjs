import { session } from './session.mjs'
import { strict as assert } from 'node:assert'
import { writeFile } from 'node:fs/promises'
const { page, browser, errors } = await session(1440, 900)
try {
  await page.keyboard.press('ArrowLeft')
  await page.waitForFunction(() => art.game.sound.ctx?.state === 'running')
  const audio = await page.evaluate(async () => {
    const sound = art.game.sound
    const probe = sound.ctx.createAnalyser()
    probe.fftSize = 2048
    sound.out.connect(probe)
    const window = new Float32Array(probe.fftSize)
    const values = []
    for (const hit of [
      () => sound.step(false, false),
      () => sound.shatter({ reward: 5 }),
      () => sound.flight(true),
      () => sound.ignite()
    ]) {
      hit()
      let max = 0
      for (let j = 0; j < 9; j++) {
        await new Promise(r => setTimeout(r, 24))
        probe.getFloatTimeDomainData(window)
        const rms = Math.sqrt(window.reduce((sum, x) => sum + x * x, 0) / window.length)
        max = Math.max(max, rms)
      }
      values.push(Number(max.toFixed(4)))
      await new Promise(r => setTimeout(r, 600))
    }
    sound.out.disconnect(probe)
    return values
  })
  console.log('Audio probe peak window RMS', audio)
  assert(audio.every(v => v > 0.001 && v < 0.98))
  const dynamics = await page.evaluate(async () => {
    const quality = art.quality
    const ratio = art.renderer.getPixelRatio()
    for (let i = 0; i < 85; i++) quality.measure(0.075)
    const min = art.renderer.getPixelRatio()
    for (let i = 0; i < 2800; i++) quality.measure(0.01)
    const high = art.renderer.getPixelRatio()
    const ids = art.city.breakables.map(b => b.id)
    const b = art.city.breakables.find(b => b.name === '星晶')
    const r = art.field.data
    const at = (Math.floor(b.x + 128) + 256 * (Math.floor(b.z + 128) + 256 * 6)) * 4 + 2
    const intensityBefore = r[at]
    art.game.shatter(b, art.camera.position.clone().set(b.x, b.y, b.z))
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
    const intensityAfter = r[at]
    art.game.rebuild()
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
    const intensityRestored = r[at]
    return { ratio, min, high, intensityBefore, intensityAfter, intensityRestored }
  })
  console.log('Adaptive pixel ratios and local lighting', dynamics)
  assert(dynamics.min < dynamics.ratio && dynamics.high === dynamics.ratio)
  assert(
    dynamics.intensityBefore > dynamics.intensityAfter &&
      dynamics.intensityRestored === dynamics.intensityBefore
  )
  await page.keyboard.press('t')
  const frames = await page.evaluate(async () => {
    const frames = [],
      start = performance.now()
    let t0 = start
    while (performance.now() - start < 4200) {
      await new Promise(r => requestAnimationFrame(r))
      const now = performance.now()
      frames.push(now - t0)
      t0 = now
    }
    return {
      observedFps: Number(((frames.length * 1000) / (t0 - start)).toFixed(1)),
      sampleMs: Math.round(t0 - start),
      frames: frames.length
    }
  })
  console.log('Camera movement, 1440x900', frames)
  assert.deepEqual(errors, [])
  await writeFile('checks/dynamics.json', JSON.stringify({ audio, dynamics, frames }, null, 2))
} finally {
  await browser.close()
}
