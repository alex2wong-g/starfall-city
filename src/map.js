import { PLACES } from './core.js'
import { icon, keycap } from './glyphs.js'
export function chart(game) {
  const blocks = []
  function slab(x, y, w, d, c = 'ground') {
    blocks.push(
      `<rect class="${c}" x="${x - w * 0.5}" y="${y - d * 0.5}" width="${w}" height="${d}" rx=".65"/>`
    )
  }
  function pyramid(x, z, r) {
    for (let j = 0; j < 4; j++) slab(x, z, r * 2 - j * r * 0.42, r * 2 - j * r * 0.42, 'step')
    slab(x, z + r * 0.82, r * 0.28, r * 0.76, 'steps')
  }
  for (const a of [-1, 1]) {
    slab(a * 55, -13, 34, 34)
    slab(a * 31.25, -10, 13.55, 6.75, 'road')
    for (const [x, z, s] of [
      [31, 9, 11],
      [30, -38, 12],
      [54, 30, 11],
      [20, -71, 10],
      [40, 67, 13]
    ]) {
      slab(a * x, z, s, s)
      slab(a * x, z, s * 0.6, s * 0.6, 'step')
    }
    for (const [x, z] of [
      [15, 18],
      [26, 31],
      [38, 19],
      [44, 44],
      [15, -57],
      [57, -44],
      [69, 25],
      [74, -65]
    ])
      slab(a * x, z, 5.4, 5.4)
  }
  slab(0, -19, 49, 54)
  slab(0, -51, 6.4, 10.1, 'road')
  slab(0, -66, 32, 20.1)
  slab(0, 62, 40, 24)
  slab(0, 29, 8.54, 42, 'road')
  slab(0, 17, 14.6, 6)
  slab(-25, 57, 19, 16, 'flyground')
  pyramid(0, -20, 17.9)
  pyramid(55, -13, 8.1)
  for (const r of [5, 9, 13]) blocks.push(`<circle cx="-55" cy="-13" r="${r}" class="step"/>`)
  for (const [i, g] of game.city.gates.entries()) {
    blocks.push(
      `<circle cx="${g.p.x}" cy="${g.p.z}" r="1.6" class="flight-dot ${game.unlocked.has(i) ? 'got' : ''}"/>`
    )
  }
  const { pos: p, yaw } = game.player
  const factor = Math.min(1, 82 / Math.hypot(p.x, p.z))
  const dots = PLACES.map((place, i) => {
    const awake = game.woken.has(place.id)
    return `<button class="map-pin ${awake ? 'got' : ''} ${place.guardian ? 'relic' : ''}" data-place="${place.id}" aria-label="前往${place.name}" style="left:${(place.mx + 90) / 1.8}%;top:${(place.mz + 90) / 1.8}%"><span>${place.guardian ? (awake ? '✦' : i) : place.fly ? '✧' : '◇'}</span></button>`
  })
  const list = PLACES.map(
    (place, i) => `<button class="place" data-place="${place.id}">
      <span class="pin-no">${place.guardian ? i : place.fly ? '✧' : '◇'}</span><b>${place.name}</b>
      <small>${place.guardian ? (game.woken.has(place.id) ? '已唤醒' : place.guardian) : i === 0 ? '起点' : place.fly ? '星涡' : '漫游'}</small>
      ${icon('arrow', 14)}</button>`
  ).join('')
  return `<div class="map-layout">
    <div class="chart"><svg viewBox="-90 -90 180 180" aria-hidden="true">
       <g class="waves">${Array.from({ length: 11 }, (_, j) => `<circle r="${8 * j + 5}"/>`).join('')}
       <path d="M-86 0H86M0-83V86M-60-60 60 60M-60 60 60-60"/></g>
       <defs><clipPath id="map-bounds"><circle r="89"/></clipPath></defs>
       <g clip-path="url(#map-bounds)">${blocks.join('')}</g>
       <text x="-1" y="-82" class="pole">N</text>
    </svg>${dots.join('')}<svg class="map-user" viewBox="-90 -90 180 180" aria-label="当前位置">
       <g transform="translate(${p.x * factor} ${p.z * factor}) rotate(${(-yaw * 180) / Math.PI})">
         <circle r="5.5" fill="#062d39" stroke="#a3faea" stroke-width=".45"/>
         <path fill="#85ffec" stroke="#044755" stroke-width=".35" d="M0-4.5 3.6 3.8 0 2-3.6 3.8Z"/>
       </g>
    </svg></div>
    <div class="places"><div class="panel-tracker">图腾 ${game.count} / 5 <span>星环 ${game.unlocked.size} / ${game.city.gates.length}</span></div>${list}</div>
    </div>
    <div class="map-row"><p class="map-tip">点击地标即可前往。穿过金色星环可加速。</p><button data-command="tour">${icon('wings', 20)} 巡游全城 <small>52 秒</small></button></div>`
}
export function instructions() {
  const groups = [
    ['J', '选择画境或重看序章'],
    ['G / K', '骑乘羽蛇龙或蜂鸟'],
    ['W A S D', '前后左右移动'],
    ['鼠标移动 / 方向键', '环视，点击画面锁定鼠标'],
    ['按住 Alt', '未锁定时使用自由指针'],
    ['Shift', '疾跑或加速飞行'],
    ['空格', '跳跃或向上飞'],
    ['F', '起飞或降落'],
    ['Q / C', '向下飞'],
    ['左键 / X', '击碎物件'],
    ['E', '与图腾、动植物或机关互动'],
    ['R', '复原物件或收回花种'],
    ['M', '查看地图并传送'],
    ['L / Esc', '锁定鼠标 / 系统菜单'],
    ['Home', '回到长桥起点'],
    ['H', '显示或隐藏界面'],
    ['P', '保存无界面截图'],
    ['T', '开始或结束巡游'],
    ['N / V', '原声与音量 / 静音'],
    ['B', '切换油画和方块世界'],
    ['1–5', '选材，秘林 1–3 选花种'],
    ['右键 / Z', '搭建，秘林按 Z 种植'],
    ['Esc', '暂停或继续游戏']
  ]
  return `<p class="intro">点「画境与坐骑」召来羽蛇龙与机关蜂鸟，或前往卢梭《梦》启发的月影秘林。秘林里循着金色光点探索，点左上角的任务可看地图。靠近花朵和动物按 E 或点手掌。击碎星荚，用星籽种花。</p>
    <div class="instructions">${groups.map(([key, action]) => `<div>${keycap(key)}<span>${action}</span></div>`).join('')}</div>
    <p class="touch-help">左手拖动摇杆移动，右手拖动画面转向。点按星晶、陶罐与桥栏可以击碎它们。靠近图腾后点按手掌，或直接触摸雕像。点右上角的方块图标切换画风。选好材料后点「搭建」，轻触石面即可放置，点「完成」后可拆除。</p>
    <p class="hint">击碎星晶、陶罐、桥栏和遗迹石块可以收集星屑。图腾、神殿主体和道路会保留。复原物件时会归还相应星屑。方块模式最多可搭建 512 块，两种画风共享你的作品。</p>
    <p class="credit">灵感来自梵高《星月夜》与阿兹特克艺术。点右上角的音符，听八首随景变换的海绵音乐 AI 配乐。</p>
    <div class="full-actions">
      <button data-command="home">${icon('home', 17)} 回到起点</button>
      <button data-command="capture">${icon('camera', 17)} 保存画面</button>
      <button data-command="restore">${icon('restore', 17)} 复原物件</button>
      <button data-command="reset">重置世界</button>
    </div>`
}
