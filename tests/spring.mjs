import { session } from './session.mjs'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
const root = 'checks/spring/' + (process.env.APP_URL ? 'remote-' : 'test-')
await mkdir('checks/spring', { recursive: true })
const { page, browser, errors } = await session(1440, 900)
const key = k => page.keyboard.press(k)
const run = (fn, arg) => page.evaluate(fn, arg)
const wait = (fn, arg, timeout = 12500) => page.waitForFunction(fn, arg, { timeout })
const shot = async (name, ms = 810) => {
  await page.waitForTimeout(ms)
  await page.screenshot({ path: root + name + '.png' })
}
async function go(i) {
  await key('m')
  await page.click('[data-stop="' + i + '"]')
  await wait(() => !art.game.overlay)
  assert(await run(() => !art.player.solids.blocked(...art.player.pos.toArray())), 'safe landing ' + i)
}
const state = () => run(() => art.forest.quest.state)
async function enter() {
  await key('j')
  await page.click('[data-trip="grove"]')
  await wait(() => art.game.forest)
}
try {
  await page.mouse.move(641, 412)
  await page.mouse.move(736, 370, { steps: 8 })
  assert(await run(() => art.player.yaw < -0.2 && art.player.pitch > 0.24))
  await enter()
  await shot('entry', 3100)
  await page.click('#thread')
  assert.equal(await page.locator('[data-stop]').count(), 14)
  await shot('map')
  await key('Escape')
  // Real movement keys and collisions, no map travel to reach the queen.
  await page.keyboard.down('d')
  await wait(() => art.player.pos.x > 22)
  await page.keyboard.up('d')
  await page.keyboard.down('w')
  await wait(() => art.forest.quest.nearest() === 5)
  await page.keyboard.up('w')
  await key('e')
  assert((await state()).met)
  console.log('✓ Mouse movement, 14 stops, walked across the stream to the hive')
  await go(5)
  await shot('bee')
  await go(6)
  await key('e')
  assert(!(await state()).bunny)
  await shot('rabbit')
  for (let i = 0; i < 3; i++) {
    await go(i + 1)
    await key('e')
    assert((await state()).carry.includes(i))
    if (!i) {
      await go(8)
      await key('e')
      assert.equal((await state()).planted.length, 0)
    }
    await go(7 + i)
    await key('e')
    assert((await state()).planted.includes(i))
    assert(!(await state()).harvest.includes(i))
    await wait(i => art.forest.quest.growth[i] === 1, i)
    if (!i) await shot('fruit')
    await key('e')
    assert((await state()).harvest.includes(i))
  }
  await go(6)
  await key('e')
  assert((await state()).bunny)
  console.log('✓ Pollen, mismatch, growth, three harvests, rabbit companion')
  await go(10)
  await key('e')
  await wait(() => art.forest.quest.game?.show === false)
  const seq = await run(() => art.forest.quest.game.seq)
  await key(String(((seq[0] + 1) % 3) + 1))
  assert(await run(() => art.forest.quest.game.show))
  await shot('song')
  for (let n = 3; n <= 5; n++) {
    await wait(() => art.forest.quest.game?.show === false)
    for (const i of seq.slice(0, n)) await page.click('[data-tone="' + i + '"]')
  }
  assert((await state()).song)
  console.log('✓ Replayed missed phrase, completed all three memory rounds')
  await go(11)
  await key('e')
  await key('Escape')
  await page.click('[data-command=leave]')
  assert(!(await run(() => art.forest.quest.game)))
  await key('e')
  await shot('saucers', 1260)
  for (let k = 0; k < 28 && !(await state()).sky; k++) {
    const xy = await run(() => {
      const d = art.forest.quest.discs.find(d => d.visible)
      if (!d) return
      const p = d.p.clone().project(art.camera)
      return [((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2]
    })
    if (xy) await page.mouse.click(...xy)
    await page.waitForTimeout(126)
  }
  assert((await state()).sky)
  console.log('✓ Quit, retry and seven moving 3D targets hit by pointer')
  await go(12)
  await key('e')
  await shot('race', 950)
  await page.keyboard.down('w')
  let side = ''
  for (let k = 0; k < 170; k++) {
    const v = await run(() => {
      const q = art.forest.quest
      if (!q.game) return null
      const ring = q.rings[q.game.count]
      return [ring.position.x - art.player.pos.x, art.player.pos.z - ring.position.z, q.game.count]
    })
    if (!v) break
    assert(v[1] > -5, 'missed ring ' + v.join(','))
    const next = v[0] > 1.5 ? 'd' : v[0] < -1.5 ? 'a' : ''
    if (next !== side) {
      if (side) await page.keyboard.up(side)
      if (next) await page.keyboard.down(next)
      side = next
    }
    await page.waitForTimeout(85)
  }
  if (side) await page.keyboard.up(side)
  await page.keyboard.up('w')
  assert((await state()).race)
  console.log('✓ Flew nine rings using WASD')
  await go(0)
  await page.keyboard.down('Alt')
  for (let i = 0; i < 6; i++) {
    const [x, y] = await run(i => {
      const p = art.forest.quest.pods[i].clone().project(art.camera)
      return [((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2]
    }, i)
    await page.mouse.click(x, y)
  }
  await page.keyboard.up('Alt')
  assert((await state()).pods.length >= 5)
  await go(6)
  await key('1')
  await key('z')
  await key('z')
  assert.equal((await state()).beds.length, 1)
  await key('r')
  assert.equal((await state()).beds.length, 0)
  await key('z')
  await page.keyboard.down('d')
  await wait(() => art.player.pos.x > -22)
  await page.keyboard.up('d')
  await key('2')
  await key('z')
  await page.keyboard.down('d')
  await wait(() => art.player.pos.x > -20)
  await page.keyboard.up('d')
  await key('3')
  await key('z')
  assert.deepEqual(
    (await state()).beds.map(b => b[2]),
    [0, 1, 2]
  )
  await shot('garden', 2210)
  await go(13)
  await key('e')
  assert((await state()).end)
  await shot('finale', 2450)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await wait(() => window.art && document.body.dataset.ready === 'true', null, 60000)
  await enter()
  assert((await state()).end)
  assert.equal((await state()).beds.length, 3)
  assert(await run(() => art.forest.quest.seals === 9 && art.renderer.getContext().getError() === 0))
  await go(4)
  await key('e')
  assert(await run(() => !art.game.forest))
  assert.deepEqual(errors, [])
  console.log('✓ Seed pods, final bloom, saved nine petals and returned to city')
} finally {
  console.log(
    await run(() => {
      const q = window.art?.forest?.quest
      return [
        window.art?.player.pos.toArray(),
        q?.state,
        q?.game?.type,
        q?.game?.count,
        document.getElementById('notice')?.textContent
      ]
    }).catch(() => null)
  )
  await browser.close()
}
