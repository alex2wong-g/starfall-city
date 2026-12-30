import { session } from './session.mjs'
const opts = process.argv.slice(2)
const [width, height] = (process.env.VIEWPORT || '1440x900').split('x').map(Number)
const { page, browser, errors } = await session(width, height, false, process.env.VOXEL ? '&voxel=1' : '')
const views = {
  home: null,
  up: [0, 47, 34, 0, 0.09],
  reach: [-15, 47, 38, -0.04542, 0.175],
  gust: [-15, 52, 16, -0.15, 0.02],
  out: [10, 60, -37, Math.PI, -0.13],
  swirl: [27, 53, 19, 0.56, 0],
  dive: [-6, 66, 13, 0.17, -0.74],
  skybridge: [-7, 39, 44, 0.15, 0.27],
  sky: [36, 31, 62, 0.45, -0.38],
  statue: [1.06, 0, 21, -0.73, 0.33],
  street: [-9.6, 0, 2.54, 0.37, 0.12],
  perch: [-54.41, 0, -5.98, -0.36, 0.155],
  bird: [-55, 0, -5.22, 0, 0.18],
  metal: [-53.14, 0.55, -6.88, -0.012, -0.085],
  beak: [-54.77, 0.43, -6.48, -0.45, -0.037],
  summit: [0, 12.61, -11, 0, 0.31],
  wing: [43, 3, 11, -0.47, 0.13],
  arch: [0, 0, 69, 0, 0.31],
  reverse: [0, 3, 30, Math.PI, 0.26],
  air: [-27, 22, 14, -0.65, -0.36],
  island: [-25, 27, 64, 0, 0.2],
  garden: [-55, 0, -1, 0, 0.13],
  temple: [0, 0, 8, 0, 0.48],
  panorama: [0, 46, 90, 0, -0.455],
  coast: [-29, 3, -9, Math.PI / 2, 0.1],
  zenith: [0, 7, 34, 0, 1.49]
}
try {
  console.log(
    await page.evaluate(() =>
      window.art
        ? {
            calls: art.renderer.info.render.calls,
            triangles: art.renderer.info.render.triangles,
            voxel: [art.voxels.on, art.voxels.cells, art.voxels.instances],
            parts: art.city.parts.length,
            blocks: art.city.solids.blocks.length,
            breakables: art.city.breakables.length,
            glows: art.city.halos.length
          }
        : null
    )
  )
  for (const key of opts.length ? opts : ['home']) {
    if (views[key])
      await page.evaluate(async ([x, y, z, yaw, pitch]) => {
        art.player.warp({ x, y, z, yaw, pitch })
        art.player.flying = y > 0.02
        art.game.guideTime = 0
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
      }, views[key])
    await page.screenshot({ path: 'checks/' + (process.env.LABEL || '') + key + '.png', timeout: 20000 })
  }
} finally {
  await browser.close()
}
if (errors.length) process.exitCode = 1
