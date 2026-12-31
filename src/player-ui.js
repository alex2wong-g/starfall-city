import { icon } from './glyphs.js'
import { tracks } from './tracks.js'
import { modes } from './music.js'
import sky from './art/sky.webp'
import sun from './art/sun.webp'
import frieze from './art/frieze.webp'

const pad = n => String(n).padStart(2, '0')
const time = s => Math.floor(s / 60) + ':' + pad(Math.floor(s % 60))
const scenes = ['湖城漫步', '星空飞行', '神殿遗迹', '花园与搭建']
const covers = [sky, sky, sun, frieze]
const $ = id => document.getElementById('mix-' + id)

function slider(id, title, level, glyph) {
  const value = Math.round(level * 100)
  return `<label class="level">${icon(glyph, 17)}${title}
    <input id="mix-${id}" type="range" min="0" max="100" value="${value}" aria-label="${title}音量">
    <output for="mix-${id}">${value}%</output></label>`
}
export function musicPanel(sound) {
  return `<div class="music-layout">
    <div class="music-deck">
      <div class="record" aria-hidden="true"><div id="mix-art"></div><i></i></div>
      <div class="deck-info">
        <div id="mix-status" role="status"></div>
        <h3 id="mix-title"></h3>
        <div class="music-position">
          <time id="mix-clock"></time>
          <input id="mix-seek" type="range" aria-label="播放进度" step="0.1" min="0" value="0">
          <time id="mix-length"></time>
        </div>
        <div class="transport">
          <button id="mix-prev" aria-label="上一首">${icon('prev', 19)}</button>
          <button id="mix-play"></button>
          <button id="mix-next" aria-label="下一首">${icon('next', 19)}</button>
        </div>
      </div>
    </div>
    <div class="playlist">
      <div class="music-modes" role="group" aria-label="播放方式">
        ${Object.entries(modes)
          .map(([key, title]) => `<button data-mode="${key}">${title}</button>`)
          .join('')}
      </div>
      <div id="mix-tracks" role="group" aria-label="八首原声">
        ${tracks
          .map(
            (t, i) => `<button data-song="${i}" aria-label="${t.title} · ${t.name}">
          <span class="song-number">${pad(i + 1)}</span><span class="song-meter" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <span>${t.title}<small> · ${t.name}</small></span><time>${time(t.seconds)}</time>
        </button>`
          )
          .join('')}
      </div>
    </div>
    <div class="levels">${slider('music', '音乐', sound.music.level, 'music')}${slider('effects', '音效', sound.effects, 'sound')}</div>
  </div>
  <div class="music-foot">海绵音乐 AI 生成 <i></i> 4 个主题 · 8 首曲目 · 18 分 37 秒</div>`
}
function fill(el) {
  el.style.setProperty('--fill', (100 * Number(el.value)) / Number(el.max) + '%')
}
function update(el, value) {
  if (el.textContent !== value) el.textContent = value
}
export function wireMusic(ui) {
  const sound = ui.game.sound,
    music = sound.music
  const seek = $('seek')
  let scrubbing = false,
    previous,
    master,
    action
  const modeButtons = ui.dialog.querySelectorAll('[data-mode]')
  const songs = ui.dialog.querySelectorAll('[data-song]')
  const sync = () => {
    const i = music.index
    const t = tracks[i]
    if (previous !== i) {
      previous = i
      scrubbing = false
      update($('title'), t.title + ' · ' + t.name)
      $('art').style.backgroundImage = 'url("' + covers[i >> 1] + '")'
      $('art').dataset.scene = i >> 1
      songs.forEach((b, n) => b.setAttribute('aria-current', String(n === i)))
    }
    modeButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === music.mode)))
    if (sound.enabled !== master) {
      master = sound.enabled
      $('master').innerHTML = icon(master ? 'sound' : 'muted', 16) + (master ? '全部静音' : '恢复声音')
      $('master').setAttribute('aria-pressed', String(!master))
    }
    const playing = !!music.playing
    const available = window.AudioContext || window.webkitAudioContext
    const state = !available
      ? '浏览器不支持音频'
      : !master
        ? '已静音'
        : music.paused
          ? '已暂停'
          : !music.level
            ? '音乐音量为零'
            : music.error
              ? '加载失败，点击重试'
              : playing
                ? music.mode === 'scene'
                  ? '随景 · ' + scenes[i >> 1]
                  : modes[music.mode]
                : '正在加载音乐…'
    update($('status'), state)
    const label = !music.audible ? '播放音乐' : music.error ? '重新加载' : '暂停音乐'
    if (action !== label) {
      action = label
      $('play').innerHTML = icon(action === '暂停音乐' ? 'pause' : 'play', 21)
      $('play').setAttribute('aria-label', label)
    }
    ui.dialog.classList.toggle('has-music', playing)
    if (!scrubbing) {
      seek.max = music.duration
      seek.value = music.position
      fill(seek)
    }
    update($('clock'), time(Number(seek.value)))
    update($('length'), time(Math.round(music.duration)))
    seek.setAttribute('aria-valuetext', $('clock').textContent + ' / ' + $('length').textContent)
  }
  function levels() {
    for (const name of ['music', 'effects']) {
      const el = $(name)
      el.value = Math.round(100 * (name === 'music' ? music.level : sound.effects))
      update(el.nextElementSibling, el.value + '%')
      fill(el)
    }
  }
  $('master').onclick = () => {
    ui.volume()
    sync()
  }
  $('play').onclick = () => {
    if (!music.audible) {
      if (!sound.enabled) ui.volume()
      if (!music.level) music.volume(0.55)
      if (music.paused) music.toggle()
      levels()
    } else if (music.error) music.seek(music.position)
    else music.toggle()
    sync()
  }
  $('prev').onclick = () => {
    music.select(music.index - 1)
    sync()
  }
  $('next').onclick = () => {
    music.select(music.index + 1)
    sync()
  }
  seek.oninput = () => {
    scrubbing = true
    fill(seek)
    update($('clock'), time(Number(seek.value)))
  }
  seek.onchange = () => {
    scrubbing = false
    music.seek(Number(seek.value))
    sync()
  }
  seek.onpointercancel = seek.onblur = () => {
    scrubbing = false
  }
  modeButtons.forEach(
    b =>
      (b.onclick = () => {
        music.setMode(b.dataset.mode)
        sync()
      })
  )
  songs.forEach(
    (b, i) =>
      (b.onclick = () => {
        music.select(i)
        sync()
      })
  )
  $('music').oninput = e => {
    music.volume(Number(e.target.value) / 100)
    levels()
    sync()
  }
  $('effects').oninput = e => {
    sound.volume(Number(e.target.value) / 100)
    levels()
    sync()
  }
  $('effects').onchange = () => sound.place(0)
  levels()
  sync()
  const clock = setInterval(sync, 180)
  return () => clearInterval(clock)
}
