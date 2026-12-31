import { session } from '../tests/session.mjs'
import { record } from './recording.mjs'
import { mkdir, writeFile, stat } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
import sharp from 'sharp'

const framesOnly = process.argv.includes('--frames')
const journey = process.argv.includes('--journey')
const seconds = journey ? 52 : 32,
  fps = 30
const scratch = 'checks/scratch/'
await mkdir(scratch, { recursive: true })
await mkdir('preview', { recursive: true })
const { page, browser, errors } = await session(
  framesOnly ? 864 : 1920,
  framesOnly ? 486 : 1080,
  false,
  journey ? '&fixed=1&intro=1' : '&fixed=1'
)
try {
  await page.evaluate(
    async ({ seconds, fps, journey }) => {
      const { player: p, game: g, ui, camera } = art
      ui.hide(true)
      g.sound.enabled = true
      // Render the game's own effects on the same deterministic timeline as the images.
      const audio = new OfflineAudioContext(2, 44100 * seconds, 44100)
      g.sound.connect(audio)
      // The 32-second edit condenses a walk, a building session and a flight.
      // Route the three excerpts through the same gain, ducking and limiter as the game.
      for (const [index, offset, start, end] of journey
        ? [
            [5, 8, 0, 11.65],
            [2, 0, 10.4, 36.9],
            [6, 10, 35.65, 52]
          ]
        : [
            [0, 33.4, 0, 7.7],
            [6, 40, 6.45, 17.9],
            [2, 31, 16.65, 32]
          ]) {
        const node = audio.createBufferSource(),
          volume = audio.createGain()
        node.buffer = await g.sound.music.decode(index)
        node.connect(volume).connect(g.sound.music.bus)
        volume.gain.setValueAtTime(0, start)
        volume.gain.linearRampToValueAtTime(1, start + (start ? 1.25 : 0.23))
        volume.gain.setValueAtTime(1, end - 1.25)
        volume.gain.linearRampToValueAtTime(0, end)
        node.start(start, offset, end - start)
      }
      window.pcm = async () => {
        const master = await audio.startRendering()
        const left = master.getChannelData(0),
          right = master.getChannelData(1)
        let peak = 0
        for (let i = 0; i < left.length; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
        if (peak < 0.005) throw new Error('Empty sound output')
        const pcm = new Int16Array(left.length * 2)
        for (let i = 0; i < left.length; i++) {
          pcm[2 * i] = Math.round((left[i] * 26500) / peak)
          pcm[2 * i + 1] = Math.round((right[i] * 26500) / peak)
        }
        const a = new Uint8Array(pcm.buffer)
        let s = ''
        for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192))
        return btoa(s)
      }
      if (journey) return
      const pose = (x, y, z, yaw, pitch) => {
        p.warp({ x, y, z, yaw, pitch })
        p.flying = y > 0.002
        g.updateCamera()
      }
      const hit = (x, y, z) => {
        const a = p.pos.clone().set(x, y, z).project(camera)
        return { x: a.x, y: a.y }
      }
      const ease = f => {
        const t = Math.min(1, Math.max(0, f))
        return t * t * (3 - 2 * t)
      }
      const arch = [
        [-2, 0, 25, 4],
        [2, 0, 25, 4],
        [-2, 1, 25, 2],
        [2, 1, 25, 2],
        [-1, 0, 25, 3],
        [1, 0, 25, 3],
        [-1, 1, 25, 4],
        [1, 1, 25, 4],
        [-1, 0, 26, 1],
        [1, 0, 26, 1],
        [-2, 2, 25, 5],
        [-1, 2, 25, 1],
        [2, 2, 25, 5],
        [1, 2, 25, 1],
        [-1, 3, 25, 2],
        [1, 3, 25, 2],
        [-0.5, 3.5, 25, 4],
        [0, 4, 25, 5]
      ]
      window.storyFrame = frame => {
        g.sound.at = frame / fps
        if (frame < 120) {
          if (frame === 0) g.buttons.add('KeyW')
          if (frame === 60) g.style(true)
          p.pitch = 0.155 + 0.072 * ease(frame / 100)
          p.yaw = -0.225 * ease((frame - 61) / 56)
        } else if (frame < 210) {
          if (frame === 120) g.clearMotion()
          const u = ease((frame - 120) / 87)
          pose(-0.84 - 0.51 * u, 0, 31.32 - 0.85 * u, 0.35 + 0.051 * u, 0.006 - 0.19 * u)
          if (frame === 149) {
            g.action(hit(-2.73, 1, 26.65))
            if (g.score !== 5) throw new Error('Crystal off axis')
          }
          if (frame === 177) g.style(false)
        } else if (frame < 360) {
          const f = frame - 210
          if (f === 0) {
            g.reset()
            g.style(true)
          }
          const a = ease(f / 82),
            b = ease((f - 112) / 42)
          pose(1.41 * b, 3.49 * a - 2.81 * b, 34 - 2 * a - 0.89 * b, 0.196 * b, -0.113 - 0.267 * a + 0.447 * b)
          if (f >= 11 && (f - 11) % 6 === 0) {
            const i = (f - 11) / 6
            if (i < arch.length) {
              const [x, y, z, n] = arch[i]
              g.blocks.choose(n - 1)
              g.blocks.place(hit(x, y, z))
              if (g.blocks.items.length !== i + 1) throw new Error('Placement ' + i + ' failed')
            }
          }
        } else if (frame < 510) {
          if (frame === 360) {
            g.reset()
            g.style(false)
          }
          const t = ease((frame - 370) / 106)
          pose(-54.56 - 0.47 * t, 0, -5.97 + 1.75 * t, -0.325 + 0.384 * t, 0.16 + 0.091 * t)
          if (frame === 408) {
            g.action(undefined, true)
            if (!g.woken.has('bird')) throw new Error('Missed the shrine')
          }
        } else if (frame < 660) {
          if (frame === 510) {
            for (const a of art.city.altars) g.setGuardian(a, true)
            art.festival.value = 1
            g.sound.flight(true)
          }
          const u = (frame - 510) / 150
          pose(-3 + 6 * u, 12 + u * 3.1, 39 - 9 * u, 0.054 + 0.051 * (u - 0.5), 0.15 - u * 0.066)
        } else if (frame < 810) {
          if (frame === 660) {
            g.teleport('vortex', true)
            g.buttons.add('KeyW')
            g.sound.flight(true)
          }
          if (frame === 715) g.style(true)
          if (frame === 791 && art.winds.resonance.value.x <= 0.3) throw new Error('Missed the star core')
        } else {
          if (frame === 810) {
            g.clearMotion()
            g.sound.flight(false)
          }
          const u = (frame - 810) / 150
          pose(34 - 20 * u, 29 - 5 * u, 61 - 9 * u, 0.431 - 0.235 * u, -0.359 + 0.166 * u)
          if (frame === 863) g.style(false)
        }
        art.paintFrame(1 / fps)
        if (art.city.solids.blocked(p.pos.x, p.pos.y, p.pos.z)) throw new Error('Solid collision at ' + frame)
      }
    },
    { seconds, fps, journey }
  )
  if (journey) await page.evaluate(journeyFrames, fps)
  if (framesOnly && !journey) {
    const tiles = []
    await page.exposeFunction('tile', async (frame, data) => {
      const n = tiles.length
      tiles.push({
        input: await sharp(Buffer.from(data, 'base64')).resize(320).png().toBuffer(),
        left: (n % 5) * 320,
        top: Math.floor(n / 5) * 180
      })
    })
    const ids = [
      0, 59, 68, 108, 133, 158, 181, 250, 299, 339, 369, 408, 463, 496, 516, 582, 643, 683, 741, 764, 779, 803,
      821, 872, 956
    ]
    for (let i = 0; i < seconds; i++) {
      await page.evaluate(
        async ({ i, ids }) => {
          for (let f = i * 30; f < (i + 1) * 30; f++) {
            window.storyFrame(f)
            if (ids.includes(f)) await window.tile(f, art.canvas.toDataURL('image/jpeg', 0.94).split(',')[1])
          }
        },
        { i, ids }
      )
    }
    await sharp({ create: { width: 1600, height: 900, channels: 3, background: '#061325' } })
      .composite(tiles)
      .png()
      .toFile('checks/film-preview.png')
    const sound = Buffer.from(await page.evaluate(() => window.pcm()), 'base64')
    assert.equal(sound.length, 44100 * seconds * 4)
    console.log('Verified 960 frames, 25 key views and', sound.length / 2, 'sound samples')
  } else {
    await record(
      page,
      scratch + 'shots.mp4',
      seconds,
      fps,
      journey ? '星夜之城 · 画境奇旅' : '星夜之城 · 两种画风'
    )
    const sound = Buffer.from(await page.evaluate(() => window.pcm()), 'base64')
    assert.equal(sound.length, 44100 * seconds * 4)
    await writeFile(scratch + 'mix.s16', sound)
    const out = journey ? 'preview/画境奇旅.mp4' : 'preview/双境漫游.mp4'
    execFileSync(ffmpeg.path, [
      '-v',
      'error',
      '-y',
      '-i',
      scratch + 'shots.mp4',
      '-f',
      's16le',
      '-ar',
      '44100',
      '-ac',
      '2',
      '-i',
      scratch + 'mix.s16',
      '-map',
      '0:v',
      '-map',
      '1:a',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-metadata',
      'comment=音乐由海绵音乐 AI 生成，音效由星夜之城实时合成',
      '-movflags',
      '+faststart',
      out
    ])
    console.log('Movie with music and in-game effects', (await stat(out)).size)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}

// Replay the live camera track, then visit the two guardians and the three flowers.
function journeyFrames(fps) {
  const { game: g, canvas } = art
  const j = g.journey
  const overlay = (window.movieCanvas = document.createElement('canvas'))
  const w = (overlay.width = canvas.width),
    h = (overlay.height = canvas.height)
  const c = overlay.getContext('2d', { alpha: false })
  c.textAlign = 'center'
  c.font = '500 ' + Math.round(h * 0.029) + 'px "Songti SC",serif'
  c.letterSpacing = '4px'
  const beats = [0, 5.8, 10.4, 16.2, 21.8, 28, 32, 36, 40, 43, 46, 49, 52]
  const labels = [
    '乘上羽蛇龙，越过太阳神殿。',
    '跟随机关蜂鸟，俯瞰星城。',
    '月影秘林　·　亨利·卢梭《梦》',
    '红莲之岸　·　绯红莲',
    '翡翠洞窟　·　夜光兰',
    '蝶栖古树　·　金蝶花',
    '星夜之城　·　画境奇旅'
  ]
  j.start()
  window.storyFrame = frame => {
    const t = (g.sound.at = frame / fps)
    if (t === 28) j.mount('dragon')
    if (t === 32) j.mount('bird')
    if (t === 36) {
      j.world(true)
      g.buttons.add('KeyW')
    }
    for (let i = 1; i <= 3; i++) {
      if (t === 37 + 3 * i) j.world(true, i)
      if (t === 38 + 3 * i) g.action(undefined, true)
    }
    if (t === 49) {
      if (g.forest.lit.size !== 3) throw new Error('Missing flowers')
      j.mount('bird')
    }
    if (g.mount) j.orbit -= 0.093 / fps
    if (t >= 40 && t < 49) art.player.yaw += 0.026 / fps
    art.paintFrame(1 / fps)
    c.drawImage(canvas, 0, 0)
    c.fillStyle = '#020912'
    c.fillRect(0, 0, w, h * 0.058)
    c.fillRect(0, h * 0.915, w, h * 0.085)
    const i = beats.findLastIndex(x => x <= t)
    c.fillStyle = '#ffeec3'
    c.fillText(i < 5 ? document.getElementById('subtitles').textContent : labels[i - 5], w / 2, h * 0.968)
    c.globalAlpha = Math.max(0, 1 - Math.min(t - beats[i], beats[i + 1] - t) / 0.4)
    c.fillStyle = '#020912'
    c.fillRect(0, 0, w, h)
    c.globalAlpha = 1
  }
}
