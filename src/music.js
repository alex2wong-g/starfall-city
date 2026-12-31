import bridge1 from './audio/bridge-1.mp3'
import bridge2 from './audio/bridge-2.mp3'
import flight1 from './audio/flight-1.mp3'
import flight2 from './audio/flight-2.mp3'
import temple1 from './audio/temple-1.mp3'
import temple2 from './audio/temple-2.mp3'
import garden1 from './audio/garden-1.mp3'
import garden2 from './audio/garden-2.mp3'
import { tracks } from './tracks.js'
import { clamp, locationOf } from './core.js'

const files = {
  'bridge-1': bridge1,
  'bridge-2': bridge2,
  'flight-1': flight1,
  'flight-2': flight2,
  'temple-1': temple1,
  'temple-2': temple2,
  'garden-1': garden1,
  'garden-2': garden2
}
const key = 'starfall.score.1'
export const modes = { scene: '随景切换', list: '列表循环', one: '单曲循环' }
export function setting(game) {
  if (game.intro === 'film') return game.journey.age < 10.4 ? 2 : 1
  if (game.mount) return 1
  if (game.forest) return game.forest.quest.game?.type === 11 ? 2 : game.player.flying ? 1 : 3
  const p = game.player
  const place = locationOf(p.pos)
  if (game.blocks.active) return 3
  if (p.flying || game.touring || p.pos.y > 18) return 1
  if (place === '太阳神殿' || place === '黑曜祭台' || place === '静水遗迹') return 2
  if (place === '青羽花园' || game.app.voxels.on) return 3
  return 0
}

// Schedule the blend on the audio clock. Even an expensive WebGL frame cannot interrupt it.
function fade(gain, time, length, incoming) {
  const from = incoming ? 0 : gain.value
  gain.cancelScheduledValues(time)
  gain.setValueAtTime(from, time)
  for (let i = 1; i <= 12; i++) {
    const a = (i * Math.PI) / 24
    gain.linearRampToValueAtTime(incoming ? Math.sin(a) : from * Math.cos(a), time + (length * i) / 12)
  }
}

export class Soundtrack {
  constructor(sound) {
    this.sound = sound
    let prefs
    try {
      prefs = JSON.parse(localStorage.getItem(key))
    } catch {}
    this.mode = Object.keys(modes).includes(prefs?.mode) ? prefs.mode : 'scene'
    this.paused = prefs?.paused === true
    this.level = Number.isFinite(prefs?.level) ? clamp(prefs.level, 0, 1) : 0.55
    sound.effects = Number.isFinite(prefs?.effects) ? clamp(prefs.effects, 0, 1) : 0.75
    this.index =
      this.mode === 'scene'
        ? 0
        : Math.max(
            0,
            tracks.findIndex(t => t.id === prefs?.track)
          )
    this.offset = 0
    this.visits = [0, 2, 4, 6]
    this.positions = new Map()
    this.error = false
    this.retryAt = 0
  }
  save() {
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          mode: this.mode,
          track: tracks[this.index].id,
          level: this.level,
          effects: this.sound.effects,
          paused: this.paused
        })
      )
    } catch {}
  }
  connect(ctx, output) {
    this.ctx = ctx
    this.out = ctx.createGain()
    this.out.gain.value = this.level * 0.72
    this.bus = ctx.createGain()
    this.bus.connect(this.out)
    this.out.connect(output)
    if (ctx.startRendering) return
    if (this.mode === 'scene' && !this.restart) this.index = this.visits[this.scene()]
    // The panel pauses the camera. Music, however, must continue to advance there.
    this.timer = setInterval(() => this.tick(), 150)
    this.tick()
  }
  get duration() {
    return this.deck?.index === this.index ? this.deck.buffer.duration : tracks[this.index].seconds
  }
  get position() {
    return this.deck?.index === this.index ? this.elapsed(this.deck) : this.offset
  }
  elapsed(deck) {
    return Math.max(0, this.ctx.currentTime - deck.start) % deck.buffer.duration
  }
  get audible() {
    return this.sound.enabled && !this.paused && this.level > 0
  }
  get playing() {
    return this.audible && this.ctx?.state === 'running' && this.deck?.index === this.index
  }
  volume(value) {
    this.level = clamp(value, 0, 1)
    this.out?.gain.setTargetAtTime(this.level * 0.72, this.ctx.currentTime, 0.024)
    this.save()
    this.tick()
  }
  toggle() {
    this.paused = !this.paused
    this.error = false
    this.save()
    this.tick()
  }
  setMode(mode) {
    this.mode = mode
    if (mode === 'scene') this.arrive(this.scene())
    this.save()
    this.tick()
  }
  select(i) {
    if (this.mode === 'scene') this.mode = 'list'
    this.paused = false
    this.change((i + tracks.length) % tracks.length, 0, 0.62)
    this.save()
    this.tick()
  }
  seek(seconds) {
    this.change(this.index, clamp(seconds, 0, this.duration - 0.08), 0.06)
    this.tick()
  }
  arrive(scene) {
    const i = this.visits[scene]
    if (i !== this.index) {
      this.change(i, this.positions.get(i) || 0, 1.85)
      // A slow request can still be pending when the player returns.
      if (this.deck?.index === i) this.restart = false
    }
    this.waiting = null
  }
  change(i, offset, blend) {
    this.index = i
    this.offset = offset
    this.blend = blend
    this.restart = true
    this.retryAt = 0
    this.error = false
    if (this.loading && this.loading.index !== i) this.cancel()
  }
  cancel() {
    this.loading?.controller.abort()
    this.loading = null
  }
  async decode(index, signal) {
    const res = await fetch(files[tracks[index].id], { signal })
    if (!res.ok) throw Error('Audio ' + res.status)
    const data = await res.arrayBuffer()
    if (signal?.aborted) throw Error('Cancelled')
    const buffer = await this.ctx.decodeAudioData(data)
    if (Math.abs(buffer.duration - tracks[index].seconds) > 1) throw Error('Incomplete audio')
    return buffer
  }
  // Only decode when required. Keep at most the current track and one spare, never
  // eight full PCM files. The same code accepts files from Pages and inline data URLs.
  async load(index) {
    if (this.loading?.index === index || this.ctx.currentTime < this.retryAt) return
    this.cancel()
    this.spare = null
    const request = (this.loading = { index, controller: new AbortController() })
    const alarm = setTimeout(() => request.controller.abort(), 30000)
    try {
      const buffer = await this.decode(index, request.controller.signal)
      if (this.loading !== request || request.controller.signal.aborted) return
      this.spare = { index, buffer }
      this.error = false
    } catch {
      if (this.loading !== request) return
      this.error = index === this.index
      this.retryAt = this.ctx.currentTime + 10
    } finally {
      clearTimeout(alarm)
      if (this.loading === request) {
        this.loading = null
        this.tick()
      }
    }
  }
  stop(length) {
    const d = this.deck
    if (!d) return
    const now = this.ctx.currentTime
    this.positions.set(d.index, this.elapsed(d))
    if (this.tail) {
      // Retire an older crossfade quickly if the listener skips several times.
      fade(this.tail.gain.gain, now, 0.045, false)
      this.tail.node.stop(now + 0.05)
    }
    this.tail = d
    fade(d.gain.gain, now, length, false)
    d.node.stop(now + length + 0.012)
    this.spare = { index: d.index, buffer: d.buffer }
    this.deck = null
  }
  start(buffer) {
    const ctx = this.ctx
    const time = ctx.currentTime
    const length = this.deck ? this.blend : 0.45
    const index = this.index
    const offset = Math.min(this.offset, buffer.duration - 0.05)
    this.spare = null
    this.stop(length)
    const node = ctx.createBufferSource()
    node.buffer = buffer
    // If the next network request fails, the current recording keeps playing.
    node.loop = true
    const gain = ctx.createGain()
    node.connect(gain)
    gain.connect(this.bus)
    fade(gain.gain, time, length, true)
    node.onended = () => {
      node.disconnect()
      gain.disconnect()
      if (this.tail?.node === node) this.tail = null
    }
    node.start(time, offset)
    this.deck = { node, buffer, gain, index, start: time - offset }
    this.restart = false
    this.error = false
    if (this.mode === 'scene') this.visits[index >> 1] = index
  }
  tick() {
    if (!this.ctx) return
    if (this.paused || !this.level) {
      this.cancel()
      if (this.deck && !this.restart) this.offset = this.position
      this.stop(0.09)
      return
    }
    if (!this.sound.enabled || this.ctx.state !== 'running' || document.hidden) return
    if (this.mode === 'scene') {
      const scene = this.scene()
      if (this.index >> 1 === scene) this.waiting = null
      else if (scene !== this.waiting) {
        this.waiting = scene
        this.since = this.ctx.currentTime
      } else if (this.ctx.currentTime - this.since >= 1.05) this.arrive(scene)
    }
    if (!this.deck || this.restart) {
      const source = this.deck?.index === this.index ? this.deck : this.spare
      if (source?.index === this.index) this.start(source.buffer)
      else this.load(this.index)
      return
    }
    const remaining = this.duration - this.position
    if (remaining > 13) return
    const next =
      this.mode === 'scene'
        ? this.index ^ 1
        : this.mode === 'list'
          ? (this.index + 1) % tracks.length
          : this.index
    const source = next === this.index ? this.deck : this.spare
    if (source?.index !== next) {
      this.load(next)
      return
    }
    if (remaining <= 2.65) {
      this.change(next, 0, Math.max(0.06, remaining - 0.05))
      this.start(source.buffer)
      if (this.mode === 'list') this.save()
    }
  }
}
