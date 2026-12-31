import { Garden } from './garden.js'
import * as T from 'three'
import { clamp, seeded, vec, TAU } from './core.js'
import { clearings, flowers, inks, fruitNames } from './hollows.js'
import { inhabitants } from './fauna.js'

const $ = id => document.getElementById(id)
const saveKey = 'starfall.spring.1'
const blank = () => ({
  beds: [],
  carry: [],
  planted: [],
  harvest: [],
  pods: [],
  met: false,
  bunny: false,
  song: false,
  sky: false,
  race: false,
  end: false,
  best: 0,
  fast: 0
})
const hints = [
  '收集星籽',
  '绯红莲',
  '夜光兰',
  '金蝶花',
  '返回星城',
  '蜂后琥珀',
  '白兔团子',
  '胭脂桃',
  '月光梨',
  '金灯果',
  '记忆挑战',
  '打飞碟',
  '穿越九环',
  '归还春天'
]
const trialNames = ['回声菇谷', '保卫花粉 · 打飞碟', '风铃航道']
const circleNames = ['绯红', '薄荷', '琥珀']
const stages = [
  ['失踪的春天', '飞碟带走了春天。蜂后的翅膀上，留着一粒不会发芽的种子。'],
  ['借一阵风', '蜂后说，梦花记得春天的味道。把花粉送到同色的果园，让荒枝重新结果。'],
  ['月下的约定', '白兔团子守着空空的果篮。分它一口，它就会陪你寻找春天。'],
  ['森林的回声', '团子竖起耳朵。跟着三只蘑菇发光的顺序，敲响沉睡的山谷。'],
  ['星空来客', '回声惊动了偷走花粉的飞碟。到云上的观星台，用星光击落它们。'],
  ['把风带回来', '花粉重获自由。飞过九道风铃，把它们吹向神树。'],
  ['春天的种子', '击碎五枚悬浮的星荚，把里面的种子留给神树。'],
  ['岁轮重启', '九瓣花已经集齐。触碰神树的心，让森林重新下起花雨。'],
  ['春归秘林', '你听见树根下细小的响声。那是第一颗新芽在敲门。']
]
function read() {
  const state = blank()
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey))
    for (const k of Object.keys(state)) {
      if (k === 'beds' && Array.isArray(saved.beds))
        state.beds = saved.beds
          .filter(
            b =>
              Array.isArray(b) &&
              b.length === 3 &&
              b.every(Number.isFinite) &&
              Math.abs(b[0]) <= 103 &&
              Math.abs(b[1]) <= 103 &&
              inks[b[2]]
          )
          .slice(0, 240)
      else if (Array.isArray(state[k]) && Array.isArray(saved[k]))
        state[k] = [
          ...new Set(saved[k].filter(i => Number.isInteger(i) && i >= 0 && i < (k === 'pods' ? 240 : 3)))
        ]
      else if (typeof state[k] === 'boolean') state[k] = saved[k] === true
      else if (typeof state[k] === 'number' && Number.isFinite(saved[k])) state[k] = saved[k]
    }
  } catch {}
  state.beds = state.beds.slice(0, state.pods.length)
  return state
}
function set(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text
}

export class Spring {
  constructor(app, forest, height, spring) {
    this.app = app
    this.g = app.game
    this.f = forest
    this.spring = spring
    this.state = read()
    this.time = 0
    this.lamp = -1
    this.discs = []
    this.game = null
    this.growth = inks.map((_, i) => Number(this.state.planted.includes(i)))
    this.points = clearings.map(([, x, z, , , air], i) => {
      if (i > 0 && i < 4) return forest.seeds[i - 1].p
      if (i === 4) return forest.door
      return air ? vec(x, air + 1.78, z) : vec(x, height(x, z - 6) + (i === 6 ? 1 : 2), z - 6)
    })
    this.art = inhabitants(forest.scene, height, app, this)
    this.makePods(height)
    this.makeRings()
    this.beam = new T.Mesh(
      new T.CylinderGeometry(0.013, 0.055, 1, 7),
      new T.MeshBasicMaterial({
        color: 0xfff4a3,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending
      })
    )
    this.beam.visible = false
    forest.scene.add(this.beam)
    this.garden = new Garden(this, height)
    $('hud').insertAdjacentHTML(
      'beforeend',
      `
     <button id="thread" aria-label="查看秘林故事与地图"><small id="chapter"></small><b id="task"></b><span id="basket"></span></button>
     <div id="trial"><strong id="round"></strong><span id="rule"></span><button id="quit">退出挑战</button></div>
     <div id="keys">${circleNames.map((name, i) => '<button data-tone="' + i + '">' + (i + 1) + '　' + name + '</button>').join('')}</div>
     <div id="ending"><small>月 影 秘 林　·　终 章</small><b>春归万物</b><span>种子落在脚边，整座森林回应了你。</span></div>`
    )
    $('thread').onclick = () => this.g.ui.panel('map')
    $('quit').onclick = () => this.stop()
    for (const b of $('keys').children) b.onclick = () => this.tone(Number(b.dataset.tone))
  }
  reset() {
    this.stop()
    this.state = blank()
    this.garden.redraw()
    this.growth.fill(0)
    this.spring.value = this.ending = 0
    this.syncPods()
    this.save()
  }
  save() {
    try {
      localStorage.setItem(saveKey, JSON.stringify(this.state))
    } catch {}
  }
  get aiming() {
    return !!this.game && this.game.type !== 12
  }
  get seals() {
    const s = this.state
    return s.harvest.length + [s.met, s.bunny, s.song, s.sky, s.race, s.pods.length >= 5].filter(Boolean).length
  }
  track() {
    const s = this.state
    if (s.end) return [8, 0, '自由探索 · 重温挑战']
    if (!s.met) return [0, 5, '拜访蜂后琥珀']
    if (s.harvest.length < 3) {
      const i = s.planted.find(j => !s.harvest.includes(j))
      if (i !== undefined) return [1, i + 7, '采摘' + fruitNames[i]]
      if (s.carry.length) return [1, 7 + s.carry[0], '传粉到' + clearings[7 + s.carry[0]][0]]
      const j = inks.findIndex((_, k) => !s.harvest.includes(k))
      return [1, 1 + j, '采集' + flowers[j][3] + '花粉']
    }
    if (!s.bunny) return [2, 6, '给团子尝尝鲜果']
    if (!s.song) return [3, 10, '解开蘑菇的回声']
    if (!s.sky) return [4, 11, '击落七艘飞碟']
    if (!s.race) return [5, 12, '穿越九道风铃']
    if (s.pods.length < 5) return [6, 0, '击碎星荚 · ' + s.pods.length + ' / 5']
    return [7, 13, '唤醒岁轮神树']
  }
  map() {
    const [chapter, goal] = this.track(),
      s = this.state
    const order = [0, 5, 1, 7, 2, 8, 3, 9, 6, 10, 11, 12, 13, 4]
    const done = i =>
      [
        false,
        ...inks.map((_, k) => s.carry.includes(k) || s.planted.includes(k)),
        false,
        s.met,
        s.bunny,
        ...inks.map((_, k) => s.harvest.includes(k)),
        s.song,
        s.sky,
        s.race,
        s.end
      ][i]
    const status = i => {
      if (i === 0) return '星籽 ' + s.pods.length + '/240'
      if (i === 11 && s.best) return '最快 ' + s.best.toFixed(1) + ' 秒'
      if (i === 12 && s.fast) return '最快 ' + s.fast.toFixed(1) + ' 秒'
      if (i >= 7 && i <= 9 && s.planted.includes(i - 7) && !done(i)) return '待采摘'
      if (i >= 1 && i <= 3 && s.carry.includes(i - 1)) return '已取粉'
      return hints[i]
    }
    return `<section class="story"><strong>${stages[chapter][0]}　·　花瓣 ${this.seals} / 9</strong><p>${stages[chapter][1]}</p></section>
    <div class="grove-links">${order.map(i => `<button data-stop="${i}" class="${goal === i && !s.end ? 'next' : ''}"><i>${done(i) ? '✓' : goal === i && !s.end ? '◆' : String(i + 1).padStart(2, '0')}</i>${clearings[i][0]}<small>${status(i)}</small></button>`).join('')}</div>
    <button class="return-city" data-trip="city">返回星夜之城</button>`
  }
  get district() {
    let min = Infinity,
      id = 0
    this.points.forEach((p, i) => {
      const d = p.distanceToSquared(this.app.player.pos)
      if (d < min) {
        min = d
        id = i
      }
    })
    return clearings[id][0]
  }
  refresh() {
    const [chapter, goal, task] = this.track()
    const s = this.state,
      p = this.app.player
    const q = this.points[goal],
      a = Math.atan2(p.pos.x - q.x, p.pos.z - q.z) - p.yaw
    const arrow = ['↑', '↖', '←', '↙', '↓', '↘', '→', '↗'][(Math.round((a * 4) / Math.PI) + 16) % 8]
    const distance = Math.round(p.pos.distanceTo(q))
    const climb = q.y - p.pos.y > 12 ? ' ↑ 起飞' : ''
    set('chapter', stages[chapter][0] + '　✦ ' + this.seals + '/9')
    set('task', task + (distance > 8 && !s.end ? '　' + arrow + ' ' + distance + ' m' + climb : ''))
    set(
      'basket',
      s.carry.length
        ? '携带 ' + s.carry.map(i => flowers[i][3]).join(' · ')
        : '果实 ' +
            s.harvest.length +
            '/3　星籽 ' +
            s.pods.length +
            (this.g.ui.touch ? '　查看地图' : '　M 地图')
    )
  }
  makePods(height) {
    const rand = seeded(260)
    this.pods = []
    const geometry = new T.OctahedronGeometry(0.35)
    const pods = (this.mesh = new T.InstancedMesh(
      geometry,
      new T.MeshLambertMaterial({ emissive: 0x622248 }),
      240
    ))
    pods.frustumCulled = false
    for (let i = 0; i < 240; i++) {
      const a = rand(0, TAU),
        r = rand(7, 17)
      const [, u, v] = clearings[[0, 5, 6, 7, 8, 9, 10, 13, 3, 1][i % 10]]
      const x = i < 8 ? (i % 2 ? 1 : -1) * (2.38 + 0.36 * Math.cos(i)) : u + r * Math.cos(a)
      const z = i < 8 ? 31 - i * 2.36 : v - 5 + r * Math.sin(a)
      this.pods.push(vec(x, Math.max(0.36, height(x, z)) + rand(0.6, 1.03), z))
      pods.setColorAt(i, new T.Color(i % 2 ? 0xffb447 : 0x58ffee).multiplyScalar(1.4))
    }
    this.f.scene.add(pods)
    this.syncPods()
  }
  syncPods() {
    this.broken = new Set(this.state.pods)
    const m = new T.Matrix4()
    this.pods.forEach((p, i) =>
      this.mesh.setMatrixAt(
        i,
        m.makeScale(...(this.broken.has(i) ? [0, 0, 0] : [0.65, 1.27, 0.65])).setPosition(p)
      )
    )
    this.mesh.instanceMatrix.needsUpdate = true
  }
  burstPod(i) {
    if (this.broken.has(i)) return
    this.state.pods.push(i)
    this.garden.controls()
    this.syncPods()
    this.art.burst(this.pods[i], 0xffb432)
    this.g.sound.ping(401, 3, 0.19, 0.077)
    this.g.ui.notify(
      '收获星籽　·　' + this.state.pods.length + (this.state.pods.length === 5 ? '　集齐神树的种子' : ''),
      1.15
    )
    this.save()
  }
  makeRings() {
    this.rings = []
    const hoop = new T.TorusGeometry(4.6, 0.13, 6, 56)
    const lights = new T.TorusGeometry(4.83, 0.035, 4, 48)
    for (let i = 0; i < 9; i++) {
      const m = new T.Mesh(hoop, new T.MeshBasicMaterial({ color: 0xffba3a }))
      m.position.set(-8 + [0, 1, 3, 5, 5, 2, -1, -3, -5][i], 45.6 + 1.55 * Math.sin(i * 0.9), 66 - 14 * i)
      m.add(new T.Mesh(lights, new T.MeshBasicMaterial({ color: 0x7effef })))
      this.f.scene.add(m)
      this.rings.push(m)
    }
  }
  nearest() {
    let id = -1,
      best = 8.7
    this.points.forEach((p, i) => {
      const d = p.distanceTo(this.app.camera.position)
      if (i > 4 && d < best) {
        best = d
        id = i
      }
    })
    return id
  }
  nearestPod() {
    let id = -1,
      best = 4.6
    const eye = this.app.camera.position
    this.pods.forEach((p, i) => {
      const d = eye.distanceTo(p)
      if (d < best && !this.broken.has(i)) {
        id = i
        best = d
      }
    })
    return id
  }
  prompt() {
    const n = this.f.nearest(),
      s = this.state
    if (n >= 0)
      return n === 3
        ? '返回星夜之城'
        : s.planted.includes(n)
          ? '聆听' + flowers[n][3]
          : '采集' + flowers[n][3] + '花粉'
    const id = this.nearest()
    if (id >= 7 && id <= 9)
      return (
        (s.harvest.includes(id - 7) ? '照料' : s.planted.includes(id - 7) ? '采摘' : '授粉 · ') +
        fruitNames[id - 7]
      )
    if (id >= 0)
      return [
        '和蜂后说话',
        s.bunny ? '摸摸团子' : '喂食白兔',
        null,
        null,
        null,
        '挑战回声菇谷',
        '挑战打飞碟',
        '挑战风铃航道',
        '唤醒神树'
      ][id - 5]
    if (this.nearestPod() >= 0) return '击碎星荚'
    return ''
  }
  pollen(i) {
    const s = this.state
    if (!s.planted.includes(i)) {
      if (!s.carry.includes(i)) s.carry.push(i)
      this.g.ui.notify('取得' + flowers[i][3] + '花粉，跟随蜜蜂前往' + clearings[7 + i][0], 3)
      this.art.burst(this.f.seeds[i].p, inks[i])
      this.save()
    }
  }
  interact(id) {
    const s = this.state,
      g = this.g
    const msg = text => g.ui.notify(text, 3.2)
    if (id < 0) {
      const pod = this.nearestPod()
      if (pod >= 0) return this.burstPod(pod)
      return msg(this.track()[2] + '　·　按 M 看地图')
    }
    if (id === 5) {
      s.met = true
      msg('蜂后　「把梦花的花粉送给同色果树。我的小蜜蜂会带路。」')
    } else if (id === 6) {
      if (!s.harvest.length) return msg('团子　「好饿呀……能带我尝尝果园的新果子吗？」')
      s.bunny = true
      msg('团子咬了一口' + fruitNames[s.harvest[0]] + '，蹦蹦跳跳地跟上了你。')
    } else if (id >= 7 && id <= 9) {
      const i = id - 7
      if (s.harvest.includes(i)) return msg('枝头已留下种子。下一季，' + fruitNames[i] + '会再次开花。')
      if (s.planted.includes(i)) {
        if (this.growth[i] < 1) return msg('再等等，果实正在长大')
        s.harvest.push(i)
        msg('摘下' + fruitNames[i] + '　·　果实 ' + s.harvest.length + '/3')
      } else {
        if (!s.carry.includes(i))
          return msg('这株果树需要' + flowers[i][3] + '花粉　·　前往' + clearings[i + 1][0])
        s.carry = s.carry.filter(k => k !== i)
        s.planted.push(i)
        msg('传粉成功，等果子长大再按一次互动键采摘')
      }
    } else if (id >= 10 && id <= 12) return this.start(id)
    else if (id === 13) {
      if (this.seals < 9) return msg('神树还缺 ' + (9 - this.seals) + ' 枚花瓣　·　' + this.track()[2])
      s.end = true
      this.ending = 6
      this.g.sound.ignite('sun', 0, true)
    }
    this.art.burst(this.points[id], 0xffde62)
    this.g.sound.call(id === 6 ? 'bird' : 'wind')
    this.save()
  }

  action(point, interact) {
    const g = this.g,
      c = this.app.camera
    g.ray.setFromCamera(point, c)
    const ray = g.ray.ray
    if (this.game) {
      if (this.game.type === 11) {
        const hit = this.discs.find(d => d.visible && ray.distanceToPoint(d.p) < 1.96 * d.size)
        // Draw the actual firing line from just under the reticle to the impact.
        const from = vec(0.31, -0.38, -0.79).applyQuaternion(c.quaternion).add(c.position)
        const to = ray.at(hit ? hit.p.distanceTo(c.position) : 33, vec())
        this.beam.position.lerpVectors(from, to, 0.5)
        this.beam.scale.y = from.distanceTo(to)
        this.beam.quaternion.setFromUnitVectors(vec(0, 1, 0), to.sub(from).normalize())
        this.beam.visible = true
        this.beam.material.opacity = 1
        g.sound.ping(866, 0.16, 0.21, 0.058)
        if (hit) {
          hit.visible = false
          hit.cool = 0.58
          this.art.burst(hit.p, 0xffd072)
          this.game.count++
          g.sound.ping(133, 2.5, 0.32, 0.129)
          if (this.game.count >= 7) this.win()
        }
      } else if (this.game.type === 10) {
        const i = [0, 1, 2].find(j => ray.distanceToPoint(vec(-37 + (j - 1) * 2.52, 2.13, 50)) < 1.22)
        if (i !== undefined) this.tone(i)
      }
      return
    }
    let id = this.f.nearest()
    if (interact) {
      if (id >= 0) this.f.activate(id)
      else this.interact(this.nearest())
    } else {
      let nearest = 20,
        hit = -1
      this.pods.forEach((p, i) => {
        const d = c.position.distanceTo(p)
        if (d < nearest && !this.broken.has(i) && ray.distanceToPoint(p) < 0.53) {
          nearest = d
          hit = i
        }
      })
      if (hit !== -1) return this.burstPod(hit)
      id = this.points.findIndex(
        (p, i) =>
          i !== 0 &&
          c.position.distanceTo(p) < 18 &&
          ray.distanceToPoint(p) < (i === 5 || i === 10 ? 3.7 : 2.18)
      )
      if (id > 0 && id < 5) this.f.activate(id - 1)
      else if (id > 4) this.interact(id)
      else if (this.f.nearest() === 3) this.f.activate(3)
    }
    this.g.ui.updateStats()
  }
  start(type) {
    const g = this.g
    g.clearMotion()
    if (g.locked) document.exitPointerLock()
    this.f.move(type)
    g.updateCamera()
    g.ui.mode()
    g.ui.noticeTime = 0
    if (g.hide) g.ui.hide(false)
    this.game = { type, time: 0, count: 0, left: type === 11 ? 36 : 42 }
    $('hud').classList.add('trial', 'trial-' + type)
    if (type === 11) {
      this.discs = Array.from({ length: 3 }, (_, i) => ({
        p: vec(),
        phase: i * 1.82,
        visible: true,
        cool: 0,
        size: 1
      }))
      this.flyDiscs(0)
    }
    if (type === 10) {
      const seq = Array.from({ length: 5 }, () => Math.floor(Math.random() * 3))
      if (seq[0] === seq[1]) seq[1] = (seq[0] + 1) % 3
      Object.assign(this.game, { seq, round: 3 })
      this.playBack()
    }
    g.sound.gate()
  }
  stop(message = '') {
    if (!this.game) return
    const type = this.game.type
    this.game = null
    this.discs = []
    this.lamp = -1
    this.g.clearMotion()
    $('hud').classList.remove('trial', 'trial-' + type)
    if (type === 12 && !message.startsWith('挑战成功')) {
      this.f.move(12)
      this.g.updateCamera()
    }
    if (message) this.g.ui.notify(message, 3.6)
  }
  win() {
    const s = this.state,
      { type, time } = this.game
    if (type === 11) {
      s.sky = true
      s.best = Math.min(s.best || Infinity, time)
    }
    if (type === 12) {
      s.race = true
      s.fast = Math.min(s.fast || Infinity, time)
    }
    if (type === 10) s.song = true
    this.save()
    this.g.sound.ignite('bird', 0, true)
    this.stop('挑战成功　·　' + trialNames[type - 10] + '　' + time.toFixed(1) + ' 秒')
  }
  key(e) {
    if (this.g.overlay || this.g.mount) return false
    if (!this.game) {
      if (!/^(KeyZ|KeyR|Digit[123])$/.test(e.code)) return false
      if (e.repeat) return true
      if (e.code === 'KeyZ') this.garden.sow()
      else if (e.code === 'KeyR') this.garden.undo()
      else this.garden.select(Number(e.code.slice(-1)) - 1)
      return true
    }
    if (e.code === 'Escape') {
      this.stop()
      return true
    }
    if (['KeyN', 'KeyV', 'KeyP'].includes(e.code)) return false
    if (
      this.game.type === 12 &&
      [
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'KeyC',
        'KeyQ',
        'Space',
        'ShiftLeft',
        'ShiftRight',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight'
      ].includes(e.code)
    )
      return false
    if (this.game.type === 10 && /^Digit[123]$/.test(e.code) && !e.repeat)
      this.tone(Number(e.code.slice(-1)) - 1)
    if (this.game.type === 11 && ['Space', 'KeyX'].includes(e.code) && !e.repeat)
      this.action(this.g.pointer, false)
    return true
  }
  flyDiscs(dt) {
    const c = this.app.camera,
      spread = Math.tan((c.fov * Math.PI) / 360)
    this.discs.forEach((d, i) => {
      d.phase += dt * (0.82 + this.game.count * 0.041 + i * 0.09)
      if (!d.visible) {
        d.cool -= dt
        if (d.cool > 0) return
        d.visible = true
        d.phase += Math.PI * 0.89
      }
      const z = 17 + i * 3.1
      const x = Math.sin(d.phase) * 0.79
      const y = (i - 1) * 0.43 + Math.sin(d.phase * 2.3 + i) * 0.128
      d.size = z * spread * Math.min(1, c.aspect) * 0.106
      d.p
        .set(x * z * spread * c.aspect, y * z * spread, -z)
        .applyQuaternion(c.quaternion)
        .add(c.position)
    })
  }
  playBack() {
    const m = this.game
    m.show = true
    m.beat = -1
    m.next = m.time + 0.73
    m.count = 0
  }
  flash(i) {
    this.lamp = i
    this.lampUntil = this.time + 0.37
    this.g.sound.ping([355, 569, 894][i], 0.91, 0.37, 0.115, 0, (i - 1) * 0.6)
  }
  tone(i) {
    const m = this.game
    if (m?.type !== 10 || m.show) return
    this.flash(i)
    if (m.seq[m.count] !== i) {
      this.g.sound.ping(143, 0.58, 0.24, 0.092)
      m.wrong = true
      return this.playBack()
    }
    if (++m.count === m.round) {
      if (++m.round > 5) return this.win()
      this.playBack()
    }
  }
  trial(dt) {
    const m = this.game
    m.time += dt
    let text = ''
    if (m.type === 10) {
      if (m.show && m.time >= m.next) {
        m.wrong = false
        if (++m.beat >= m.round) m.show = false
        else this.flash(m.seq[m.beat])
        m.next = m.time + 0.68
      }
      text = m.wrong ? '顺序不对，重新听一遍' : m.show ? '记住亮起的顺序' : '按顺序点蘑菇，或按 1 / 2 / 3'
      set('round', '回声菇谷　' + (m.round - 2) + ' / 3　·　' + m.count + ' / ' + m.round)
      for (let i = 0; i < 3; i++) $('keys').children[i].classList.toggle('lit', i === this.lamp)
    } else {
      m.left -= dt
      if (m.left <= 0) return this.stop('时间到　·　按互动键再试一次')
      if (m.type === 11) {
        this.flyDiscs(dt)
        text = '瞄准并点击飞碟，夺回花粉'
      } else {
        const p = this.app.camera.position,
          q = this.rings[m.count].position
        if (p.distanceTo(q) < 4.65) {
          this.g.sound.gate()
          this.art.burst(q, 0xffd660)
          if (++m.count === 9) return this.win()
        }
        text =
          this.app.camera.position.z < this.rings[m.count].position.z - 4
            ? '飞过了，转身寻找金环'
            : '向前飞行，依次穿过发光的金环'
      }
      set(
        'round',
        trialNames[m.type - 10] +
          '　' +
          m.count +
          ' / ' +
          (m.type === 11 ? 7 : 9) +
          '　·　' +
          Math.ceil(m.left) +
          ' 秒'
      )
    }
    set('rule', text)
  }
  update(dt) {
    this.time += dt
    if (this.beam.visible) {
      this.beam.material.opacity -= dt * 5.5
      if (this.beam.material.opacity <= 0) this.beam.visible = false
    }
    if (this.lampUntil < this.time) this.lamp = -1
    this.spring.value = clamp(this.spring.value + (this.state.end ? 1 : -1) * dt * 0.65, 0, 1)
    this.ending = Math.max(0, (this.ending || 0) - dt)
    $('ending').classList.toggle('shown', this.ending > 0)
    for (const i of this.state.planted) {
      if (this.growth[i] === 1) continue
      this.growth[i] = Math.min(1, this.growth[i] + dt * 0.47)
      if (this.growth[i] === 1) {
        this.art.burst(this.points[i + 7], inks[i])
        this.g.sound.ping(488, 2.1, 0.42, 0.084)
        this.g.ui.notify(fruitNames[i] + '熟了　·　互动采摘', 1.32)
      }
    }
    if (this.game && dt > 0) this.trial(dt)
    this.rings.forEach((r, i) => {
      const race = this.game?.type === 12
      r.visible = race ? i >= this.game.count : i === 0
      r.material.color.set(!race || i === this.game.count ? 0xffca4a : 0x418ab2)
    })
    this.garden.update(dt)
    this.art.draw(dt)
    if (!this.game && !this.g.mount) this.refresh()
  }
}
