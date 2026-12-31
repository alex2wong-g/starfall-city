import { Soundtrack, setting } from './music.js'
import { clamp } from './core.js'

const vary = (range = 0.1) => 1 + range * (Math.random() * 2 - 1)
const side = v => clamp(v, -1, 1)

// The recordings and the city's short physical sounds share one gesture and limiter.
// Offline film renders use the exact same effects with a supplied timeline.
export class SoundFX {
  constructor(game) {
    this.game = game
    this.enabled = true
    this.foot = -1
    this.at = 0
    this.nextWind = this.nextWing = this.nextCall = 0
    this.music = new Soundtrack(this)
    this.music.scene = () => setting(game)
    try {
      this.enabled = localStorage.getItem('starfall.mute') !== '1'
    } catch {}
  }
  connect(a) {
    this.ctx = a
    this.mix = a.createDynamicsCompressor()
    this.mix.threshold.value = -11
    this.mix.knee.value = 10
    this.mix.ratio.value = 8
    this.mix.connect(a.destination)
    this.out = a.createGain()
    this.out.gain.value = this.effects * 0.88
    this.out.connect(this.mix)
    // Two quiet, unequal reflections from the stone walls. No feedback loop.
    for (const [time, level, pan] of [
      [0.081, 0.13, -0.54],
      [0.154, 0.064, 0.68]
    ]) {
      const delay = a.createDelay()
      delay.delayTime.value = time
      const reflection = a.createGain()
      reflection.gain.value = level
      const wall = a.createStereoPanner()
      wall.pan.value = pan
      this.out.connect(delay).connect(reflection).connect(wall).connect(this.mix)
    }
    this.grains = a.createBuffer(1, a.sampleRate * 3, a.sampleRate)
    const d = this.grains.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    this.music.connect(a, this.mix)
  }
  unlock() {
    if (!this.enabled || this.fixed || document.hidden) return
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    try {
      if (!this.ctx) this.connect(new Audio())
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
    } catch {}
  }
  visibility() {
    if (!this.ctx || this.fixed) return
    if (document.hidden || !this.enabled) this.ctx.suspend().catch(() => {})
    else this.unlock()
  }
  toggle() {
    this.enabled = !this.enabled
    if (this.enabled) {
      this.unlock()
      this.ping(633, 1.45, 0.24, 0.12)
    } else this.visibility()
    try {
      localStorage.setItem('starfall.mute', this.enabled ? '0' : '1')
    } catch {}
  }
  volume(value) {
    this.effects = clamp(value, 0, 1)
    this.out?.gain.setTargetAtTime(this.effects * 0.88, this.ctx.currentTime, 0.022)
    this.music.save()
  }
  get now() {
    return (this.ctx?.currentTime || 0) + this.at
  }
  pan(point) {
    const { pos, yaw } = this.game.player
    const x = point.x - pos.x,
      z = point.z - pos.z
    return (0.83 * (Math.cos(yaw) * x - Math.sin(yaw) * z)) / Math.max(1.6, Math.hypot(x, z))
  }
  source(node, delay, duration, level, rise, pan, filter) {
    const a = this.ctx,
      now = this.now + delay
    const env = a.createGain()
    const spatial = a.createStereoPanner()
    const [left, right] = Array.isArray(pan) ? pan : [pan, pan]
    spatial.pan.setValueAtTime(side(left), now)
    spatial.pan.linearRampToValueAtTime(side(right), now + duration * 0.77)
    if (filter) node.connect(filter).connect(env)
    else node.connect(env)
    env.gain.setValueAtTime(0.0001, now)
    env.gain.exponentialRampToValueAtTime(level, now + rise)
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    env.connect(spatial).connect(this.out)
    if (filter) node.start(now, Math.random() * 0.5)
    else node.start(now)
    node.stop(now + duration + 0.03)
    node.onended = () => {
      node.disconnect()
      filter?.disconnect()
      env.disconnect()
      spatial.disconnect()
    }
  }
  ping(hz, ratio, len, vol, delay = 0, pan = 0, rise = 0.006, type = 'sine') {
    if (!this.enabled || !this.ctx || !this.effects) return
    const osc = this.ctx.createOscillator(),
      at = this.now + delay
    osc.type = type
    osc.frequency.setValueAtTime(hz, at)
    osc.frequency.exponentialRampToValueAtTime(hz * ratio, at + len)
    this.source(osc, delay, len, vol, rise, pan)
  }
  noise(hz, end, len, vol, delay = 0, rise = 0.006, q = 0.98, pan = 0) {
    if (!this.enabled || !this.ctx || !this.effects) return
    const a = this.ctx,
      b = a.createBufferSource(),
      f = a.createBiquadFilter()
    b.buffer = this.grains
    b.playbackRate.value = vary(0.13)
    f.type = 'bandpass'
    f.Q.value = q
    f.frequency.setValueAtTime(hz, this.now + delay)
    f.frequency.exponentialRampToValueAtTime(end, this.now + delay + len)
    this.source(b, delay, len, vol, rise, pan, f)
  }
  step(hard, water) {
    const k = hard ? 1.5 : 0.8
    const pan = (this.foot *= -1) * 0.15
    if (water) {
      this.noise(440, 2100, 0.42, k * 0.38, 0.02, 0.026, 0.76, pan)
      for (let i = 0; i < 4; i++) this.ping(272 * vary(0.46), 2.8, 0.13, 0.053 * k, 0.02 + i * 0.038, pan * i)
      return
    }
    this.noise(252 * vary(), 77, 0.2, 0.53 * k, 0, 0.005, 0.85, pan)
    this.noise(1640 * vary(0.18), 363, 0.14, 0.117 * k, 0.033, 0.009, 1, pan)
    this.ping(123 * vary(), 0.46, 0.13, 0.123 * k, 0, pan)
  }
  travel() {
    if (!this.enabled || !this.ctx || !this.effects) return
    const { player: p, app, woken } = this.game
    if (p.flying && this.now >= this.nextWind) {
      const speed = Math.min(1, p.velocity.length() / 24)
      if (speed > 0.12) {
        const dir = -Math.cos(this.now * 1.7)
        this.noise(290 * vary(0.39), 105 + 130 * speed, 1.46, 0.22 * speed, 0, 0.42, 0.64, [dir, -dir])
        this.noise(1300 * vary(0.35), 376, 1.14, 0.068 * speed, 0.045, 0.31, 1.2, [-dir, dir])
      }
      this.nextWind = this.now + 0.34
    }
    const bird = app.hummingbird?.state
    if (woken.has('bird') && bird && this.now >= this.nextWing) {
      const distance = bird.position.distanceTo(app.camera.position)
      if (distance < 11) {
        const pan = this.pan(bird.position),
          strength = (1 - distance / 11) * 0.085
        for (let i = 0; i < 6; i++) this.noise(870, 155, 0.084, strength, i * 0.047, 0.012, 0.78, pan)
        if (this.now >= this.nextCall) {
          this.ping(1563 * vary(), 1.86, 0.17, strength, 0, pan)
          this.ping(2387 * vary(), 0.63, 0.13, strength, 0.118, pan)
          this.nextCall = this.now + 4.3 * vary(0.28)
        }
      }
      this.nextWing = this.now + 0.28
    }
  }
  flight(on) {
    this.noise(on ? 230 : 1420, on ? 2390 : 185, 0.86, 0.34, 0, 0.16, 0.55, [-0.68, 0.67])
    this.noise(104, 370, 0.66, 0.52, 0.06, 0.12, 1.5, [0.76, -0.43])
    this.ping(on ? 145 : 313, on ? 3.4 : 0.25, 0.65, 0.092, 0, 0, 0.11)
  }
  style(on) {
    this.noise(on ? 1800 : 310, on ? 461 : 2800, 0.44, 0.16, 0, 0.08, 1.09, on ? [-0.62, 0.52] : [0.54, -0.64])
    for (let i = 0; i < 5; i++)
      this.ping((on ? 340 : 790) * vary(0.15), on ? 0.74 : 1.62, 0.124, 0.074, 0.031 * i, (i - 2) * 0.29)
  }
  place(slot, pan = 0) {
    const hz = [662, 975, 149, 312, 1490][slot] * vary(0.048)
    const ring = [0.32, 0.53, 0.12, 0.24, 0.64][slot]
    this.noise(336, 110, 0.19, 0.47, 0, 0.008, 1, pan)
    this.ping(183, 0.51, 0.13, 0.153, 0, pan)
    this.ping(hz, slot === 2 ? 0.57 : 0.995, ring, 0.112, 0.014, pan)
    this.ping(hz * 2.27, 0.983, ring * 0.7, 0.038, 0.018, pan)
    if (slot === 3) this.noise(1380, 320, 0.13, 0.21, 0.062, 0.004, 0.87, pan)
  }
  shatter(b, pan = 0) {
    const glass = b.reward === 5 || b.slot === 4
    const clay = b.name === '彩陶罐'
    const metal = b.slot === 1 || b.name === '浮雕石'
    this.noise(glass ? 2010 : 672, 79, 0.38, glass ? 0.38 : 0.75, 0, 0.005, 0.9, pan)
    this.ping(clay ? 357 : 163, 0.37, 0.21, 0.24, 0, pan)
    for (let i = 0; i < 7; i++) {
      const delay = 0.014 + Math.random() * 0.26
      const dir = pan + Math.random() * 0.75 - 0.375
      this.noise((clay ? 2530 : 1340) * vary(0.55), 295, 0.13 * vary(0.4), 0.27, delay, 0.006, 1, dir)
      if (glass || clay || metal || b.slot === 0)
        this.ping(
          (glass ? 2210 : clay ? 772 : 1082) * vary(0.49),
          0.976,
          clay ? 0.134 : 0.56,
          0.078 / (1 + i * 0.16),
          delay,
          dir
        )
    }
    if (glass) this.ping(1217, 1.017, 1.32, 0.095, 0.086, pan)
  }
  rebuild() {
    this.noise(166, 2963, 0.54, 0.28, 0, 0.358, 1, [-0.62, 0.42])
    this.ping(387, 2.35, 0.49, 0.082, 0, 0, 0.285)
    this.ping(182, 0.66, 0.16, 0.15, 0.397)
  }
  growl(pan) {
    if (!this.enabled || !this.ctx || !this.effects) return
    // A stuttering air column excites the throat. The two resonances move together
    // while the rasp and the low pulse rate vary independently.
    const a = this.ctx,
      rate = a.sampleRate
    const voice = a.createBuffer(1, Math.floor(rate * 1.42), rate)
    const samples = voice.getChannelData(0),
      air = this.grains.getChannelData(0)
    let phase = 0,
      low = 0,
      rasp = 0,
      jitter = 1
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate,
        strength = Math.sin((Math.PI * i) / samples.length)
      if (phase > 1) {
        phase -= 1
        jitter = vary(0.25)
      }
      phase += ((30 + 17 * strength + 9 * Math.sin(5 * t)) * jitter) / rate
      const pulse = Math.exp(-phase * 5)
      const throat = Math.sin(phase * 2 * Math.PI) + 0.42 * Math.sin(phase * 4 * Math.PI)
      low += 0.055 * (air[i] - low)
      rasp += 0.25 * (air[i] - rasp)
      const breath = (low * 2.6 + rasp * 0.17) * (0.28 + 1.72 * pulse)
      const tone = (Math.sin(phase * 11 * Math.PI) + 0.34 * Math.sin(phase * 27 * Math.PI)) * pulse
      const envelope = Math.min(1, t * 6) * strength ** 0.63 * (1.18 - t * 0.44)
      samples[i] = Math.tanh(throat * 0.31 + breath + tone) * envelope
    }
    const node = a.createBufferSource()
    node.buffer = voice
    node.playbackRate.value = vary(0.06)
    this.source(node, 0, 2.2, 0.37, 0.145, pan)
    this.noise(410, 86, 1.12, 0.58, 0.26, 0.29, 1.7, pan)
    this.ping(108, 0.47, 1.35, 0.19, 0.09, pan, 0.26, 'triangle')
  }
  // Different resonators for the five guardians. Interacting again replays their calls.
  call(id, pan = 0) {
    if (this.now < (this.lastCall ?? -1) + 0.36 && this.lastId === id) return
    this.lastCall = this.now
    this.lastId = id
    if (id === 'wind') {
      this.noise(315, 4900, 1.64, 0.43, 0, 0.29, 0.83, [-0.9, 0.9])
      this.noise(4610, 511, 1.23, 0.23, 0.24, 0.24, 3.2, [0.9, -0.7])
      for (let i = 0; i < 9; i++)
        this.noise(5400, 1740, 0.092, 0.099, 0.18 + 0.063 * i, 0.006, 1.1, (i - 4) * 0.19)
    } else if (id === 'bird') {
      for (let i = 0; i < 7; i++)
        this.ping(513 * vary(0.21), 0.42, 0.054, 0.132, 0.043 * i, pan, 0.003, 'triangle')
      this.ping(1360, 2.07, 0.26, 0.096, 0.13, pan, 0.061)
      this.ping(2732, 0.61, 0.19, 0.076, 0.308, pan)
      this.ping(1690, 1.66, 0.18, 0.055, 0.46, pan)
      this.nextCall = this.now + 3.2
    } else if (id === 'cat') {
      this.growl(pan)
    } else if (id === 'eagle') {
      this.noise(315, 1670, 0.96, 0.22, 0, 0.12, 1.4, [0.7, -0.27])
      this.ping(1140, 1.66, 0.35, 0.075, 0.06, [-0.65, 0.33], 0.176)
      this.ping(1786, 0.41, 0.98, 0.11, 0.32, [0.33, 0.8], 0.06, 'triangle')
      this.noise(2944, 987, 0.89, 0.098, 0.29, 0.067, 3.3, [0.23, 0.8])
    } else {
      this.noise(1110, 160, 0.42, 0.35, 0, 0.008, 0.73, pan)
      for (const n of [1, 1.48, 2.17, 2.74, 4.4, 6.27])
        this.ping(315 * n, 1.009, 3.7 / n ** 0.54, 0.165 / n, 0.044, pan)
    }
  }
  ignite(id, pan = 0, finale = false) {
    if (!this.enabled || !this.ctx || !this.effects) return
    this.noise(167, 1690, 1.2, 0.33, 0.02, 0.123)
    this.ping(94, 0.57, 1.45, 0.28)
    this.call(id, pan)
    const bus = this.music.bus?.gain
    if (bus) {
      bus.cancelScheduledValues(this.now)
      bus.setTargetAtTime(0.49, this.now, 0.06)
      bus.setTargetAtTime(1, this.now + 0.79, 0.48)
    }
    if (finale) {
      for (let i = 0; i < 28; i++) {
        const delay = 0.68 + (i + Math.random()) * 0.17
        const dir = Math.random() * 2 - 1
        this.ping(1330 * vary(0.65), 0.97, 1.06, 0.029 * vary(0.4), delay, [dir, dir * 0.5], 0.008)
        if (i % 4 === 0) this.noise(2020, 343, 1.27, 0.1, delay, 0.17, 1.17, [dir, -dir])
      }
    }
  }
  gate() {
    this.noise(420, 1630, 0.88, 0.32, 0.01, 0.17, 0.82, [-0.91, 0.91])
    this.ping(601, 3.6, 0.47, 0.092)
    this.ping(145, 0.43, 0.57, 0.17, 0.09)
  }
  vortex(index) {
    const dir = index === 0 ? -0.91 : 0.91
    for (let i = 0; i < 4; i++) {
      const p = i % 2 ? -dir : dir
      const at = i * 0.26
      this.noise(139, 2670, 1.18, 0.41, at, 0.136, 0.82, [p, -p])
      this.ping(875 / (i + 1), 0.27, 1.24, 0.099, at, [p, -p], 0.09)
    }
    this.ping(86, 0.53, 1.83, 0.31)
  }
}
