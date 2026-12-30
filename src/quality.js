// Trade resolution for frame time only after sustained pressure. DOM text is always at native resolution.
export class Resolution {
  constructor({ renderer, camera, lake }, refresh) {
    this.renderer = renderer
    this.camera = camera
    this.lake = lake
    this.refresh = refresh
    this.scale = 1
    this.frames = 0
    this.window = 0
    this.fastWindows = 0
    this.resize()
    addEventListener('resize', () => this.resize())
  }
  resize() {
    const { renderer, camera, lake } = this
    const w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight)
    const coarse = matchMedia('(pointer:coarse)').matches
    const budget = coarse ? 1260000 : 2790000
    const ratio = Math.min(1.8, devicePixelRatio, Math.sqrt(budget / (w * h)))
    renderer.setPixelRatio(ratio * this.scale)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = camera.aspect < 1 ? 75 : 64
    camera.updateProjectionMatrix()
    const pixels = Math.round((coarse ? 448 : 624) * this.scale)
    lake.target.setSize(pixels, Math.min(740, Math.round(pixels / camera.aspect)))
    this.refresh()
  }
  measure(dt) {
    if (dt <= 0) return
    this.frames++
    this.window += Math.min(0.25, dt)
    if (this.window < 1.6) return
    const fps = this.frames / this.window
    this.frames = 0
    this.window = 0
    this.fastWindows = fps > 53 ? this.fastWindows + 1 : 0
    const old = this.scale
    if (fps < 24) this.scale = Math.max(0.55, this.scale * (fps < 12 ? 0.74 : 0.88))
    else if (this.fastWindows >= 4 && this.scale < 1) {
      this.scale = Math.min(1, this.scale + 0.08)
      this.fastWindows = 0
    }
    if (this.scale !== old) this.resize()
  }
}
