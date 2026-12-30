// Short diegetic effects. The source is a bank of resonances excited by a random impact.
// Nothing plays until a user gesture, and the context is shared for the entire session.
export class SoundFX {
  constructor() {
    this.enabled = true
    try {
      this.enabled = localStorage.getItem('starfall.mute') !== '1'
    } catch {}
  }
  connect(a) {
    this.ctx = a
    const limiter = a.createDynamicsCompressor()
    limiter.threshold.value = -15
    limiter.ratio.value = 5
    limiter.connect(a.destination)
    this.out = a.createGain()
    this.out.gain.value = 0.47
    this.out.connect(limiter)
    this.grains = a.createBuffer(1, a.sampleRate * 2, a.sampleRate)
    const d = this.grains.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  unlock() {
    if (!this.enabled) return
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    try {
      if (!this.ctx) this.connect(new Audio())
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    } catch {}
  }
  toggle() {
    this.enabled = !this.enabled
    if (this.enabled) {
      this.unlock()
      this.ping(633, 1.45, 0.24, 0.12)
    } else if (this.ctx) this.ctx.suspend().catch(() => {})
    try {
      localStorage.setItem('starfall.mute', this.enabled ? '0' : '1')
    } catch {}
  }
  source(node, delay, duration, volume, rise, filter) {
    const a = this.ctx,
      now = a.currentTime + delay
    const g = a.createGain()
    if (filter) {
      node.connect(filter)
      filter.connect(g)
    } else node.connect(g)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(volume, now + rise)
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    g.connect(this.out)
    node.start(now)
    node.stop(now + duration + 0.03)
    node.onended = () => {
      node.disconnect()
      filter?.disconnect()
      g.disconnect()
    }
  }
  ping(hz, ratio, len, vol, delay = 0) {
    if (!this.enabled || !this.ctx) return
    const osc = this.ctx.createOscillator(),
      at = this.ctx.currentTime + delay
    osc.frequency.setValueAtTime(hz, at)
    osc.frequency.exponentialRampToValueAtTime(hz * ratio, at + len)
    this.source(osc, delay, len, vol, 0.006)
  }
  noise(hz, end, len, vol, delay = 0, rise = 0.006, q = 0.98) {
    if (!this.enabled || !this.ctx) return
    const a = this.ctx,
      b = a.createBufferSource(),
      f = a.createBiquadFilter()
    b.buffer = this.grains
    b.playbackRate.value = 0.84 + 0.3 * Math.random()
    f.type = 'bandpass'
    f.Q.value = q
    f.frequency.setValueAtTime(hz, a.currentTime + delay)
    f.frequency.exponentialRampToValueAtTime(end, a.currentTime + delay + len)
    this.source(b, delay, len, vol, rise, f)
  }
  step(hard, water) {
    const k = hard ? 1.4 : 0.7
    if (water) {
      this.noise(440, 2100, 0.36, k * 0.28, 0.02, 0.026)
      this.ping(295, 2.6, 0.11, 0.038)
      return
    }
    this.noise(240, 77, 0.18, 0.43 * k)
    this.noise(1510 + Math.random() * 492, 363, 0.14, 0.094 * k, 0.033)
    this.ping(115 + Math.random() * 18, 0.46, 0.115, 0.108 * k)
  }
  flight(on) {
    this.noise(on ? 230 : 1420, on ? 2390 : 185, 0.86, 0.28, 0, 0.16, 0.55)
    this.noise(104, 370, 0.66, 0.39, 0.06, 0.12, 1.5)
  }
  shatter(b) {
    this.noise(672, 79, 0.32, 0.74)
    this.ping(163, 0.37, 0.177, 0.26)
    for (let k = 0; k < 8; k++) {
      this.noise(
        900 + Math.random() * 3700,
        295,
        0.09 + Math.random() * 0.23,
        0.12 + Math.random() * 0.2,
        Math.random() * 0.23
      )
    }
    if (b.reward > 1)
      for (const n of [1, 1.39, 2.461, 3.71])
        this.ping((b.reward === 5 ? 1245 : 468) * n, 0.965, 0.56, 0.087 / n, 0.052)
  }
  ignite() {
    this.noise(167, 1690, 1.2, 0.32, 0.02, 0.123)
    this.ping(94, 0.57, 1.45, 0.31)
    for (const n of [1, 1.48, 2.17, 2.74, 4.4, 6.27])
      this.ping(441 * n, 1.009, 2.6 / n ** 0.54, 0.127 / n, 0.098)
  }
  gate() {
    this.noise(420, 1630, 0.88, 0.32, 0.01, 0.17)
    this.ping(601, 3.6, 0.47, 0.083)
  }
}
