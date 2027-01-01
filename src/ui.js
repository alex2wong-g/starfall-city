import { passages } from './journey.js'
import { locationOf, altitude, DEG, EDGE } from './core.js'
import { materials } from './blocks.js'
import { DURATION } from './voyage.js'
import { chart, instructions } from './map.js'
import { icon, keycap as key, seal, tool } from './glyphs.js'
import { musicPanel, wireMusic } from './player-ui.js'
import { tracks } from './tracks.js'
const $ = id => document.getElementById(id)
const show = (el, v) => el.classList.toggle('visible', v)
function set(el, s) {
  if (el.textContent !== String(s)) el.textContent = s
}
function compass() {
  const directions = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
  const ticks = []
  for (let a = -270; a <= 270; a += 5) {
    const i = (a / 45 + 8) % 8
    ticks.push(
      `<i style="left:${a * 3.58}px" class="${a % 45 === 0 ? 'major' : a % 15 === 0 ? 'mid' : ''}">${a % 45 === 0 ? `<span>${directions[i]}</span>` : ''}</i>`
    )
  }
  return `<div id="compass" aria-hidden="true"><div id="ticks">${ticks.join('')}</div>
    <svg class="needle" width="14" height="11" viewBox="0 0 14 11"><path d="M0 0 7 10 14 0 7 3Z" fill="#ffdb87"/></svg></div>`
}
const tabs = [
  ['map', 'map', '地图'],
  ['journey', 'wings', '画境与坐骑'],
  ['music', 'music', '音乐'],
  ['help', 'help', '操作']
]
function toolbar(type, g) {
  if (type === 'reset') return ''
  return `<nav class="menu-tabs" aria-label="系统菜单">${tabs
    .map(
      ([id, symbol, label]) =>
        `<button data-tab="${id}" aria-pressed="${id === type}">${icon(symbol, 17)}${label}</button>`
    )
    .join('')}</nav>
  ${g.forest?.quest.game || g.mount || g.blocks.active || g.touring ? `<div class="session-actions"><button data-command="close">继续游戏</button><button data-command="leave">${g.forest?.quest.game ? '退出挑战' : g.mount ? '离开坐骑' : g.touring ? '结束巡游' : '结束搭建'}</button></div>` : ''}`
}
function blocksBar() {
  return `<div id="palette" aria-label="搭建方块">
    <span class="block-hint">${icon('pointer', 18)}左键击碎</span>
    <div class="samples">${materials
      .map(
        (
          m,
          i
        ) => `<button class="sample" id="slot-${i}" aria-label="${m.name}" title="${i + 1} · ${m.name}" style="--tint:#${m.color.toString(16).padStart(6, '0')}">
    <svg viewBox="0 0 32 34" aria-hidden="true">
      <path d="M2 9 16 1 30 9 30 25 16 33 2 25Z" fill="var(--tint)"/>
      <path d="M2 9 16 17 30 9 16 1Z" fill="#fff" opacity=".36"/>
      <path d="M16 17 30 9 30 25 16 33Z" fill="#02122f" opacity=".42"/>
      <path d="M2 9 16 17 16 33 2 25Z" fill="#022543" opacity=".07"/>
      ${i === 3 ? '<path d="M2 9 16 17 16 33 2 25Z M16 17 30 9 30 25 16 33Z" fill="#22516a"/><path d="m3 20 10 6v-6l-6-3v2m21 1-9 5v-5l6-3v2" fill="none" stroke="#ffbd3e" stroke-width="2"/>' : ''}
      ${i === 4 ? '<path d="m7 14 1 4 4 4-4-1-1 4-1-5-3-3 3 1Z" fill="#fff"/>' : ''}
    </svg>
    <small>${i + 1}</small></button>`
      )
      .join('')}</div>
    <button id="build"><span id="sample-name"></span><span id="place-hint"></span></button>
  </div>`
}
function intro() {
  return `<header id="brand">${seal()}<div><h1>星夜之城</h1><div class="location">${icon('pin', 13)}<span id="district">星河长桥</span></div></div></header>
  <button id="journey" aria-label="画境与坐骑 J">${icon('wings', 18)}画境与坐骑</button>
  ${compass()}
  <nav id="tools" aria-label="漫游工具">
    <button id="voxel" class="tool round"></button>
    ${tool('map', '世界地图  M')}${tool('music', '星夜原声  N')}${tool('volume', '全部静音  V', 'sound')}${tool('expand', '全屏显示')}${tool('help', '操作指南  ?')}
  </nav>
  <div id="song-caption" aria-hidden="true">${icon('music', 14)}<span></span></div>
  <div id="aim" aria-hidden="true"><i></i></div>
  <div id="prompts">
    <div id="success" role="status"><strong></strong><span></span></div>
    <div id="notice" role="status"></div>
    <button id="act"></button>
  </div>
  <div id="gains" aria-hidden="true"></div>
  <div id="foot">
    <button id="vault" aria-label="查看图腾与星屑">
      <span class="wealth">${icon('crystal', 23)}<span>星屑</span><b id="score">0</b></span>
      <span class="progress">${icon('shrine', 22)}<span>图腾</span><b id="woken">0</b><small>/ 5</small><span id="marks"></span></span>
    </button>
    <div id="controls">
      <span>${['W', 'A', 'S', 'D'].map(key).join('')}<b>移动</b></span>
      <span>${icon('drag', 17)}<b>鼠标环视</b></span>
      <span id="jump">${key('空格')}<b>跳跃</b></span>
      <span>${icon('pointer', 19)}<b id="click-hint">击碎</b></span>
      <span>${key('E')}<b>互动</b></span><span>${key('Esc')}<b>菜单</b></span>
    </div>
    ${blocksBar()}
    <button id="mode" aria-label="切换飞行">
      <div class="mode-caption"><div><b id="flight-label">飞行</b>${key('F')}</div><span id="height"></span></div>
      <div class="dial"><span id="flight-icon">${icon('wings', 33)}</span></div>
    </button>
  </div>
  <button id="tour-end"><i></i>${icon('wings', 19)}<span>结束巡游</span>${icon('close', 15)}</button>
  <div id="stick" aria-label="移动摇杆"><i></i></div>
  <div id="touch-controls">
    <button class="round" id="touch-act" aria-label="互动">${icon('hand', 22)}</button>
    <button class="round" id="touch-up" aria-label="跳跃或上升">${icon('up', 23)}</button>
    <button class="round" id="touch-down" aria-label="下降">${icon('down', 23)}</button>
  </div>`
}
export class UI {
  constructor(game) {
    this.game = game
    this.app = game.app
    $('hud').innerHTML = intro()
    const dialog = (this.dialog = document.createElement('dialog'))
    dialog.id = 'panel'
    dialog.setAttribute('aria-labelledby', 'panel-title')
    $('stage').appendChild(dialog)
    this.noticeTime = 0
    this.ceremony = 0
    this.prevTip = ''
    this.frame = 0
    const button = (id, fn) => {
      $(id).addEventListener('click', e => {
        e.currentTarget.blur()
        fn()
      })
    }
    button('journey', () => this.panel('journey'))
    button('voxel', () => game.style())
    button('build', () => game.blocks.toggle())
    materials.forEach((m, i) => button('slot-' + i, () => game.blocks.choose(i)))
    addEventListener('resize', () => this.palette())
    button('map', () => this.panel('map'))
    button('vault', () => this.panel('map'))
    button('help', () => this.panel('help'))
    button('music', () => this.panel('music'))
    button('volume', () => this.volume())
    button('expand', () => this.fullscreen())
    button('mode', () => game.fly())
    button('act', () => game.action(game.pointer, !!game.near || !!game.forest || game.byDoor()))
    button('tour-end', () => game.tour(false))
    button('touch-act', () => game.action(undefined, true))
    document.addEventListener('fullscreenchange', () => this.syncFullscreen())
    dialog.addEventListener('cancel', e => {
      e.preventDefault()
      this.close()
    })
    dialog.addEventListener('click', e => {
      if (e.target === dialog) {
        const r = dialog.getBoundingClientRect()
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) this.close()
      }
      const b = e.target.closest('button')
      if (!b) return
      const { place, command, tab } = b.dataset
      if (tab) {
        if (tab !== game.overlay) {
          this.panel(tab)
          dialog.querySelector('[data-tab="' + tab + '"]').focus({ preventScroll: true })
        }
        return
      }
      if (command === 'leave') {
        if (game.forest?.quest.game) game.forest.quest.stop()
        else if (game.mount) game.journey.leave()
        else if (game.touring) game.tour(false)
        else game.blocks.toggle(false)
        this.close()
        return
      }
      if (place) {
        game.teleport(place)
        return
      }
      if (command === 'tour') game.tour(true)
      if (command === 'close') this.close()
      if (command === 'home') game.teleport('bridge')
      if (command === 'restore') {
        this.close()
        game.rebuild()
      }
      if (command === 'capture') {
        this.close()
        this.capture()
      }
      if (command === 'reset') this.panel('reset')
      if (command === 'confirm') game.reset()
      if (command === 'back') this.panel('help')
    })
    this.syncVolume()
    this.mode()
    this.updateStats()
    this.bindTouch()
  }
  get touch() {
    return matchMedia('(pointer:coarse),(max-width:640px)').matches
  }
  bindTouch() {
    const game = this.game,
      stick = $('stick')
    this.stickId = null
    const move = e => {
      if (this.stickId !== e.pointerId) return
      const b = stick.getBoundingClientRect()
      const x = (e.clientX - b.x - b.width * 0.5) / (0.36 * b.width),
        y = (e.clientY - b.y - b.height * 0.5) / (0.36 * b.height)
      const d = Math.max(1, Math.hypot(x, y))
      game.stick.x = x / d
      game.stick.y = y / d
      stick.firstElementChild.style.transform = `translate(${(x / d) * 32}px,${(y / d) * 32}px)`
    }
    stick.onpointerdown = e => {
      this.stickId = e.pointerId
      stick.setPointerCapture(e.pointerId)
      move(e)
    }
    stick.onpointermove = move
    stick.onpointerup = stick.onpointercancel = () => this.clearStick()
    for (const [id, code] of [
      ['touch-up', 'Space'],
      ['touch-down', 'KeyQ']
    ]) {
      const b = $(id)
      b.onpointerdown = e => {
        b.setPointerCapture(e.pointerId)
        game.buttons.add(code)
        if (code === 'Space') game.player.jump()
      }
      b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => game.buttons.delete(code)
    }
  }
  clearStick() {
    this.stickId = null
    this.game.stick.x = this.game.stick.y = 0
    $('stick').firstElementChild.style.transform = ''
  }
  style(on) {
    const next = on ? '油画' : '方块'
    this.tool('voxel', '切换到' + next + '世界  B')
    $('voxel').innerHTML = icon('cube', 21) + '<span>方块模式</span><i></i>'
    $('voxel').setAttribute('aria-pressed', String(on))
    $('hud').classList.toggle('block-mode', on)
  }
  palette() {
    const { slot, active } = this.game.blocks
    set($('sample-name'), materials[slot].name)
    set($('place-hint'), active ? '完成' : this.touch ? '搭建' : '右键放置')
    $('build').setAttribute('aria-pressed', String(active))
    $('build').setAttribute('aria-label', active ? '结束搭建' : '开启点击搭建')
    $('build').title = active ? '返回漫游' : '也可以开启点击搭建'
    materials.forEach((m, i) => $('slot-' + i).setAttribute('aria-pressed', String(slot === i)))
  }
  syncVolume() {
    const enabled = this.game.sound.enabled
    $('volume').innerHTML = icon(enabled ? 'sound' : 'muted', 21)
    this.tool('volume', enabled ? '全部静音  V' : '恢复声音  V')
    $('volume').setAttribute('aria-pressed', String(enabled))
  }
  tool(id, txt) {
    $(id).setAttribute('aria-label', txt)
    $(id).dataset.tip = txt
  }
  volume() {
    this.game.sound.toggle()
    this.syncVolume()
    if (!this.game.overlay) this.notify(this.game.sound.enabled ? '声音已开启' : '已静音', 1.3)
  }
  hide(hide) {
    this.game.hide = hide
    $('hud').classList.toggle('hidden', hide)
    if (!hide) this.notify('界面已显示', 1.1)
  }
  syncFullscreen() {
    const on = !!document.fullscreenElement
    this.tool('expand', on ? '退出全屏' : '全屏显示')
    $('expand').innerHTML = icon(on ? 'shrink' : 'expand', 21)
  }
  async fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await $('stage').requestFullscreen()
      this.syncFullscreen()
    } catch {
      this.notify(this.touch ? '当前浏览器不支持全屏' : '当前浏览器无法全屏，按 H 可以隐藏界面')
    }
  }
  capture() {
    this.app.picture = blob => {
      if (!blob) {
        this.notify('保存未完成')
        return
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = '星夜之城 · ' + locationOf(this.game.player.pos) + '-' + Date.now() + '.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 8000)
      this.notify('已保存画面')
    }
  }
  panel(type) {
    const g = this.game
    if (g.overlay === type) {
      this.close()
      return
    }
    if (!g.overlay) this.restoreLock = g.locked && document.pointerLockElement === g.canvas
    g.releaseMouse()
    g.overlay = type
    g.clearMotion()
    g.hover(null)
    this.disposeMusic?.()
    this.disposeMusic = null
    const name = {
      journey: '画境与坐骑',
      map: g.forest ? '秘林地图' : '星城地图',
      help: '漫游指南',
      music: '星夜原声',
      reset: '重置世界'
    }[type]
    const content =
      type === 'journey'
        ? passages(g)
        : type === 'map'
          ? g.forest
            ? passages(g, true)
            : chart(g)
          : type === 'help'
            ? `<label class="sensitivity">鼠标灵敏度<input id="sensitivity" type="range" min="25" max="250" step="5" value="${g.sensitivity}"><output>${g.sensitivity}%</output></label>` +
              instructions()
            : type === 'music'
              ? musicPanel(g.sound)
              : `<p class="intro">所有图腾将重新入眠，星屑与星环进度将清零，击碎的物件会回到原位。你搭建的方块、花圃、秘林剧情与挑战记录也会清除。</p>
      <div class="full-actions"><button data-command="back">取消</button><button data-command="confirm">确认重置</button></div>`
    this.dialog.className = 'dialog-' + type
    this.dialog.innerHTML = `<div class="dialog-top">${seal()}<h2 id="panel-title" ${type === 'music' ? 'tabindex="-1" autofocus' : ''}>${name}</h2><span></span>
      ${type === 'music' ? '<button id="mix-master"></button>' : ''}
      <button class="round close" data-command="close" aria-label="关闭">${icon('close', 19)}</button></div>${toolbar(type, g)}${content}`
    if (type === 'help')
      $('sensitivity').oninput = e => {
        g.sensitivity = Number(e.target.value)
        e.target.nextElementSibling.textContent = g.sensitivity + '%'
        try {
          localStorage.setItem('starfall.sensitivity', g.sensitivity)
        } catch {}
      }
    if (type === 'music') this.disposeMusic = wireMusic(this)
    if (!this.dialog.open) this.dialog.showModal()
    this.dialog.scrollTop = 0
  }
  close() {
    this.disposeMusic?.()
    this.disposeMusic = null
    if (this.dialog.open) this.dialog.close()
    this.game.overlay = ''
    this.game.clearMotion()
    this.app.canvas.focus({ preventScroll: true })
    if (this.restoreLock && navigator.userActivation?.isActive) this.game.toggleLock()
    this.restoreLock = false
  }
  touring(on) {
    $('hud').classList.toggle('touring', on)
  }
  mode() {
    const fly = this.game.player.flying
    $('hud').classList.toggle('flying', fly)
    $('mode').setAttribute('aria-label', fly ? '降落' : '飞行')
    $('flight-icon').innerHTML = icon(fly ? 'land' : 'wings', fly ? 27 : 33)
    set($('flight-label'), fly ? '降落' : '飞行')
    $('jump').innerHTML = fly
      ? key('空格') + '<b>上升</b>' + key('Q') + '<b>下降</b>'
      : key('空格') + '<b>跳跃</b>'
    this.lastMode = fly
  }
  updateStats() {
    $('vault').querySelector('.progress span').textContent = this.game.forest ? '梦花' : '图腾'
    $('vault').querySelector('.progress small').textContent = this.game.forest ? '/ 3' : '/ 5'
    if (this.game.forest) {
      set($('woken'), this.game.forest.lit.size)
      $('marks').innerHTML = ''
      return
    }
    set($('score'), this.game.score)
    set($('woken'), this.game.count)
    $('marks').innerHTML = Array.from(
      { length: 5 },
      (_, i) => `<i class="${i < this.game.count ? 'lit' : ''}"></i>`
    ).join('')
  }
  notify(text, t = 2.5) {
    set($('notice'), text)
    this.noticeTime = t
    if (this.ceremony > 0) {
      this.ceremony = 0
      show($('success'), false)
    }
    show($('notice'), true)
  }
  celebrate(a, done) {
    this.ceremony = done ? 7.5 : 4.4
    this.noticeTime = 0
    const node = $('success')
    node.firstElementChild.textContent = done ? '群星苏醒' : a.guardian + '图腾已唤醒'
    node.lastElementChild.textContent = done ? '五座图腾已点亮，抬头看一场星雨。' : a.info
    show(node, true)
  }
  gain(value, pos) {
    const s = pos.clone().project(this.app.camera)
    const el = document.createElement('span')
    el.innerHTML = icon('crystal', 19) + ' +' + value
    el.style.left = s.x * 50 + 50 + '%'
    el.style.top = 50 - s.y * 50 + '%'
    $('gains').appendChild(el)
    setTimeout(() => el.remove(), 1400)
  }
  tick(dt) {
    const g = this.game,
      p = g.player
    if (p.flying !== this.lastMode) this.mode()
    this.noticeTime -= dt
    this.ceremony -= dt
    if (this.noticeTime <= 0) show($('notice'), false)
    if (this.ceremony <= 0) show($('success'), false)
    if (g.hide) return
    const music = g.sound.music
    const playing = !!music.playing
    if (this.wasPlaying !== playing) {
      $('music').classList.toggle('playing', playing)
      this.wasPlaying = playing
    }
    if (playing && this.lastSong !== music.index) {
      const track = tracks[music.index]
      set($('song-caption').lastElementChild, track.title + ' · ' + track.name)
      this.lastSong = music.index
      this.songUntil = g.app.clock.value + 3.8
    }
    show($('song-caption'), playing && g.app.clock.value < this.songUntil)
    if (g.touring) $('tour-end').style.setProperty('--end', ((g.tourTime / DURATION) * 100).toFixed(2) + '%')
    const act = $('act'),
      a = g.near
    let tip = ''
    if (g.forest) {
      const text = g.forest.quest.prompt()
      if (text) tip = (this.touch ? icon('hand', 17) : key('E')) + ' ' + text
    } else if (g.byDoor()) tip = (this.touch ? icon('hand', 17) : key('E')) + ' 穿过月门 · 月影秘林'
    else if (a)
      tip =
        (this.touch ? icon('hand', 17) : key('E')) +
        (a.awake && a.id === 'bird' ? '召回机关蜂鸟' : (a.awake ? '聆听' : '唤醒') + a.guardian + '图腾')
    else if (g.target?.reward)
      tip =
        icon(this.touch ? 'hand' : 'pointer', 18) +
        ' 击碎' +
        g.target.name +
        '  <em>+' +
        g.target.reward +
        '</em>'
    else if (g.target?.built) tip = icon(this.touch ? 'hand' : 'pointer', 18) + ' 拆下' + g.target.name
    else if (g.target?.altar) tip = '靠近' + g.target.altar.guardian + '图腾'
    if (tip !== this.prevTip) {
      act.innerHTML = tip
      this.prevTip = tip
    }
    show(act, !!tip && this.ceremony <= 0 && this.noticeTime <= 0)
    $('aim').classList.toggle('focused', !!g.target || !!a)
    $('ticks').style.transform = `translateX(${((p.yaw / DEG) * 3.58).toFixed(2)}px)`
    if (++this.frame % 4 === 1) {
      set($('district'), g.forest ? g.forest.quest.district : locationOf(p.pos))
      if (p.flying) set($('height'), '高度 ' + altitude(p.pos.y) + ' m')
      if (Math.max(Math.abs(p.pos.x), Math.abs(p.pos.z)) > EDGE - 0.1 && this.noticeTime < -0.8)
        this.notify(g.forest ? '已到森林边界，转身继续探索' : '已到湖畔边界，转身继续探索', 2)
    }
  }
}
